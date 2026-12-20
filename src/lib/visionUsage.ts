const VISION_USAGE_STORAGE_KEY = "garimposcan_vision_usage";
export const VISION_MONTHLY_LIMIT = 950;

export interface StoredVisionUsage {
  month: string;
  count: number;
}

export interface VisionUsageStatus {
  month: string;
  count: number;
  limit: number;
  remaining: number;
  isLimitReached: boolean;
}

function getCurrentMonthKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function buildStatus(month: string, count: number): VisionUsageStatus {
  const safeCount = Math.max(0, Math.floor(count));
  const remaining = Math.max(0, VISION_MONTHLY_LIMIT - safeCount);
  return {
    month,
    count: safeCount,
    limit: VISION_MONTHLY_LIMIT,
    remaining,
    isLimitReached: safeCount >= VISION_MONTHLY_LIMIT,
  };
}

function persistUsage(data: StoredVisionUsage): void {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(VISION_USAGE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignora erro de quota no localStorage
  }
}

export function getVisionUsage(): VisionUsageStatus {
  const currentMonth = getCurrentMonthKey();
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return buildStatus(currentMonth, 0);
  }

  try {
    const raw = window.localStorage.getItem(VISION_USAGE_STORAGE_KEY);
    if (!raw) {
      return buildStatus(currentMonth, 0);
    }
    const parsed = JSON.parse(raw) as Partial<StoredVisionUsage>;
    if (parsed.month !== currentMonth) {
      const resetData: StoredVisionUsage = { month: currentMonth, count: 0 };
      persistUsage(resetData);
      return buildStatus(currentMonth, 0);
    }
    const count =
      typeof parsed.count === "number" && Number.isFinite(parsed.count)
        ? Math.max(0, Math.floor(parsed.count))
        : 0;
    return buildStatus(currentMonth, count);
  } catch {
    return buildStatus(currentMonth, 0);
  }
}

export function incrementVisionUsage(): VisionUsageStatus {
  const current = getVisionUsage();
  const nextCount = current.count + 1;
  persistUsage({ month: current.month, count: nextCount });
  return buildStatus(current.month, nextCount);
}

export function resetVisionUsage(): VisionUsageStatus {
  const currentMonth = getCurrentMonthKey();
  persistUsage({ month: currentMonth, count: 0 });
  return buildStatus(currentMonth, 0);
}
