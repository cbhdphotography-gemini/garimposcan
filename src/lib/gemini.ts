import { GoogleGenAI, Type, type Part } from "@google/genai";
import { CATEGORIES } from "@/lib/categories";
import type { WebDetectionResult } from "@/lib/vision";
import {
  DEFAULT_EUR_TO_CVE,
  DEFAULT_PLATFORM_FEE_PERCENT,
  DEFAULT_USD_TO_CVE,
  type BoundingBox,
  type CategoryId,
  type CheckItemResult,
  type CheckStatus,
  type CostInput,
  type CurrencyCode,
  type DeepInspectResult,
  type MarketLinks,
  type PriceRangeCve,
  type ProfitCalculation,
  type ShelfDetection,
  type ShelfSweepResponse,
  type Verdict,
  type VisualMatches,
} from "@/types/scan";

export const LIVE_SCAN_MODEL = "gemini-3.5-flash-lite";
export const DEEP_INSPECT_MODEL = "gemini-3.5-flash-lite";

export const RATE_LIMIT_MESSAGE_PT =
  "Limite gratuito atingido por agora — aguarde alguns segundos";

const VALID_CATEGORIES = new Set<CategoryId>([
  "roupa",
  "malas",
  "calcado",
  "perfumes",
  "relogios",
  "livros",
  "brinquedos",
]);

const VALID_CHECK_STATUSES = new Set<CheckStatus>([
  "ok",
  "atencao",
  "problema",
  "nao_visivel",
]);

export interface ImagePayload {
  base64: string;
  mimeType?: string;
}

export interface LiveScanDetection extends ShelfDetection {
  highlight: boolean;
}

export interface LiveScanResponse extends ShelfSweepResponse {
  detections: LiveScanDetection[];
}

export interface DeepInspectMarketLinks extends MarketLinks {
  googleSearch: string;
}

export interface DeepInspectApiResponse extends DeepInspectResult {
  eraOrStyle: string;
  ocrText?: string;
  newPriceRange: PriceRangeCve;
  usedPriceRange: PriceRangeCve;
  marketLinks: DeepInspectMarketLinks;
  profit: ProfitCalculation;
}

export interface DeepInspectRequestOptions {
  images: ImagePayload[];
  category: CategoryId;
  cost?: Partial<CostInput>;
  eurToCveRate?: number;
  model?: string;
  webDetection?: WebDetectionResult | null;
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "Chave GEMINI_API_KEY não configurada no servidor. Adiciona-a em .env.local.",
    );
  }
  return new GoogleGenAI({ apiKey });
}

export function extractApiErrorInfo(err: unknown): {
  status: number;
  code: string;
  message: string;
} {
  if (!err || typeof err !== "object") {
    return {
      status: 500,
      code: "UNKNOWN_ERROR",
      message: typeof err === "string" && err.trim() ? err.trim() : "Erro desconhecido na API Gemini.",
    };
  }

  const maybeErr = err as {
    status?: number;
    code?: number | string;
    name?: string;
    message?: string;
  };

  const rawStatus =
    typeof maybeErr.status === "number"
      ? maybeErr.status
      : typeof maybeErr.code === "number"
        ? maybeErr.code
        : isRateLimitError(err)
          ? 429
          : 500;

  const status = rawStatus >= 400 && rawStatus <= 599 ? rawStatus : 500;
  const code =
    typeof maybeErr.code === "string" && maybeErr.code.trim()
      ? maybeErr.code.trim()
      : maybeErr.name && maybeErr.name !== "Error"
        ? maybeErr.name
        : `HTTP_${status}`;

  const rawMessage = (maybeErr.message ?? "").trim();
  const shortMessage =
    rawMessage.length > 180 ? `${rawMessage.slice(0, 177)}...` : rawMessage;

  return {
    status,
    code,
    message: shortMessage || "Erro ao comunicar com a API Gemini.",
  };
}

