import {
  DEFAULT_EUR_TO_CVE,
  DEFAULT_PLATFORM_FEE_PERCENT,
  DEFAULT_SWEEP_INTERVAL_MS,
  DEFAULT_USD_TO_CVE,
  type AppSettings,
  type CostInput,
  type CurrencyCode,
  type FlipItem,
  type FlipStatus,
  type ProfitCalculation,
  type Verdict,
} from "@/types/scan";

export const STORAGE_KEYS = {
  FLIPS: "garimposcan:flips:v1",
  SETTINGS: "garimposcan:settings:v1",
} as const;

export const MAX_THUMBNAIL_BYTES = 24 * 1024; // ~24KB para evitar overflow no localStorage
export const MAX_STORED_FLIPS = 120;

export const DEFAULT_BUY_MULTIPLIER = 1.5;
export const DEFAULT_MAYBE_MULTIPLIER = 1.2;

/**
 * Definições da aplicação estendidas com os multiplicadores-alvo editáveis
 * (mantendo compatibilidade total com AppSettings em src/types/scan.ts).
 */
export interface ExtendedAppSettings extends AppSettings {
  buyMultiplier: number;
  maybeMultiplier: number;
  visionEnabled: boolean;
}

export const DEFAULT_SETTINGS: ExtendedAppSettings = {
  usdToCveRate: DEFAULT_USD_TO_CVE,
  eurToCveRate: DEFAULT_EUR_TO_CVE,
  platformFeePercent: DEFAULT_PLATFORM_FEE_PERCENT,
  sweepIntervalMs: DEFAULT_SWEEP_INTERVAL_MS,
  buyMultiplier: DEFAULT_BUY_MULTIPLIER,
  maybeMultiplier: DEFAULT_MAYBE_MULTIPLIER,
  visionEnabled: true,
};

/**
 * Item de histórico estendido com preço real de venda (CVE) e data de venda.
 * Compatível com FlipItem de src/types/scan.ts sem alterar o contrato base.
 */
export interface StoredFlipItem extends FlipItem {
  soldPriceCve?: number;
  soldAt?: string;
}

export function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function formatCve(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return `${safe.toLocaleString("pt-PT")} CVE`;
}

export function convertToCve(
  amount: number,
  currency: CurrencyCode,
  usdToCveRate: number = DEFAULT_USD_TO_CVE,
): number {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  if (currency === "EUR") return safeAmount * DEFAULT_EUR_TO_CVE;
  if (currency === "USD") return safeAmount * (usdToCveRate > 0 ? usdToCveRate : DEFAULT_USD_TO_CVE);
  return safeAmount;
}

export function evaluateVerdict(
  multiplier: number,
  buyMultiplier: number = DEFAULT_BUY_MULTIPLIER,
  maybeMultiplier: number = DEFAULT_MAYBE_MULTIPLIER,
): Verdict {
  if (multiplier >= buyMultiplier) return "COMPRAR";
  if (multiplier >= maybeMultiplier) return "TALVEZ";
  return "PASSAR";
}

export function calculateQuickProfit(
  expectedResaleCve: number,
  cost: CostInput,
  buyMultiplier: number = DEFAULT_BUY_MULTIPLIER,
  maybeMultiplier: number = DEFAULT_MAYBE_MULTIPLIER,
): ProfitCalculation {
  const usdRate = cost.usdToCveRate ?? DEFAULT_USD_TO_CVE;
  const feePercent = Math.min(100, Math.max(0, cost.platformFeePercent ?? DEFAULT_PLATFORM_FEE_PERCENT));
  const buyPriceCve = convertToCve(cost.buyPrice, cost.currency, usdRate);
  const extraCostCve = Number.isFinite(cost.extraCostCve) ? Math.max(0, cost.extraCostCve) : 0;
  const totalCostCve = buyPriceCve + extraCostCve;
  const safeResale = Number.isFinite(expectedResaleCve) ? Math.max(0, expectedResaleCve) : 0;
  const netResaleCve = safeResale * (1 - feePercent / 100);
  const estimatedProfitCve = netResaleCve - totalCostCve;
  const multiplier = totalCostCve > 0 ? netResaleCve / totalCostCve : 0;
  const verdict = evaluateVerdict(multiplier, buyMultiplier, maybeMultiplier);

  return {
    buyPriceCve: Math.round(buyPriceCve),
    extraCostCve: Math.round(extraCostCve),
    totalCostCve: Math.round(totalCostCve),
    expectedResaleCve: Math.round(safeResale),
    netResaleCve: Math.round(netResaleCve),
    estimatedProfitCve: Math.round(estimatedProfitCve),
    multiplier: Number(multiplier.toFixed(2)),
    verdict,
  };
}

