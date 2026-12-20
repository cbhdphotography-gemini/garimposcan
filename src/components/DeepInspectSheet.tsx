"use client";

import { useCallback, useMemo, useState } from "react";
import { CATEGORY_LIST, getCategoryById } from "@/lib/categories";
import {
  compressedImageToFile,
  type CompressedImage,
} from "@/lib/image";
import {
  buildGoogleSearchUrl,
  calculateProfitLocal,
  formatCve,
} from "@/lib/mockScan";
import type {
  CategoryId,
  CheckStatus,
  CostInput,
  DeepInspectResult,
  ProfitCalculation,
  Verdict,
} from "@/types/scan";

interface DeepInspectSheetProps {
  open: boolean;
  onClose: () => void;
  category: CategoryId;
  onSelectCategory: (id: CategoryId) => void;
  photos: CompressedImage[];
  onRemovePhoto: (index: number) => void;
  onCaptureAnother: () => void;
  onOpenGallery: () => void;
  cost: CostInput;
  buyMultiplier?: number;
  maybeMultiplier?: number;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  result: DeepInspectResult | null;
  isMockResult: boolean;
  errorText: string | null;
  onSaveToHistory: (profit: ProfitCalculation) => void;
  savedToHistory: boolean;
}

function getVerdictBanner(verdict: Verdict): string {
  switch (verdict) {
    case "COMPRAR":
      return "border-emerald-400/50 bg-emerald-500/15 text-emerald-200";
    case "TALVEZ":
      return "border-amber-400/50 bg-amber-500/15 text-amber-200";
    case "PASSAR":
      return "border-rose-400/50 bg-rose-500/15 text-rose-200";
  }
}

function getVerdictBadge(verdict: Verdict): string {
  switch (verdict) {
    case "COMPRAR":
      return "bg-emerald-400 text-zinc-950";
    case "TALVEZ":
      return "bg-amber-400 text-zinc-950";
    case "PASSAR":
      return "bg-rose-400 text-zinc-950";
  }
}

function getCheckMeta(status: CheckStatus): { label: string; cls: string } {
  switch (status) {
    case "ok":
      return {
        label: "OK",
        cls: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30",
      };
    case "atencao":
      return {
        label: "Atenção",
        cls: "bg-amber-500/20 text-amber-300 border-amber-400/30",
      };
    case "problema":
      return {
        label: "Problema",
        cls: "bg-rose-500/20 text-rose-300 border-rose-400/30",
      };
    case "nao_visivel":
    default:
      return {
        label: "Não visível",
        cls: "bg-zinc-700/40 text-zinc-300 border-white/15",
      };
  }
}

function getHostnameLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return url;
  }
}