export function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== "object") {
    return false;
  }
  const maybeErr = err as {
    status?: number;
    code?: number;
    message?: string;
  };
  if (maybeErr.status === 429 || maybeErr.code === 429) {
    return true;
  }
  const msg = (maybeErr.message ?? "").toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("resource_exhausted") ||
    msg.includes("rate limit") ||
    msg.includes("quota")
  );
}

function toInlinePart(image: ImagePayload): Part {
  const raw = image.base64.trim();
  const match = raw.match(/^data:([^;]+);base64,(.*)$/i);
  const data = match ? match[2] : raw;
  const mimeType = match?.[1] || image.mimeType || "image/jpeg";
  return {
    inlineData: {
      data,
      mimeType,
    },
  };
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function normalizeBox(box: number[] | undefined): BoundingBox {
  const raw = Array.isArray(box) ? box : [0, 0, 1000, 1000];
  const ymin = Math.round(clamp(Number(raw[0] ?? 0), 0, 1000));
  const xmin = Math.round(clamp(Number(raw[1] ?? 0), 0, 1000));
  const ymax = Math.round(clamp(Number(raw[2] ?? 1000), 0, 1000));
  const xmax = Math.round(clamp(Number(raw[3] ?? 1000), 0, 1000));
  return [
    Math.min(ymin, ymax),
    Math.min(xmin, xmax),
    Math.max(ymin, ymax),
    Math.max(xmin, xmax),
  ];
}

function eurToCveRange(
  range: { min?: number; max?: number } | undefined,
  eurToCveRate: number,
): PriceRangeCve {
  const rawMin = Math.max(0, Number(range?.min ?? 0));
  const rawMax = Math.max(rawMin, Number(range?.max ?? rawMin));
  const min = Math.round(rawMin * eurToCveRate);
  const max = Math.round(rawMax * eurToCveRate);
  return { min, max: Math.max(min, max) };
}

function normalizeCategory(
  value: string | undefined,
  fallback: CategoryId = "roupa",
): CategoryId {
  if (value && VALID_CATEGORIES.has(value as CategoryId)) {
    return value as CategoryId;
  }
  return fallback;
}

export function convertToCve(
  amount: number,
  currency: CurrencyCode,
  usdToCveRate = DEFAULT_USD_TO_CVE,
  eurToCveRate = DEFAULT_EUR_TO_CVE,
): number {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  if (currency === "EUR") {
    return Math.round(safeAmount * eurToCveRate);
  }
  if (currency === "USD") {
    return Math.round(safeAmount * usdToCveRate);
  }
  return Math.round(safeAmount);
}

export function calculateProfit(
  usedPriceCve: PriceRangeCve,
  cost: Partial<CostInput> = {},
  eurToCveRate = DEFAULT_EUR_TO_CVE,
): ProfitCalculation {
  const currency: CurrencyCode =
    cost.currency === "EUR" || cost.currency === "USD" ? cost.currency : "CVE";
  const usdToCveRate =
    cost.usdToCveRate && cost.usdToCveRate > 0
      ? cost.usdToCveRate
      : DEFAULT_USD_TO_CVE;
  const platformFeePercent = clamp(
    Number(cost.platformFeePercent ?? DEFAULT_PLATFORM_FEE_PERCENT),
    0,
    99,
  );
  const buyPriceCve = convertToCve(
    Number(cost.buyPrice ?? 0),
    currency,
    usdToCveRate,
    eurToCveRate,
  );
  const extraCostCve = Math.max(0, Math.round(Number(cost.extraCostCve ?? 0)));
  const totalCostCve = buyPriceCve + extraCostCve;

  const expectedResaleCve = Math.round(
    (usedPriceCve.min + usedPriceCve.max) / 2,
  );
  const netResaleCve = Math.round(
    expectedResaleCve * (1 - platformFeePercent / 100),
  );
  const estimatedProfitCve = netResaleCve - totalCostCve;
  const multiplier =
    totalCostCve > 0
      ? Number((netResaleCve / totalCostCve).toFixed(2))
      : 0;

  let verdict: Verdict = "TALVEZ";
  if (totalCostCve > 0) {
    if (multiplier >= 1.5) {
      verdict = "COMPRAR";
    } else if (multiplier >= 1.2) {
      verdict = "TALVEZ";
    } else {
      verdict = "PASSAR";
    }
  }

  return {
    buyPriceCve,
    extraCostCve,
    totalCostCve,
    expectedResaleCve,
    netResaleCve,
    estimatedProfitCve,
    multiplier,
    verdict,
  };
}

function isUnknownBrand(brand: string): boolean {
  return /n[aã]o identificad[ao]( com certeza)?|desconhecid[ao]|sem marca/i.test(
    brand,
  );
}

/**
 * Limpa e encurta a searchQuery para 3–6 palavras-chave exatas
 * (Marca + Modelo + Tipo), melhorando Google Shopping e eBay Sold.
 */
export function cleanSearchQuery(
  raw: string,
  fallback = "vintage item",
): string {
  const stripped = raw
    .replace(/n[aã]o identificad[ao]( com certeza)?|desconhecid[ao]|sem marca/gi, " ")
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!stripped) {
    return fallback;
  }

  const deduped: string[] = [];
  const seen = new Set<string>();
  for (const word of stripped.split(" ")) {
    if (!word) continue;
    const key = word.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(word);
    }
    if (deduped.length >= 6) break;
  }

  return deduped.join(" ").trim() || fallback;
}

