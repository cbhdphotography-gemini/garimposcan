"use client";

import { useState } from "react";
import { convertToCve, formatCve, formatCveCompact } from "@/lib/mockScan";
import {
  DEFAULT_EUR_TO_CVE,
  DEFAULT_USD_TO_CVE,
  type CostInput,
  type CurrencyCode,
  type Verdict,
} from "@/types/scan";

interface LiveHudProps {
  cost: CostInput;
  onChangeCost: (next: CostInput) => void;
  originalityScore: number | null;
  conditionScore: number | null;
  expectedResaleCve: number | null;
  verdict: Verdict | null;
  sweepActive: boolean;
  isAnalyzing: boolean;
  isMockMode: boolean;
  statusText: string | null;
}

const CURRENCIES: CurrencyCode[] = ["CVE", "EUR", "USD"];

function getVerdictStyles(verdict: Verdict | null): string {
  switch (verdict) {
    case "COMPRAR":
      return "bg-emerald-500/20 text-emerald-300 border-emerald-400/50 shadow-[0_0_16px_rgba(16,185,129,0.35)]";
    case "TALVEZ":
      return "bg-amber-500/20 text-amber-300 border-amber-400/50 shadow-[0_0_16px_rgba(245,158,11,0.35)]";
    case "PASSAR":
      return "bg-rose-500/20 text-rose-300 border-rose-400/50 shadow-[0_0_16px_rgba(244,63,94,0.35)]";
    default:
      return "bg-white/10 text-zinc-300 border-white/15";
  }
}

function getVerdictDot(verdict: Verdict | null): string {
  switch (verdict) {
    case "COMPRAR":
      return "bg-emerald-400";
    case "TALVEZ":
      return "bg-amber-400";
    case "PASSAR":
      return "bg-rose-400";
    default:
      return "bg-zinc-400";
  }
}

