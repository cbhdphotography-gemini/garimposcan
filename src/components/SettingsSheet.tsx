"use client";

import { DEFAULT_EUR_TO_CVE } from "@/types/scan";
import { DEFAULT_SETTINGS, type ExtendedAppSettings } from "@/lib/storage";

interface SettingsSheetProps {
  settings: ExtendedAppSettings;
  onChange: (next: Partial<ExtendedAppSettings>) => void;
  onReset?: () => void;
}

export function SettingsSheet({ settings, onChange, onReset }: SettingsSheetProps) {
  return (
    <section
      className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4"
      aria-label="Definições da Aplicação"
    >
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-white">Definições</h2>
          <p className="text-xs text-zinc-400">
            Câmbio, taxas e metas de lucro em CVE.
          </p>
        </div>
        {onReset && (
          <button
            type="button"
            onClick={() => onReset()}
            className="min-h-11 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs font-medium text-zinc-300 hover:border-zinc-500"
          >
            Repor padrão
          </button>
        )}
      </div>

      {/* Câmbios */}
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-zinc-300">
            EUR → CVE (fixo)
          </span>
          <input
            type="text"
            readOnly
            value={`${DEFAULT_EUR_TO_CVE} CVE`}
            className="min-h-11 w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 text-sm font-medium text-zinc-400"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-zinc-300">
            USD → CVE (editável)
          </span>
          <input
            type="number"
            inputMode="decimal"
            min="1"
            step="0.5"
            value={settings.usdToCveRate}
            onChange={(e) => {
              const raw = parseFloat(e.target.value);
              if (Number.isFinite(raw) && raw > 0) {
                onChange({ usdToCveRate: raw });
              }
            }}
            className="min-h-11 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-sm font-semibold text-white focus:border-amber-400 focus:outline-none"
          />
        </label>
      </div>

      {/* Taxa de Plataforma */}
      <label className="block space-y-1">
        <span className="text-xs font-medium text-zinc-300">
          Taxa de Plataforma (%)
        </span>
        <input
          type="number"
          inputMode="decimal"
          min="0"
          max="100"
          step="0.5"
          value={settings.platformFeePercent}
          onChange={(e) => {
            const raw = parseFloat(e.target.value);
            onChange({
              platformFeePercent: Number.isFinite(raw)
                ? Math.min(100, Math.max(0, raw))
                : DEFAULT_SETTINGS.platformFeePercent,
            });
          }}
          className="min-h-11 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-sm font-semibold text-white focus:border-amber-400 focus:outline-none"
        />
        <span className="block text-[11px] text-zinc-400">
          Padrão 0% para vendas locais (Instagram, WhatsApp, Facebook Marketplace).
        </span>
      </label>

      {/* Multiplicadores-alvo */}
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-emerald-300">
            Multiplicador COMPRAR (x)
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
                onChange({ buyMultiplier: raw });
              }
            }}
            className="min-h-11 w-full rounded-xl border border-emerald-500/30 bg-zinc-950 px-3 text-sm font-semibold text-emerald-200 focus:border-emerald-400 focus:outline-none"
          />
          <span className="block text-[11px] text-zinc-400">Padrão: 1.5x</span>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-amber-300">
            Multiplicador TALVEZ (x)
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
                onChange({
                  maybeMultiplier: Math.min(raw, settings.buyMultiplier),
                });
              }
            }}
            className="min-h-11 w-full rounded-xl border border-amber-500/30 bg-zinc-950 px-3 text-sm font-semibold text-amber-200 focus:border-amber-400 focus:outline-none"
          />
          <span className="block text-[11px] text-zinc-400">Padrão: 1.2x</span>
        </label>
      </div>

      {/* Intervalo de Varrimento ao Vivo */}
      <label className="block space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-zinc-300">
            Intervalo do Varrimento ao Vivo
          </span>
          <span className="font-semibold text-amber-300">
            {(settings.sweepIntervalMs / 1000).toFixed(1)}s
          </span>
        </div>
        <input
          type="range"
          min={2500}
          max={3000}
          step={100}
          value={Math.min(3000, Math.max(2500, settings.sweepIntervalMs))}
          onChange={(e) =>
            onChange({ sweepIntervalMs: parseInt(e.target.value, 10) })
          }
          className="h-2 w-full cursor-pointer accent-amber-400"
        />
        <div className="flex justify-between text-[11px] text-zinc-500">
          <span>2.5s</span>
          <span>3.0s</span>
        </div>
      </label>
    </section>
  );
}