export function buildMarketLinks(searchQuery: string): DeepInspectMarketLinks {
  const cleanQuery = cleanSearchQuery(searchQuery, "vintage fashion item");
  const encoded = encodeURIComponent(cleanQuery);
  return {
    googleShoppingNew: `https://www.google.com/search?tbm=shop&q=${encoded}`,
    ebaySoldUsed: `https://www.ebay.com/sch/i.html?_nkw=${encoded}&LH_Sold=1&LH_Complete=1`,
    googleSearch: `https://www.google.com/search?q=${encoded}`,
    vinted: `https://www.vinted.com/catalog?search_text=${encoded}`,
    shein: `https://www.shein.com/pdsearch/${encoded}/`,
  };
}

function buildVerdictReasonPt(profit: ProfitCalculation): string {
  if (profit.totalCostCve <= 0) {
    return `Revenda usada estimada em ${profit.netResaleCve.toLocaleString("pt-PT")} CVE. Introduza o preço pedido para calcular o multiplicador.`;
  }
  if (profit.verdict === "COMPRAR") {
    return `Boa margem (${profit.multiplier.toFixed(2)}x o custo total). Lucro líquido estimado de ${profit.estimatedProfitCve.toLocaleString("pt-PT")} CVE.`;
  }
  if (profit.verdict === "TALVEZ") {
    return `Margem moderada (${profit.multiplier.toFixed(2)}x o custo total). Tente negociar o preço de compra.`;
  }
  return `Margem baixa (${profit.multiplier.toFixed(2)}x o custo total). Abaixo do mínimo recomendado de 1.2x.`;
}

interface RawLiveScanOutput {
  detections?: Array<{
    label?: string;
    category?: string;
    box?: number[];
    estimatedResaleEur?: { min?: number; max?: number };
    confidence?: number;
    highlight?: boolean;
  }>;
  summaryPt?: string;
}

