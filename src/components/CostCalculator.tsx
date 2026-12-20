"use client";

import { useMemo } from "react";
import {
  DEFAULT_EUR_TO_CVE,
  type CostInput,
  type CurrencyCode,
  type ProfitCalculation,
} from "@/types/scan";
import {
  calculateQuickProfit,
  convertToCve,
  formatCve,
  type ExtendedAppSettings,
} from "@/lib/storage";

interface CostCalculatorProps {
  cost: CostInput;
  onChange: (next: CostInput) => void;
  settings: ExtendedAppSettings;
  onSettingsChange?: (next: Partial<ExtendedAppSettings>) => void;
  /** Revenda estimada opcional (CVE) para calcular lucro e veredicto em tempo real. */
  expectedResaleCve?: number;
  /** Permite mostrar/editar os multiplicadores-alvo (COMPRAR / TALVEZ) inline. */
  showTargetMultipliers?: boolean;
  compact?: boolean;
}

const CURRENCIES: { code: CurrencyCode; label: string; hint: string }[] = [
  { code: "CVE", label: "CVE", hint: "Padrão" },
  { code: "EUR", label: "EUR", hint: `${DEFAULT_EUR_TO_CVE}` },
  { code: "USD", label: "USD", hint: "Editável" },
];

export function CostCalculator({
  cost,
  onChange,
  settings,
  onSettingsChange,
  expectedResaleCve = 0,
  showTargetMultipliers = true,
  compact = false,
}: CostCalculatorProps) {
  const effectiveUsdRate = cost.usdToCveRate ?? settings.usdToCveRate;
  const effectiveFee = cost.platformFeePercent ?? settings.platformFeePercent;

  const profit: ProfitCalculation = useMemo(
    () =>
      calculateQuickProfit(
        expectedResaleCve,
        {
          ...cost,
          usdToCveRate: effectiveUsdRate,
          platformFeePercent: effectiveFee,
        },
        settings.buyMultiplier,
        settings.maybeMultiplier,
      ),
    [
      expectedResaleCve,
      cost,
      effectiveUsdRate,
      effectiveFee,
      settings.buyMultiplier,
      settings.maybeMultiplier,
    ],
  );

  const buyInCve = convertToCve(cost.buyPrice, cost.currency, effectiveUsdRate);

  const verdictStyles =
    profit.verdict === "COMPRAR"
      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
      : profit.verdict === "TALVEZ"
        ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
        : "bg-rose-500/15 text-rose-300 border-rose-500/40";

  return (
    <section
      className={`rounded-2xl border border-zinc-800 bg-zinc-900/80 ${
        compact ? "p-3" : "p-4"
      } space-y-3`}
      aria-label="Calculadora Rápida de Custos e Lucro"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-zinc-100">
            Calculadora Rápida (CVE)
          </h3>
          <p className="text-xs text-zinc-400">
            1 EUR = {DEFAULT_EUR_TO_CVE} CVE · 1 USD = {effectiveUsdRate} CVE
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] uppercase tracking-wide text-zinc-400">
            Custo Total
          </p>
          <p className="text-sm font-bold text-white">
            {formatCve(profit.totalCostCve)}
          </p>
        </div>
      </div>

      {/* Seletor de Moeda */}
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Moeda de compra">
        {CURRENCIES.map((item) => {
          const active = cost.currency === item.code;
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => onChange({ ...cost, currency: item.code })}
              className={`min-h-11 rounded-xl border px-2 text-center transition ${
                active
                  ? "border-amber-400 bg-amber-400/15 text-amber-200 font-semibold"
                  : "border-zinc-700 bg-zinc-950/60 text-zinc-300 hover:border-zinc-500"
              }`}
            >
              <span className="block text-sm leading-tight">{item.label}</span>
              <span className="block text-[10px] opacity-75">
                {item.code === "USD" ? `${effectiveUsdRate}` : item.hint}
              </span>
            </button>
          );
        })}
      </div>

      {/* Preço de Compra + Custo Extra / Envio */}
      <div className="grid grid-cols-2 gap-2.5">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-zinc-300">
            Preço de Compra ({cost.currency})
          </span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={cost.buyPrice === 0 ? "" : cost.buyPrice}
            placeholder="0"
            onChange={(e) => {
              const raw = parseFloat(e.target.value);
              onChange({
                ...cost,
                buyPrice: Number.isFinite(raw) ? Math.max(0, raw) : 0,
              });
            }}
            className="min-h-11 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-sm font-medium text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
          />
          {cost.currency !== "CVE" && (
            <span className="block text-[11px] text-zinc-400">
              ≈ {formatCve(buyInCve)}
            </span>
          )}
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-zinc-300">
            Custo Extra / Envio (CVE)
          </span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={cost.extraCostCve === 0 ? "" : cost.extraCostCve}
            placeholder="0"
            onChange={(e) => {
              const raw = parseFloat(e.target.value);
              onChange({
                ...cost,
                extraCostCve: Number.isFinite(raw) ? Math.max(0, raw) : 0,
              });
            }}
            className="min-h-11 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-sm font-medium text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
          />
          <span className="block text-[11px] text-zinc-400">
            Shein / UE / EUA
          </span>
        </label>
      </div>

      {/* Taxa de Plataforma + Conversão USD */}
      <div className="grid grid-cols-2 gap-2.5">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-zinc-300">
            Taxa Plataforma (%)
          </span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            max="100"
            step="0.5"
            value={effectiveFee}
            onChange={(e) => {
              const raw = parseFloat(e.target.value);
              const clamped = Number.isFinite(raw) ? Math.min(100, Math.max(0, raw)) : 0;
              onChange({ ...cost, platformFeePercent: clamped });
              onSettingsChange?.({ platformFeePercent: clamped });
            }}
            className="min-h-11 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-sm font-medium text-white focus:border-amber-400 focus:outline-none"
          />
          <span className="block text-[11px] text-zinc-400">
            0% local (IG/WA/FB)
          </span>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-zinc-300">
            Câmbio 1 USD (CVE)
          </span>
          <input
            type="number"
            inputMode="decimal"
            min="1"
            step="0.5"
            value={effectiveUsdRate}
            onChange={(e) => {
              const raw = parseFloat(e.target.value);
              const valid = Number.isFinite(raw) && raw > 0 ? raw : 103;
              onChange({ ...cost, usdToCveRate: valid });
              onSettingsChange?.({ usdToCveRate: valid });
            }}
            className="min-h-11 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-sm font-medium text-white focus:border-amber-400 focus:outline-none"
          />
          <span className="block text-[11px] text-zinc-400">
            EUR fixo: {DEFAULT_EUR_TO_CVE}
          </span>
        </label>
      </div>

      {/* Multiplicadores-alvo editáveis */}
      {showTargetMultipliers && onSettingsChange && (
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-emerald-300">
              Alvo COMPRAR (x)
            </span>
            <input
              type="number"
              inputMode="decimal"
              min="1"
              step="0.1"
              value={settings.buyMultiplier}
              onChange={(e) => {
                const raw = parseFloat(e.target.value);
                if (Number.isFinite(raw) && raw >= 1) {
                  onSettingsChange({ buyMultiplier: raw });
                }
              }}
              className="min-h-11 w-full rounded-xl border border-emerald-500/30 bg-zinc-950 px-3 text-sm font-semibold text-emerald-200 focus:border-emerald-400 focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-amber-300">
              Alvo TALVEZ (x)
            </span>
            <input
              type="number"
              inputMode="decimal"
              min="1"
              step="0.1"
              value={settings.maybeMultiplier}
              onChange={(e) => {
                const raw = parseFloat(e.target.value);
                if (Number.isFinite(raw) && raw >= 1) {
                  onSettingsChange({
                    maybeMultiplier: Math.min(raw, settings.buyMultiplier),
                  });
                }
              }}
              className="min-h-11 w-full rounded-xl border border-amber-500/30 bg-zinc-950 px-3 text-sm font-semibold text-amber-200 focus:border-amber-400 focus:outline-none"
            />
          </label>
        </div>
      )}

      {/* Pré-visualização de Veredicto quando há revenda estimada */}
      {expectedResaleCve > 0 && profit.totalCostCve > 0 && (
        <div
          className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${verdictStyles}`}
        >
          <div>
            <p className="text-xs opacity-85">Lucro Líquido Estimado</p>
            <p className="text-base font-bold">
              {profit.estimatedProfitCve >= 0 ? "+" : ""}
              {formatCve(profit.estimatedProfitCve)}
            </p>
          </div>
          <div className="text-right">
            <span className="inline-block rounded-lg bg-black/25 px-2 py-0.5 text-xs font-bold">
              {profit.verdict}
            </span>
            <p className="mt-0.5 text-xs font-semibold">
              {profit.multiplier.toFixed(2)}x
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