export function DeepInspectSheet({
  open,
  onClose,
  category,
  onSelectCategory,
  photos,
  onRemovePhoto,
  onCaptureAnother,
  onOpenGallery,
  cost,
  buyMultiplier = 1.5,
  maybeMultiplier = 1.2,
  onAnalyze,
  isAnalyzing,
  result,
  isMockResult,
  errorText,
  onSaveToHistory,
  savedToHistory,
}: DeepInspectSheetProps) {
  const categoryDef = getCategoryById(category);
  const [lensStatus, setLensStatus] = useState<string | null>(null);

  const handleSearchGoogleLens = useCallback(async () => {
    setLensStatus(null);
    const primaryPhoto = photos[0];
    if (!primaryPhoto) {
      window.open("https://lens.google.com/", "_blank", "noopener,noreferrer");
      return;
    }

    const file = compressedImageToFile(
      primaryPhoto,
      `garimposcan-${Date.now()}.jpg`,
    );

    const canShareFiles =
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [file] });

    if (canShareFiles) {
      try {
        await navigator.share({
          files: [file],
          title: "Pesquisar no Google Lens",
        });
        return;
      } catch (err) {
        if (
          (err instanceof DOMException && err.name === "AbortError") ||
          (err instanceof Error && err.name === "AbortError")
        ) {
          return;
        }
        setLensStatus(
          "Partilha nativa indisponível — a abrir Google Lens no navegador.",
        );
      }
    }

    window.open("https://lens.google.com/", "_blank", "noopener,noreferrer");
  }, [photos]);

  const liveProfit = useMemo(() => {
    if (!result) return null;
    const base = calculateProfitLocal(result.usedPriceCve, cost);
    const verdict: Verdict =
      base.totalCostCve <= 0
        ? "TALVEZ"
        : base.multiplier >= buyMultiplier
          ? "COMPRAR"
          : base.multiplier >= maybeMultiplier
            ? "TALVEZ"
            : "PASSAR";
    return { ...base, verdict };
  }, [buyMultiplier, cost, maybeMultiplier, result]);

  if (!open) return null;

  const googleSearchHref = result
    ? buildGoogleSearchUrl(result.searchQuery || `${result.brand} ${result.itemName}`)
    : "#";

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Inspeção Detalhada"
    >
      {/* Tap outside backdrop to close */}
      <button
        type="button"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
        aria-label="Fechar Inspeção Detalhada"
      />

      <section className="relative z-10 flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border-t border-white/15 bg-zinc-950/95 shadow-2xl backdrop-blur-xl">
        {/* Handle + Header */}
        <div className="shrink-0 border-b border-white/10 px-4 pt-2.5 pb-3">
          <div className="mx-auto mb-2.5 h-1.5 w-11 rounded-full bg-white/25" />
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold tracking-tight text-white">
                Inspeção Detalhada
              </h2>
              <p className="text-[11px] text-zinc-400">
                1–3 fotos guiadas para estimar originalidade, estado e lucro em CVE.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-200 transition active:scale-95 active:bg-white/15"
              aria-label="Fechar"
            >
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {/* Category selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                Categoria
              </span>
              <span className="text-[11px] text-amber-300">
                {categoryDef.shortName}
              </span>
            </div>

            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
              {CATEGORY_LIST.map((cat) => {
                const active = cat.id === category;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    className={`min-h-11 shrink-0 rounded-full px-3.5 text-xs font-semibold transition active:scale-95 ${
                      active
                        ? "bg-amber-400 text-zinc-950 shadow-sm"
                        : "border border-white/15 bg-white/5 text-zinc-200"
                    }`}
                  >
                    {cat.shortName}
                  </button>
                );
              })}
            </div>

            {/* 2–3 angle guide */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <p className="mb-1.5 text-[11px] font-semibold text-zinc-200">
                Guia rápido de ângulos ({categoryDef.name})
              </p>
              <ol className="space-y-1">
                {categoryDef.photoTips.map((tip, idx) => (
                  <li
                    key={tip}
                    className="flex items-start gap-2 text-[11px] text-zinc-300"
                  >
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-[9px] font-bold text-amber-300">
                      {idx + 1}
                    </span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Photo strip (1–3 photos) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                Fotos ({photos.length}/3)
              </span>
              {photos.length < 3 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onCaptureAnother}
                    className="min-h-9 rounded-full border border-white/15 bg-white/10 px-3 text-[11px] font-semibold text-white active:scale-95"
                  >
                    + Câmara
                  </button>
                  <button
                    type="button"
                    onClick={onOpenGallery}
                    className="min-h-9 rounded-full border border-white/15 bg-white/5 px-3 text-[11px] font-semibold text-zinc-200 active:scale-95"
                  >
                    + Galeria
                  </button>
                </div>
              )}
            </div>

            {photos.length === 0 ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onCaptureAnother}
                  className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-white/25 bg-white/5 text-xs font-medium text-zinc-200 active:scale-95"
                >
                  <span>Tirar foto agora</span>
                  <span className="text-[10px] text-zinc-400">Até 3 ângulos</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenGallery}
                  className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-white/25 bg-white/5 text-xs font-medium text-zinc-200 active:scale-95"
                >
                  <span>Carregar da Galeria</span>
                  <span className="text-[10px] text-zinc-400">1 a 3 imagens</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  {photos.map((photo, idx) => (
                    <div
                      key={`${photo.width}-${photo.height}-${idx}`}
                      className="relative aspect-square overflow-hidden rounded-2xl border border-white/15 bg-zinc-900"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.dataUrl}
                        alt={`Foto ${idx + 1} do artigo`}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-1 left-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        {idx === 0 ? "Frente" : idx === 1 ? "Detalhe" : "Defeitos"}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemovePhoto(idx)}
                        className="absolute top-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white active:scale-95"
                        aria-label={`Remover foto ${idx + 1}`}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>

                {/* 1-tap Google Lens button on photo preview */}
                <button
                  type="button"
                  onClick={() => void handleSearchGoogleLens()}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-sky-400/40 bg-sky-500/15 px-3.5 text-xs font-bold text-sky-200 transition active:scale-[0.98] active:bg-sky-500/25"
                >
                  <svg
                    className="h-4 w-4 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                    <circle cx="12" cy="13" r="3" />
                  </svg>
                  <span>Pesquisar no Google Lens</span>
                </button>
                {lensStatus && (
                  <p className="text-[11px] text-sky-200/80">{lensStatus}</p>
                )}
              </div>
            )}
          </div>

          {/* Primary analyze button */}
          <button
            type="button"
            onClick={onAnalyze}
            disabled={isAnalyzing}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 px-4 text-sm font-bold text-zinc-950 shadow-lg shadow-amber-400/20 transition active:scale-[0.98] disabled:opacity-60"
          >
            {isAnalyzing ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-950 border-t-transparent" />
                A analisar artigo...
              </>
            ) : result ? (
              "Reanalisar artigo"
            ) : (
              "Analisar artigo"
            )}
          </button>

          {errorText && (
            <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              {errorText}
            </p>
          )}

          {/* Breakdown Result */}
          {result && liveProfit && (
            <div className="space-y-3 pt-1">
              {/* Verdict Banner */}
              <div
                className={`rounded-2xl border p-3.5 ${getVerdictBanner(liveProfit.verdict)}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-black tracking-wide uppercase ${getVerdictBadge(
                          liveProfit.verdict,
                        )}`}
                      >
                        {liveProfit.verdict}
                      </span>
                      {liveProfit.totalCostCve > 0 && (
                        <span className="text-xs font-bold tabular-nums">
                          {liveProfit.multiplier.toFixed(2)}x retorno
                        </span>
                      )}
                      {isMockResult && (
                        <span className="rounded bg-black/30 px-1.5 py-0.5 text-[9px] font-medium text-amber-200">
                          Demonstração
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-white">
                      {result.itemName}
                    </h3>
                    <p className="text-[11px] text-zinc-300">{result.brand}</p>
                  </div>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-100/90">
                  {result.summaryPt}
                </p>
              </div>

              {/* Price cards */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-2.5">
                  <span className="block text-[10px] font-medium text-zinc-400">
                    Preço Novo
                  </span>
                  <span className="mt-1 block text-xs font-bold text-white tabular-nums">
                    {formatCve(result.newPriceCve.min)}
                  </span>
                  <span className="block text-[10px] text-zinc-400 tabular-nums">
                    até {formatCve(result.newPriceCve.max)}
                  </span>
                </div>

                <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-2.5">
                  <span className="block text-[10px] font-medium text-amber-200">
                    Preço Usado
                  </span>
                  <span className="mt-1 block text-xs font-bold text-amber-300 tabular-nums">
                    {formatCve(result.usedPriceCve.min)}
                  </span>
                  <span className="block text-[10px] text-amber-200/80 tabular-nums">
                    até {formatCve(result.usedPriceCve.max)}
                  </span>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-2.5">
                  <span className="block text-[10px] font-medium text-zinc-400">
                    Lucro Estimado
                  </span>
                  <span
                    className={`mt-1 block text-xs font-bold tabular-nums ${
                      liveProfit.totalCostCve === 0
                        ? "text-zinc-300"
                        : liveProfit.estimatedProfitCve >= 0
                          ? "text-emerald-300"
                          : "text-rose-300"
                    }`}
                  >
                    {liveProfit.totalCostCve === 0
                      ? "—"
                      : `${liveProfit.estimatedProfitCve >= 0 ? "+" : ""}${formatCve(
                          liveProfit.estimatedProfitCve,
                        )}`}
                  </span>
                  <span className="block text-[10px] text-zinc-400 tabular-nums">
                    {liveProfit.totalCostCve === 0
                      ? "Define preço"
                      : `Custo: ${formatCve(liveProfit.totalCostCve)}`}
                  </span>
                </div>
              </div>

              {/* Originalidade & Estado bars */}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="text-zinc-300">Originalidade</span>
                    <span className="font-bold text-white tabular-nums">
                      {result.originalityScore}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all"
                      style={{
                        width: `${Math.max(0, Math.min(100, result.originalityScore))}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="text-zinc-300">Estado</span>
                    <span className="font-bold text-white tabular-nums">
                      {result.conditionScore}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-amber-400 transition-all"
                      style={{
                        width: `${Math.max(0, Math.min(100, result.conditionScore))}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Correspondências Visuais na Web (Google Cloud Vision) */}
              {result.visualMatches &&
                (result.visualMatches.bestGuess ||
                  result.visualMatches.matchingPages.length > 0) && (
                  <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                        Correspondências Visuais na Web
                      </h4>
                      {result.visualMatches.bestGuess && (
                        <span className="inline-flex items-center rounded-full border border-sky-400/35 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-sky-200">
                          {result.visualMatches.bestGuess}
                        </span>
                      )}
                    </div>
                    {result.visualMatches.matchingPages.length > 0 && (
                      <div className="space-y-1.5">
                        {result.visualMatches.matchingPages
                          .slice(0, 4)
                          .map((page) => (
                            <a
                              key={`${page.url}-${page.title}`}
                              href={page.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-left transition active:scale-[0.98] active:bg-white/10"
                            >
                              <div className="min-w-0">
                                <span className="block truncate text-xs font-semibold text-zinc-100">
                                  {page.title}
                                </span>
                                <span className="block truncate text-[10px] text-zinc-400">
                                  {getHostnameLabel(page.url)}
                                </span>
                              </div>
                              <span className="shrink-0 text-xs text-sky-300">
                                ↗
                              </span>
                            </a>
                          ))}
                      </div>
                    )}
                  </div>
                )}

              {/* Checklist */}
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                <h4 className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                  Verificação da categoria
                </h4>
                <ul className="space-y-2">
                  {result.checks.map((check) => {
                    const meta = getCheckMeta(check.status);
                    return (
                      <li
                        key={check.label}
                        className="flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-zinc-100">
                            {check.label}
                          </span>
                          <p className="text-[11px] text-zinc-400">
                            {check.note}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${meta.cls}`}
                        >
                          {meta.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* 1-tap online verification buttons */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                    Verificar online (1 toque)
                  </span>
                  {result.searchQuery && (
                    <span className="truncate text-[10px] text-zinc-400">
                      “{result.searchQuery}”
                    </span>
                  )}
                </div>

                {/* Prominent Google Lens button on result card */}
                <button
                  type="button"
                  onClick={() => void handleSearchGoogleLens()}
                  className="flex min-h-12 w-full items-center justify-between rounded-xl border border-sky-400/50 bg-sky-500/20 px-3.5 text-xs font-bold text-sky-100 shadow-sm transition active:scale-[0.98] active:bg-sky-500/30"
                >
                  <span className="flex items-center gap-2">
                    <svg
                      className="h-4 w-4 shrink-0 text-sky-300"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                      <circle cx="12" cy="13" r="3" />
                    </svg>
                    Pesquisar no Google Lens
                  </span>
                  <span className="text-sky-300">↗</span>
                </button>

                <div className="grid grid-cols-1 gap-2">
                  <a
                    href={result.marketLinks.googleShoppingNew}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-11 items-center justify-between rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-white transition active:scale-[0.98] active:bg-white/15"
                  >
                    <span>Ver Novo — Google Shopping</span>
                    <span className="text-zinc-400">↗</span>
                  </a>
                  <a
                    href={result.marketLinks.ebaySoldUsed}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-11 items-center justify-between rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-white transition active:scale-[0.98] active:bg-white/15"
                  >
                    <span>Ver Usado — eBay Vendidos</span>
                    <span className="text-zinc-400">↗</span>
                  </a>
                  {result.marketLinks.vinted && (
                    <a
                      href={result.marketLinks.vinted}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-11 items-center justify-between rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-white transition active:scale-[0.98] active:bg-white/15"
                    >
                      <span>Ver Usado — Vinted</span>
                      <span className="text-zinc-400">↗</span>
                    </a>
                  )}
                  {result.marketLinks.shein && (
                    <a
                      href={result.marketLinks.shein}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-11 items-center justify-between rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-white transition active:scale-[0.98] active:bg-white/15"
                    >
                      <span>Referência — Shein</span>
                      <span className="text-zinc-400">↗</span>
                    </a>
                  )}
                  <a
                    href={googleSearchHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-11 items-center justify-between rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-white transition active:scale-[0.98] active:bg-white/15"
                  >
                    <span>Pesquisar no Google</span>
                    <span className="text-zinc-400">↗</span>
                  </a>
                </div>
              </div>

              {/* Guardar no Histórico */}
              <button
                type="button"
                onClick={() => onSaveToHistory(liveProfit)}
                disabled={savedToHistory}
                className={`flex min-h-12 w-full items-center justify-center rounded-2xl border px-4 text-sm font-bold transition active:scale-[0.98] ${
                  savedToHistory
                    ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-300"
                    : "border-white/20 bg-white text-zinc-950"
                }`}
              >
                {savedToHistory
                  ? "Guardado no Histórico"
                  : "Guardar no Histórico"}
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