export async function analyzeLiveScan(
  image: ImagePayload,
  eurToCveRate = DEFAULT_EUR_TO_CVE,
): Promise<LiveScanResponse> {
  const ai = getGenAIClient();

  const prompt = [
    "Identifica 1 a 3 artigos com melhor potencial de revenda nesta imagem.",
    "Responde em Português (PT) curto e direto.",
    "Para cada artigo: label curta em PT, categoria (roupa, malas, calcado, perfumes, relogios, livros, brinquedos), caixa [ymin, xmin, ymax, xmax] na escala 0-1000, faixa realista de revenda usado em EUR (min, max), confiança (0-100).",
    "Marca highlight=true APENAS no 1 artigo com melhor valor/oportunidade.",
  ].join(" ");

  const response = await ai.models.generateContent({
    model: LIVE_SCAN_MODEL,
    contents: [toInlinePart(image), prompt],
    config: {
      temperature: 0.2,
      responseMimeType: "application/json",
      responseJsonSchema: {
        type: Type.OBJECT,
        properties: {
          detections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: [
                    "roupa",
                    "malas",
                    "calcado",
                    "perfumes",
                    "relogios",
                    "livros",
                    "brinquedos",
                  ],
                },
                box: {
                  type: Type.ARRAY,
                  items: { type: Type.INTEGER },
                },
                estimatedResaleEur: {
                  type: Type.OBJECT,
                  properties: {
                    min: { type: Type.NUMBER },
                    max: { type: Type.NUMBER },
                  },
                  required: ["min", "max"],
                },
                confidence: { type: Type.INTEGER },
                highlight: { type: Type.BOOLEAN },
              },
              required: [
                "label",
                "category",
                "box",
                "estimatedResaleEur",
                "confidence",
                "highlight",
              ],
            },
          },
          summaryPt: { type: Type.STRING },
        },
        required: ["detections", "summaryPt"],
      },
    },
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error("O modelo não devolveu resposta estruturada.");
  }

  const parsed = JSON.parse(rawText) as RawLiveScanOutput;
  const rawDetections = Array.isArray(parsed.detections)
    ? parsed.detections.slice(0, 3)
    : [];

  let bestIndex = rawDetections.findIndex((d) => Boolean(d.highlight));
  if (bestIndex === -1 && rawDetections.length > 0) {
    bestIndex = rawDetections.reduce((bestIdx, item, idx, arr) => {
      const currMax = Number(item.estimatedResaleEur?.max ?? 0);
      const prevMax = Number(arr[bestIdx]?.estimatedResaleEur?.max ?? 0);
      return currMax > prevMax ? idx : bestIdx;
    }, 0);
  }

  const detections: LiveScanDetection[] = rawDetections.map((item, idx) => {
    const isBest = idx === bestIndex;
    return {
      id: `det-${idx + 1}`,
      label: (item.label ?? "Artigo detetado").trim(),
      category: normalizeCategory(item.category),
      box: normalizeBox(item.box),
      estimatedResaleCve: eurToCveRange(item.estimatedResaleEur, eurToCveRate),
      confidence: Math.round(clamp(Number(item.confidence ?? 70), 0, 100)),
      isBestFind: isBest,
      highlight: isBest,
      ...(isBest ? { callout: "VER ESTE" } : {}),
    };
  });

  return {
    detections,
    bestFindId: bestIndex >= 0 ? detections[bestIndex].id : null,
    summaryPt:
      parsed.summaryPt?.trim() ||
      (detections.length > 0
        ? `${detections.length} artigo(s) identificado(s) no varrimento.`
        : "Nenhum artigo de destaque detetado neste enquadramento."),
    analyzedAt: new Date().toISOString(),
  };
}

interface RawDeepInspectOutput {
  ocrText?: string;
  brand?: string;
  itemName?: string;
  eraOrStyle?: string;
  searchQuery?: string;
  summaryPt?: string;
  originalityScore?: number;
  conditionScore?: number;
  checks?: Array<{
    label?: string;
    status?: string;
    note?: string;
  }>;
  newPriceEur?: { min?: number; max?: number };
  usedPriceEur?: { min?: number; max?: number };
}

