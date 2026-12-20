"use client";

import { formatCveCompact } from "@/lib/mockScan";
import type { ShelfDetection } from "@/types/scan";

interface SweepOverlayProps {
  detections: ShelfDetection[];
  bestFindId: string | null;
  active: boolean;
  onSelectDetection: (detection: ShelfDetection) => void;
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value / 10));
}

export function SweepOverlay({
  detections,
  bestFindId,
  active,
  onSelectDetection,
}: SweepOverlayProps) {
  if (detections.length === 0) {
    return null;
  }

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-200 ${
        active ? "opacity-100" : "opacity-80"
      }`}
    >
      {detections.map((item) => {
        const [ymin, xmin, ymax, xmax] = item.box;
        const top = clampPercent(ymin);
        const left = clampPercent(xmin);
        const bottom = clampPercent(ymax);
        const right = clampPercent(xmax);
        const height = Math.max(8, bottom - top);
        const width = Math.max(12, right - left);

        const isBest = item.isBestFind || item.id === bestFindId;
        const rangeText = `${formatCveCompact(item.estimatedResaleCve.min)}–${formatCveCompact(item.estimatedResaleCve.max)} CVE`;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectDetection(item)}
            style={{
              top: `${top}%`,
              left: `${left}%`,
              width: `${width}%`,
              height: `${height}%`,
            }}
            className={`pointer-events-auto absolute rounded-2xl text-left transition active:scale-[0.98] ${
              isBest
                ? "border-2 border-amber-400 bg-amber-400/10 shadow-[0_0_24px_rgba(251,191,36,0.35)]"
                : "border border-white/65 bg-black/10"
            }`}
            aria-label={`${isBest ? "VER ESTE: " : ""}${item.label}, revenda estimada ${rangeText}`}
          >
            {/* Tag superior */}
            <div className="absolute -top-7 left-0 flex max-w-[220px] flex-wrap items-center gap-1 whitespace-nowrap">
              {isBest && (
                <span className="inline-flex items-center rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-black tracking-wide text-zinc-950 shadow-sm">
                  {item.callout || "VER ESTE"}
                </span>
              )}
              <span
                className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold backdrop-blur-md ${
                  isBest
                    ? "bg-zinc-950/85 text-amber-300 ring-1 ring-amber-400/50"
                    : "bg-zinc-950/75 text-white ring-1 ring-white/20"
                }`}
              >
                {rangeText}
              </span>
            </div>

            {/* Etiqueta inferior do artigo */}
            <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1 rounded-lg bg-zinc-950/75 px-2 py-1 backdrop-blur-md">
              <span className="truncate text-[11px] font-medium text-white">
                {item.label}
              </span>
              {isBest && (
                <span className="shrink-0 text-[10px] font-bold text-amber-300">
                  Ver ›
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
