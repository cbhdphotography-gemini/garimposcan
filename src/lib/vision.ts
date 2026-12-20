import type { VisualMatchPage } from "@/types/scan";

export interface WebDetectionResult {
  bestGuess?: string;
  entities: string[];
  matchingPages: VisualMatchPage[];
}

interface VisionAnnotateResponse {
  responses?: Array<{
    webDetection?: {
      bestGuessLabels?: Array<{ label?: string }>;
      webEntities?: Array<{
        entityId?: string;
        score?: number;
        description?: string;
      }>;
      pagesWithMatchingImages?: Array<{
        url?: string;
        pageTitle?: string;
      }>;
    };
    error?: {
      code?: number;
      message?: string;
      status?: string;
    };
  }>;
}

const VISION_TIMEOUT_MS = 5000;
const DEFAULT_SERVER_VISION_MONTHLY_LIMIT = 950;

let serverMonthlyUsage: { month: string; count: number } = {
  month: "",
  count: 0,
};

function getCurrentYearMonth(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function getServerVisionMonthlyLimit(): number {
  const raw = Number(process.env.VISION_MONTHLY_LIMIT || DEFAULT_SERVER_VISION_MONTHLY_LIMIT);
  return Number.isFinite(raw) && raw > 0
    ? Math.floor(raw)
    : DEFAULT_SERVER_VISION_MONTHLY_LIMIT;
}

function tryConsumeServerVisionQuota(): boolean {
  const currentMonth = getCurrentYearMonth();
  if (serverMonthlyUsage.month !== currentMonth) {
    serverMonthlyUsage = { month: currentMonth, count: 0 };
  }
  const limit = getServerVisionMonthlyLimit();
  if (serverMonthlyUsage.count >= limit) {
    return false;
  }
  serverMonthlyUsage.count += 1;
  return true;
}

function stripDataUrlPrefix(base64: string): string {
  const trimmed = base64.trim();
  return trimmed.replace(/^data:image\/[^;]+;base64,/i, "");
}

function cleanPageTitle(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Calls Google Cloud Vision WEB_DETECTION on a single base64 image.
 * Returns null cleanly when the API key is missing, on timeout (5s), or on any error.
 */
export async function detectWebProduct(
  imageBase64: string,
): Promise<WebDetectionResult | null> {
  const apiKey = process.env.GOOGLE_CLOUD_VISION_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }

  const content = stripDataUrlPrefix(imageBase64);
  if (!content) {
    return null;
  }

  if (!tryConsumeServerVisionQuota()) {
    console.warn("[vision] Server monthly safety cap reached — skipping Vision API.");
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, VISION_TIMEOUT_MS);

  try {
    const endpoint = `https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        requests: [
          {
            image: { content },
            features: [{ type: "WEB_DETECTION", maxResults: 6 }],
          },
        ],
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      console.error(
        `[vision] Google Cloud Vision HTTP ${response.status}:`,
        errorBody.slice(0, 300),
      );
      return null;
    }

    const data = (await response.json()) as VisionAnnotateResponse;
    const firstResponse = data.responses?.[0];

    if (firstResponse?.error) {
      console.error("[vision] Vision API returned error:", firstResponse.error);
      return null;
    }

    const webDetection = firstResponse?.webDetection;
    if (!webDetection) {
      return null;
    }

    const bestGuessRaw = webDetection.bestGuessLabels?.[0]?.label?.trim();
    const bestGuess = bestGuessRaw ? bestGuessRaw : undefined;

    const entities = (webDetection.webEntities ?? [])
      .filter(
        (entity) =>
          typeof entity.score === "number" &&
          entity.score > 0.5 &&
          typeof entity.description === "string" &&
          entity.description.trim().length > 0,
      )
      .slice(0, 5)
      .map((entity) => entity.description!.trim());

    const matchingPages: VisualMatchPage[] = [];
    for (const page of webDetection.pagesWithMatchingImages ?? []) {
      const title = cleanPageTitle(page.pageTitle ?? "");
      const url = (page.url ?? "").trim();
      if (!title || !url || !isSafeHttpUrl(url)) {
        continue;
      }
      matchingPages.push({ title, url });
      if (matchingPages.length >= 4) {
        break;
      }
    }

    if (!bestGuess && entities.length === 0 && matchingPages.length === 0) {
      return null;
    }

    return {
      ...(bestGuess ? { bestGuess } : {}),
      entities,
      matchingPages,
    };
  } catch (err) {
    console.error("[vision] Failed to call Google Cloud Vision API:", err);
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}
