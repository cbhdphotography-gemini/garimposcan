import { NextResponse } from "next/server";
import { CATEGORIES } from "@/lib/categories";
import {
  DEEP_INSPECT_MODEL,
  analyzeDeepInspect,
  extractApiErrorInfo,
  isRateLimitError,
  RATE_LIMIT_MESSAGE_PT,
  type ImagePayload,
} from "@/lib/gemini";
import { detectWebProduct } from "@/lib/vision";
import {
  DEFAULT_EUR_TO_CVE,
  type CategoryId,
  type CostInput,
  type CurrencyCode,
} from "@/types/scan";

export const maxDuration = 60;

interface DeepInspectBody {
  images?: unknown;
  category?: unknown;
  cost?: Partial<CostInput>;
  askingPrice?: unknown;
  buyPrice?: unknown;
  currency?: unknown;
  extraCostCve?: unknown;
  usdToCveRate?: unknown;
  eurToCveRate?: unknown;
  platformFeePercent?: unknown;
  skipVision?: unknown;
}

function normalizeImages(raw: unknown): ImagePayload[] {
  if (!Array.isArray(raw)) return [];
  const normalized: ImagePayload[] = [];
  for (const item of raw) {
    if (typeof item === "string" && item.trim()) {
      normalized.push({ base64: item.trim(), mimeType: "image/jpeg" });
    } else if (item && typeof item === "object") {
      const obj = item as {
        base64?: unknown;
        imageBase64?: unknown;
        mimeType?: unknown;
      };
      const base64 =
        typeof obj.base64 === "string"
          ? obj.base64.trim()
          : typeof obj.imageBase64 === "string"
            ? obj.imageBase64.trim()
            : "";
      if (base64) {
        normalized.push({
          base64,
          mimeType:
            typeof obj.mimeType === "string" && obj.mimeType.trim()
              ? obj.mimeType.trim()
              : "image/jpeg",
        });
      }
    }
  }
  return normalized;
}

function normalizeCurrency(raw: unknown): CurrencyCode {
  if (raw === "EUR" || raw === "USD" || raw === "CVE") {
    return raw;
  }
  return "CVE";
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as DeepInspectBody;
    const images = normalizeImages(body.images);

    if (images.length < 1 || images.length > 3) {
      return NextResponse.json(
        { error: "Envie entre 1 e 3 fotos para a Inspeção Detalhada." },
        { status: 400 },
      );
    }

    const category = body.category as CategoryId;
    if (!category || !(category in CATEGORIES)) {
      return NextResponse.json(
        { error: "Categoria inválida ou não especificada." },
        { status: 400 },
      );
    }

    const rawBuyPrice =
      body.cost?.buyPrice ?? body.askingPrice ?? body.buyPrice ?? 0;
    const buyPrice =
      typeof rawBuyPrice === "number" && Number.isFinite(rawBuyPrice)
        ? rawBuyPrice
        : Number(rawBuyPrice) || 0;

    const cost: Partial<CostInput> = {
      buyPrice,
      currency: normalizeCurrency(body.cost?.currency ?? body.currency),
      extraCostCve: Number(body.cost?.extraCostCve ?? body.extraCostCve ?? 0),
      usdToCveRate:
        Number(body.cost?.usdToCveRate ?? body.usdToCveRate) || undefined,
      platformFeePercent: Number(
        body.cost?.platformFeePercent ?? body.platformFeePercent ?? 0,
      ),
    };

    const eurToCveRate =
      typeof body.eurToCveRate === "number" && body.eurToCveRate > 0
        ? body.eurToCveRate
        : DEFAULT_EUR_TO_CVE;

    const skipVision = body.skipVision === true;
    const webDetection = skipVision
      ? null
      : await detectWebProduct(images[0].base64);
    const visionUsed = !skipVision && webDetection !== null;

    const result = await analyzeDeepInspect({
      images,
      category,
      cost,
      eurToCveRate,
      model: DEEP_INSPECT_MODEL,
      webDetection,
    });

    return NextResponse.json({ ...result, visionUsed }, { status: 200 });
  } catch (err) {
    const info = extractApiErrorInfo(err);
    if (isRateLimitError(err)) {
      return NextResponse.json(
        {
          error: RATE_LIMIT_MESSAGE_PT,
          code: info.code,
          detail: info.message,
        },
        { status: 429 },
      );
    }

    return NextResponse.json(
      {
        error: info.message || "Erro ao processar a Inspeção Detalhada.",
        code: info.code,
        detail: info.message,
      },
      { status: info.status },
    );
  }
}
