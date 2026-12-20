"use client";

import { DEFAULT_EUR_TO_CVE } from "@/types/scan";
import { DEFAULT_SETTINGS, type ExtendedAppSettings } from "@/lib/storage";
import { getVisionUsage } from "@/lib/visionUsage";

interface SettingsSheetProps {
  settings: ExtendedAppSettings;
  onChange: (next: Partial<ExtendedAppSettings>) => void;
  onReset?: () => void;
}

export function SettingsSheet({ settings, onChange, onReset }: SettingsSheetProps) {
  const visionUsage = getVisionUsage();
  const usagePercent = Math.min(
    100,
    Math.round((visionUsage.count / visionUsage.limit) * 100),
  );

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

      {/* Pesquisa Visual Web (Google Cloud Vision) */}
      <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="block text-xs font-medium text-zinc-200">
              Ativar Pesquisa Visual Web
            </span>
            <span className="block text-[11px] text-zinc-400">
              Identifica marca e modelo na Inspeção Detalhada.
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.visionEnabled}
            aria-label="Ativar Pesquisa Visual Web"
            onClick={() =>
              onChange({ visionEnabled: !settings.visionEnabled })
            }
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              settings.visionEnabled ? "bg-amber-400" : "bg-zinc-700"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-zinc-950 transition-transform ${
                settings.visionEnabled ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-zinc-300">
              Pesquisas Visuais (mês): {visionUsage.count} / {visionUsage.limit}
            </span>
            <span className="text-zinc-400 tabular-nums">{usagePercent}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className={`h-full rounded-full transition-all ${
                visionUsage.isLimitReached ? "bg-amber-400" : "bg-sky-400"
              }`}
              style={{ width: `${usagePercent}%` }}
            />
          </div>
          {visionUsage.isLimitReached && (
            <p className="text-[11px] text-amber-300">
              Limite mensal gratuito atingido — a usar apenas Gemini até ao próximo mês.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