export function LiveHud({
  cost,
  onChangeCost,
  originalityScore,
  conditionScore,
  expectedResaleCve,
  verdict,
  sweepActive,
  isAnalyzing,
  isMockMode,
  statusText,
}: LiveHudProps) {
  const [editorOpen, setEditorOpen] = useState(false);

  const usdRate = cost.usdToCveRate ?? DEFAULT_USD_TO_CVE;
  const convertedBuyCve = Math.round(
    convertToCve(cost.buyPrice, cost.currency, usdRate),
  );
  const totalCostCve = convertedBuyCve + Math.round(cost.extraCostCve || 0);

  const priceDisplay =
    cost.buyPrice > 0
      ? cost.currency === "CVE"
        ? `${formatCveCompact(cost.buyPrice)}`
        : `${cost.buyPrice} ${cost.currency}`
      : "Definir";

  return (
    <header className="pointer-events-auto fixed inset-x-0 top-0 z-30 px-2.5 pt-[max(0.625rem,env(safe-area-inset-top))]">
      {/* Astra-style dark glassmorphic HUD bar */}
      <div className="mx-auto max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-zinc-950/75 shadow-2xl backdrop-blur-xl">
        <div className="grid grid-cols-[1.1fr_0.8fr_0.75fr_1fr_auto] items-center gap-1 px-2.5 py-2">
          {/* PREÇO (tappable) */}
          <button
            type="button"
            onClick={() => setEditorOpen((prev) => !prev)}
            className={`flex min-h-11 flex-col items-start justify-center rounded-xl px-2 py-1 text-left transition active:scale-95 ${
              editorOpen
                ? "bg-white/15 ring-1 ring-white/30"
                : "bg-white/5 hover:bg-white/10"
            }`}
            aria-expanded={editorOpen}
            aria-label="Editar preço de compra"
          >
            <span className="text-[9px] font-semibold tracking-wider text-zinc-400 uppercase">
              PREÇO
            </span>
            <span className="w-full truncate text-xs font-bold text-white tabular-nums">
              {priceDisplay}
            </span>
          </button>

          {/* ORIGINAL (%) */}
          <div className="flex flex-col items-center justify-center px-0.5 text-center">
            <span className="text-[9px] font-semibold tracking-wider text-zinc-400 uppercase">
              ORIGINAL
            </span>
            <span className="text-xs font-bold text-zinc-100 tabular-nums">
              {originalityScore !== null ? `${originalityScore}%` : "—"}
            </span>
          </div>

          {/* ESTADO (%) */}
          <div className="flex flex-col items-center justify-center px-0.5 text-center">
            <span className="text-[9px] font-semibold tracking-wider text-zinc-400 uppercase">
              ESTADO
            </span>
            <span className="text-xs font-bold text-zinc-100 tabular-nums">
              {conditionScore !== null ? `${conditionScore}%` : "—"}
            </span>
          </div>

          {/* REVENDA (CVE) */}
          <div className="flex flex-col items-center justify-center px-0.5 text-center">
            <span className="text-[9px] font-semibold tracking-wider text-zinc-400 uppercase">
              REVENDA
            </span>
            <span className="w-full truncate text-xs font-bold text-amber-300 tabular-nums">
              {expectedResaleCve !== null
                ? `${formatCveCompact(expectedResaleCve)}`
                : "—"}
            </span>
          </div>

          {/* Pulsing VERDICT pill */}
          <div
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-2.5 text-[10px] font-black tracking-wide whitespace-nowrap uppercase ${getVerdictStyles(
              verdict,
            )} ${verdict ? "animate-pulse" : ""}`}
            style={verdict ? { animationDuration: "2.2s" } : undefined}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${getVerdictDot(verdict)}`}
            />
            {verdict ?? "PRONTO"}
          </div>
        </div>

        {/* Status strip */}
        {(sweepActive || isAnalyzing || statusText || isMockMode) && (
          <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-black/30 px-3 py-1 text-[10px]">
            <div className="flex min-w-0 items-center gap-1.5 text-zinc-300">
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  isAnalyzing
                    ? "animate-ping bg-amber-400"
                    : sweepActive
                      ? "bg-emerald-400"
                      : "bg-zinc-500"
                }`}
              />
              <span className="truncate">
                {isAnalyzing
                  ? "A analisar imagem..."
                  : statusText ??
                    (sweepActive
                      ? "Varrimento ao vivo ativo (2,5s)"
                      : "Pronto para garimpar")}
              </span>
            </div>
            {isMockMode && (
              <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-medium text-amber-200">
                Exemplo
              </span>
            )}
          </div>
        )}

        {/* Inline price editor drawer */}
        {editorOpen && (
          <div className="space-y-3 border-t border-white/15 bg-zinc-950/95 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-200">
                Preço pedido / compra
              </span>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="min-h-8 rounded-lg px-2.5 text-xs font-medium text-zinc-400 active:bg-white/10 active:text-white"
              >
                Fechar
              </button>
            </div>

            {/* Currency selector */}
            <div className="grid grid-cols-3 gap-1.5">
              {CURRENCIES.map((curr) => {
                const selected = cost.currency === curr;
                return (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => onChangeCost({ ...cost, currency: curr })}
                    className={`min-h-11 rounded-xl text-xs font-bold transition active:scale-95 ${
                      selected
                        ? "bg-amber-400 text-zinc-950"
                        : "border border-white/15 bg-white/5 text-zinc-200"
                    }`}
                  >
                    {curr}
                  </button>
                );
              })}
            </div>

            {/* Price and extra cost inputs */}
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1 block text-[10px] font-medium text-zinc-400">
                  Preço ({cost.currency})
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={cost.buyPrice > 0 ? cost.buyPrice : ""}
                  onChange={(e) => {
                    const raw = Number.parseFloat(e.target.value);
                    onChangeCost({
                      ...cost,
                      buyPrice: Number.isFinite(raw) && raw >= 0 ? raw : 0,
                    });
                  }}
                  placeholder={cost.currency === "CVE" ? "Ex.: 2000" : "Ex.: 20"}
                  className="min-h-11 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-sm font-semibold text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-[10px] font-medium text-zinc-400">
                  Custo Extra / Envio (CVE)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={cost.extraCostCve > 0 ? cost.extraCostCve : ""}
                  onChange={(e) => {
                    const raw = Number.parseFloat(e.target.value);
                    onChangeCost({
                      ...cost,
                      extraCostCve: Number.isFinite(raw) && raw >= 0 ? raw : 0,
                    });
                  }}
                  placeholder="0"
                  className="min-h-11 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-sm font-semibold text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                />
              </label>
            </div>

            {/* Conversion summary */}
            <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-[11px]">
              <span className="text-zinc-400">
                {cost.currency === "EUR"
                  ? `1 EUR = ${DEFAULT_EUR_TO_CVE} CVE`
                  : cost.currency === "USD"
                    ? `1 USD = ${usdRate} CVE`
                    : "Custo total em CVE"}
              </span>
              <span className="font-bold text-white tabular-nums">
                Total: {formatCve(totalCostCve)}
              </span>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