export async function analyzeDeepInspect({
  images,
  category,
  cost,
  eurToCveRate = DEFAULT_EUR_TO_CVE,
  model = DEEP_INSPECT_MODEL,
  webDetection = null,
}: DeepInspectRequestOptions): Promise<DeepInspectApiResponse> {
  const ai = getGenAIClient();
  const categoryDef = CATEGORIES[category];
  const checklistText = categoryDef.checklist.join(", ");

  const visualMatchLines: string[] = [];
  if (webDetection) {
    if (webDetection.bestGuess) {
      visualMatchLines.push(`- Melhor correspondência: ${webDetection.bestGuess}`);
    }
    if (webDetection.entities.length > 0) {
      visualMatchLines.push(
        `- Entidades identificadas: ${webDetection.entities.join(", ")}`,
      );
    }
    if (webDetection.matchingPages.length > 0) {
      visualMatchLines.push(
        `- Títulos de páginas com imagem correspondente:\n${webDetection.matchingPages
          .map((page) => `  • ${page.title}`)
          .join("\n")}`,
      );
    }
  }

  const promptLines = [
    `És um especialista em avaliação de artigos para revenda em Cabo Verde (mercado Sukupira, Instagram, WhatsApp e Facebook Marketplace).`,
    `Categoria selecionada: ${categoryDef.name}.`,
    `REGRA OBRIGATÓRIA — OCR ESTRITO EM PRIMEIRO LUGAR:`,
    `1. Primeiro, lê LITERALMENTE (verbatim) todo o texto visível nas fotos e escreve-o em "ocrText": nome da marca, modelo, fragrância/variante, tamanho/ml, código de referência ou texto de etiqueta.`,
    `2. NUNCA inventes, adivinhes ou substituas uma marca por outra parecida. Se a marca ou o modelo NÃO estiverem claramente visíveis/legíveis nas fotos nem confirmados em "Verified Visual Web Matches", devolve exatamente "Não identificado com certeza" em "brand" e usa uma descrição visual concisa (sem nome de marca) em "itemName" e "searchQuery".`,
    `3. Constrói "searchQuery" APENAS com 3 a 6 palavras-chave exatas e curtas: Marca + Modelo + Tipo (ex.: "Coach crossbody leather bag", "Carolina Herrera Good Girl 80ml", "Seiko stainless steel watch"). Sem palavras desnecessárias, sem adjetivos vagos e sem pontuação.`,
  ];

  if (visualMatchLines.length > 0) {
    promptLines.push(
      ``,
      `Verified Visual Web Matches (Google Cloud Vision WEB_DETECTION):`,
      ...visualMatchLines,
      `Usa estas correspondências visuais verificadas como referência principal para identificar a marca e o modelo exatos em "brand", "itemName", "searchQuery" e nas estimativas de preço Novo/Usado (convertidas em CVE no sistema) — em vez de adivinhar. Mantém sempre a verificação de estado físico e sinais de originalidade diretamente a partir das fotos.`,
      ``,
    );
  }

  promptLines.push(
    `Devolve todos os campos de texto em Português (PT), exceto "ocrText" (verbatim como está na foto) e "searchQuery" (3 a 6 palavras-chave exactas/universais para Google Shopping e eBay Sold).`,
    `Pontos obrigatórios do checklist a avaliar: ${checklistText}.`,
    `Para cada ponto do checklist usa status: "ok" (passou), "atencao" (alerta/dúvida), "problema" (defeito/falso) ou "nao_visivel" (não dá para ver nas fotos), com uma nota curta em PT.`,
    `Estima realisticamente o preço de retalho NOVO em EUR (newPriceEur) e o preço de revenda USADO em EUR (usedPriceEur) com base no mercado global.`,
  );

  const prompt = promptLines.join("\n");

  const imageParts = images.slice(0, 3).map(toInlinePart);

  const responseJsonSchema = {
    type: Type.OBJECT,
    properties: {
      ocrText: { type: Type.STRING },
      brand: { type: Type.STRING },
      itemName: { type: Type.STRING },
      eraOrStyle: { type: Type.STRING },
      searchQuery: { type: Type.STRING },
      summaryPt: { type: Type.STRING },
      originalityScore: { type: Type.INTEGER },
      conditionScore: { type: Type.INTEGER },
      checks: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            label: { type: Type.STRING },
            status: {
              type: Type.STRING,
              enum: ["ok", "atencao", "problema", "nao_visivel"],
            },
            note: { type: Type.STRING },
          },
          required: ["label", "status", "note"],
        },
      },
      newPriceEur: {
        type: Type.OBJECT,
        properties: {
          min: { type: Type.NUMBER },
          max: { type: Type.NUMBER },
        },
        required: ["min", "max"],
      },
      usedPriceEur: {
        type: Type.OBJECT,
        properties: {
          min: { type: Type.NUMBER },
          max: { type: Type.NUMBER },
        },
        required: ["min", "max"],
      },
    },
    required: [
      "ocrText",
      "brand",
      "itemName",
      "eraOrStyle",
      "searchQuery",
      "summaryPt",
      "originalityScore",
      "conditionScore",
      "checks",
      "newPriceEur",
      "usedPriceEur",
    ],
  };

  const response = await ai.models.generateContent({
    model,
    contents: [...imageParts, prompt],
    config: {
      temperature: 0.1,
      responseMimeType: "application/json",
      responseJsonSchema,
    },
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error("O modelo não devolveu resposta estruturada.");
  }

  const parsed = JSON.parse(rawText) as RawDeepInspectOutput;

  const newPriceCve = eurToCveRange(parsed.newPriceEur, eurToCveRate);
  const usedPriceCve = eurToCveRange(parsed.usedPriceEur, eurToCveRate);
  const profit = calculateProfit(usedPriceCve, cost, eurToCveRate);

  const ocrText = (parsed.ocrText ?? "").trim();
  const rawBrand = (parsed.brand ?? "").trim();
  const brand = rawBrand || "Não identificado com certeza";
  const itemName = (parsed.itemName ?? categoryDef.shortName).trim();
  const fallbackQuery = [isUnknownBrand(brand) ? "" : brand, itemName]
    .filter(Boolean)
    .join(" ");
  const searchQuery = cleanSearchQuery(
    parsed.searchQuery || fallbackQuery,
    cleanSearchQuery(categoryDef.shortName, categoryDef.name),
  );

  const checks: CheckItemResult[] = (
    Array.isArray(parsed.checks) && parsed.checks.length > 0
      ? parsed.checks
      : categoryDef.checklist.map((label) => ({
          label,
          status: "nao_visivel",
          note: "Não foi possível confirmar pelas fotos enviadas.",
        }))
  ).map((c) => ({
    label: (c.label ?? "Verificação").trim(),
    status: VALID_CHECK_STATUSES.has(c.status as CheckStatus)
      ? (c.status as CheckStatus)
      : "atencao",
    note: (c.note ?? "Sem observações adicionais.").trim(),
  }));

  const visualMatches: VisualMatches | undefined =
    webDetection &&
    (webDetection.bestGuess || webDetection.matchingPages.length > 0)
      ? {
          ...(webDetection.bestGuess
            ? { bestGuess: webDetection.bestGuess }
            : {}),
          matchingPages: webDetection.matchingPages,
        }
      : undefined;

  return {
    itemName,
    brand,
    eraOrStyle: (parsed.eraOrStyle ?? "Contemporâneo").trim(),
    ...(ocrText ? { ocrText } : {}),
    category,
    summaryPt: (
      parsed.summaryPt ?? "Análise concluída com base nas imagens enviadas."
    ).trim(),
    newPriceCve,
    usedPriceCve,
    newPriceRange: newPriceCve,
    usedPriceRange: usedPriceCve,
    originalityScore: Math.round(
      clamp(Number(parsed.originalityScore ?? 50), 0, 100),
    ),
    conditionScore: Math.round(
      clamp(Number(parsed.conditionScore ?? 50), 0, 100),
    ),
    checks,
    verdict: profit.verdict,
    verdictReasonPt: buildVerdictReasonPt(profit),
    searchQuery,
    marketLinks: buildMarketLinks(searchQuery),
    profit,
    ...(visualMatches ? { visualMatches } : {}),
  };
}