/** Estima o tamanho aproximado de uma data URL em bytes. */
export function estimateDataUrlBytes(dataUrl: string): number {
  if (!dataUrl) return 0;
  const commaIdx = dataUrl.indexOf(",");
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return Math.ceil((base64.length * 3) / 4);
}

/**
 * Comprime uma miniatura para garantir ~15–25KB máx. no localStorage.
 * Se já for pequena ou estiver fora do browser, devolve como está.
 */
export async function compressThumbnailDataUrl(
  dataUrl: string,
  maxBytes: number = MAX_THUMBNAIL_BYTES,
): Promise<string> {
  if (!isBrowser() || !dataUrl || estimateDataUrlBytes(dataUrl) <= maxBytes) {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      let targetWidth = Math.min(180, img.width || 180);
      let quality = 0.65;

      const tryRender = (): string => {
        const scale = targetWidth / (img.width || targetWidth);
        const targetHeight = Math.max(1, Math.round((img.height || targetWidth) * scale));
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) return dataUrl;
        ctx.clearRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        return canvas.toDataURL("image/jpeg", quality);
      };

      let result = tryRender();
      let attempts = 0;
      while (estimateDataUrlBytes(result) > maxBytes && attempts < 5) {
        quality = Math.max(0.32, quality - 0.1);
        targetWidth = Math.max(96, Math.round(targetWidth * 0.8));
        result = tryRender();
        attempts += 1;
      }

      resolve(estimateDataUrlBytes(result) <= maxBytes ? result : "");
    };
    img.onerror = () => resolve("");
    img.src = dataUrl;
  });
}

function safeWriteJson(key: string, value: unknown): boolean {
  if (!isBrowser()) return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    const isQuotaError =
      err instanceof DOMException &&
      (err.name === "QuotaExceededError" || err.code === 22 || err.code === 1014);
    if (!isQuotaError) {
      return false;
    }
    return false;
  }
}

export function loadSettings(): ExtendedAppSettings {
  if (!isBrowser()) return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ExtendedAppSettings>;
    return {
      usdToCveRate:
        typeof parsed.usdToCveRate === "number" && parsed.usdToCveRate > 0
          ? parsed.usdToCveRate
          : DEFAULT_USD_TO_CVE,
      eurToCveRate: DEFAULT_EUR_TO_CVE,
      platformFeePercent:
        typeof parsed.platformFeePercent === "number" && parsed.platformFeePercent >= 0
          ? Math.min(100, parsed.platformFeePercent)
          : DEFAULT_PLATFORM_FEE_PERCENT,
      sweepIntervalMs:
        typeof parsed.sweepIntervalMs === "number" && parsed.sweepIntervalMs >= 1500
          ? parsed.sweepIntervalMs
          : DEFAULT_SWEEP_INTERVAL_MS,
      buyMultiplier:
        typeof parsed.buyMultiplier === "number" && parsed.buyMultiplier >= 1
          ? parsed.buyMultiplier
          : DEFAULT_BUY_MULTIPLIER,
      maybeMultiplier:
        typeof parsed.maybeMultiplier === "number" && parsed.maybeMultiplier >= 1
          ? parsed.maybeMultiplier
          : DEFAULT_MAYBE_MULTIPLIER,
      visionEnabled:
        typeof parsed.visionEnabled === "boolean" ? parsed.visionEnabled : true,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(next: Partial<ExtendedAppSettings>): ExtendedAppSettings {
  const current = loadSettings();
  const merged: ExtendedAppSettings = {
    ...current,
    ...next,
    eurToCveRate: DEFAULT_EUR_TO_CVE,
  };
  if (merged.maybeMultiplier > merged.buyMultiplier) {
    merged.maybeMultiplier = merged.buyMultiplier;
  }
  safeWriteJson(STORAGE_KEYS.SETTINGS, merged);
  return merged;
}

export function loadFlips(): StoredFlipItem[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.FLIPS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredFlipItem[]) : [];
  } catch {
    return [];
  }
}

function persistFlipsWithQuotaRecovery(items: StoredFlipItem[]): boolean {
  const trimmed = items.slice(0, MAX_STORED_FLIPS);
  if (safeWriteJson(STORAGE_KEYS.FLIPS, trimmed)) {
    return true;
  }
  // Em caso de QuotaExceededError, remove primeiro miniaturas dos itens mais antigos
  const fallback = trimmed.map((item, idx) =>
    idx >= 20 ? { ...item, thumbnailDataUrl: "" } : item,
  );
  if (safeWriteJson(STORAGE_KEYS.FLIPS, fallback)) {
    return true;
  }
  // Último recurso: mantém os 40 registos mais recentes sem miniaturas pesadas
  const compact = fallback.slice(0, 40).map((item) => ({
    ...item,
    thumbnailDataUrl: estimateDataUrlBytes(item.thumbnailDataUrl) > 12_000 ? "" : item.thumbnailDataUrl,
  }));
  return safeWriteJson(STORAGE_KEYS.FLIPS, compact);
}

export function saveFlip(item: StoredFlipItem): StoredFlipItem[] {
  const safeThumb =
    estimateDataUrlBytes(item.thumbnailDataUrl) > MAX_THUMBNAIL_BYTES
      ? ""
      : item.thumbnailDataUrl;
  const sanitized: StoredFlipItem = {
    ...item,
    thumbnailDataUrl: safeThumb,
  };
  const existing = loadFlips().filter((entry) => entry.id !== sanitized.id);
  const next = [sanitized, ...existing];
  persistFlipsWithQuotaRecovery(next);
  return next;
}

export function updateFlipStatus(
  id: string,
  status: FlipStatus,
  soldPriceCve?: number,
): StoredFlipItem[] {
  const next = loadFlips().map((item) => {
    if (item.id !== id) return item;
    if (status === "vendido") {
      const validSold =
        typeof soldPriceCve === "number" && Number.isFinite(soldPriceCve) && soldPriceCve >= 0
          ? Math.round(soldPriceCve)
          : item.soldPriceCve ?? item.profit.expectedResaleCve;
      return {
        ...item,
        status,
        soldPriceCve: validSold,
        soldAt: item.soldAt ?? new Date().toISOString(),
      };
    }
    return {
      ...item,
      status,
    };
  });
  persistFlipsWithQuotaRecovery(next);
  return next;
}

export function deleteFlip(id: string): StoredFlipItem[] {
  const next = loadFlips().filter((item) => item.id !== id);
  persistFlipsWithQuotaRecovery(next);
  return next;
}

export function clearFlips(): StoredFlipItem[] {
  if (isBrowser()) {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.FLIPS);
    } catch {
      // ignora erro de armazenamento
    }
  }
  return [];
}

export interface FlipSummaryStats {
  totalGastoCve: number;
  valorEmStockCve: number;
  lucroRealizadoCve: number;
  countComprado: number;
  countVendido: number;
}

export function computeFlipSummary(items: StoredFlipItem[]): FlipSummaryStats {
  let totalGastoCve = 0;
  let valorEmStockCve = 0;
  let lucroRealizadoCve = 0;
  let countComprado = 0;
  let countVendido = 0;

  for (const item of items) {
    const cost = Math.max(0, item.profit.totalCostCve || 0);
    if (item.status === "comprado") {
      totalGastoCve += cost;
      valorEmStockCve += Math.max(0, item.profit.expectedResaleCve || 0);
      countComprado += 1;
    } else if (item.status === "vendido") {
      totalGastoCve += cost;
      const sold = item.soldPriceCve ?? item.profit.expectedResaleCve ?? 0;
      lucroRealizadoCve += sold - cost;
      countVendido += 1;
    }
  }

  return {
    totalGastoCve: Math.round(totalGastoCve),
    valorEmStockCve: Math.round(valorEmStockCve),
    lucroRealizadoCve: Math.round(lucroRealizadoCve),
    countComprado,
    countVendido,
  };
}
