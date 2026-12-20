"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { CameraView } from "@/components/CameraView";
import { CostCalculator } from "@/components/CostCalculator";
import { DeepInspectSheet } from "@/components/DeepInspectSheet";
import { HistoryDrawer } from "@/components/HistoryDrawer";
import { LiveHud } from "@/components/LiveHud";
import { SettingsSheet } from "@/components/SettingsSheet";
import { SweepOverlay } from "@/components/SweepOverlay";
import {
  DEEP_INSPECT_JPEG_QUALITY,
  DEEP_INSPECT_MAX_EDGE,
  MAX_UPLOAD_IMAGE_BYTES,
  captureVideoFrame,
  compressImageFile,
  createThumbnailDataUrl,
  type CompressedImage,
} from "@/lib/image";
import {
  buildMockDeepInspect,
  getMidPriceCve,
  getMockLiveScanResponse,
} from "@/lib/mockScan";
import {
  DEFAULT_SETTINGS,
  calculateQuickProfit,
  clearFlips,
  compressThumbnailDataUrl,
  deleteFlip,
  loadFlips,
  loadSettings,
  saveFlip,
  saveSettings,
  updateFlipStatus,
  type ExtendedAppSettings,
  type StoredFlipItem,
} from "@/lib/storage";
import { getVisionUsage, incrementVisionUsage } from "@/lib/visionUsage";
import {
  type CategoryId,
  type CostInput,
  type DeepInspectResult,
  type ProfitCalculation,
  type ShelfDetection,
  type ShelfSweepResponse,
} from "@/types/scan";

const MAX_PHOTOS = 3;
const DEEP_INSPECT_TIMEOUT_MS = 15_000;

type ActivePanel = "none" | "calc" | "history" | "settings";

export function GarimpoScanner() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const liveRequestInFlightRef = useRef(false);

  const [settings, setSettings] = useState<ExtendedAppSettings>(DEFAULT_SETTINGS);
  const [flips, setFlips] = useState<StoredFlipItem[]>([]);
  const [activePanel, setActivePanel] = useState<ActivePanel>("none");

  const [cameraReady, setCameraReady] = useState(false);
  const [sweepActive, setSweepActive] = useState(false);
  const [isTabVisible, setIsTabVisible] = useState(true);
  const [isLiveAnalyzing, setIsLiveAnalyzing] = useState(false);
  const [liveStatusText, setLiveStatusText] = useState<string | null>(null);
  const [isLiveMock, setIsLiveMock] = useState(false);
  const [sweepResponse, setSweepResponse] = useState<ShelfSweepResponse | null>(
    null,
  );

  // Shared cost input for HUD, Calculadora Rápida & Deep Inspect
  const [cost, setCost] = useState<CostInput>({
    buyPrice: 0,
    currency: "CVE",
    extraCostCve: 0,
    usdToCveRate: DEFAULT_SETTINGS.usdToCveRate,
    platformFeePercent: DEFAULT_SETTINGS.platformFeePercent,
  });

  // Deep Inspect bottom sheet state
  const [inspectOpen, setInspectOpen] = useState(false);
  const [category, setCategory] = useState<CategoryId>("malas");
  const [photos, setPhotos] = useState<CompressedImage[]>([]);
  const [isDeepAnalyzing, setIsDeepAnalyzing] = useState(false);
  const [inspectResult, setInspectResult] = useState<DeepInspectResult | null>(
    null,
  );
  const [isDeepMock, setIsDeepMock] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [savedToHistory, setSavedToHistory] = useState(false);

  // Load persisted settings & flip log on client mount
  useEffect(() => {
    const loadedSettings = loadSettings();
    setSettings(loadedSettings);
    setCost((prev) => ({
      ...prev,
      usdToCveRate: loadedSettings.usdToCveRate,
      platformFeePercent: loadedSettings.platformFeePercent,
    }));
    setFlips(loadFlips());
  }, []);

  const handleSettingsChange = useCallback(
    (patch: Partial<ExtendedAppSettings>) => {
      const updated = saveSettings(patch);
      setSettings(updated);
      setCost((prev) => ({
        ...prev,
        usdToCveRate: updated.usdToCveRate,
        platformFeePercent: updated.platformFeePercent,
      }));
    },
    [],
  );

  const handleResetSettings = useCallback(() => {
    const updated = saveSettings(DEFAULT_SETTINGS);
    setSettings(updated);
    setCost((prev) => ({
      ...prev,
      usdToCveRate: updated.usdToCveRate,
      platformFeePercent: updated.platformFeePercent,
    }));
  }, []);

  // Auto-pause live scan when tab is hidden
  useEffect(() => {
    const handleVisibility = () => {
      setIsTabVisible(!document.hidden);
    };
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  const overlayOpen = inspectOpen || activePanel !== "none";

  const runLiveScan = useCallback(async () => {
    if (liveRequestInFlightRef.current) return;
    liveRequestInFlightRef.current = true;
    setIsLiveAnalyzing(true);

    try {
      const video = videoRef.current;
      const frame = video ? captureVideoFrame(video, 640, 0.65) : null;

      if (!frame) {
        const mock = getMockLiveScanResponse();
        setSweepResponse(mock);
        setIsLiveMock(true);
        setLiveStatusText("Modo exemplo ativo (câmara não detetada)");
        return;
      }

      try {
        const res = await fetch("/api/live-scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: frame.base64,
            mimeType: frame.mimeType,
            eurToCveRate: settings.eurToCveRate,
          }),
        });

        if (res.status === 429) {
          const body = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          setLiveStatusText(
            body?.error ||
              "Limite gratuito atingido por agora — aguarda alguns segundos.",
          );
          return;
        }

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const data = (await res.json()) as ShelfSweepResponse;
        setSweepResponse(data);
        setIsLiveMock(false);
        setLiveStatusText(data.summaryPt || "Varrimento ao vivo atualizado");
      } catch {
        const mock = getMockLiveScanResponse();
        setSweepResponse(mock);
        setIsLiveMock(true);
        setLiveStatusText("A usar dados de exemplo (API indisponível)");
      }
    } finally {
      liveRequestInFlightRef.current = false;
      setIsLiveAnalyzing(false);
    }
  }, [settings.eurToCveRate]);

  // Throttled live scan loop; auto-pauses when tab is hidden or any sheet is open
  useEffect(() => {
    if (!sweepActive || !isTabVisible || overlayOpen) {
      return;
    }

    const intervalMs = Math.max(2500, settings.sweepIntervalMs || 2800);
    void runLiveScan();
    const timerId = window.setInterval(() => {
      void runLiveScan();
    }, intervalMs);

    return () => {
      window.clearInterval(timerId);
    };
  }, [isTabVisible, overlayOpen, runLiveScan, settings.sweepIntervalMs, sweepActive]);

  const handleToggleSweep = () => {
    setActivePanel("none");
    setSweepActive((prev) => {
      const next = !prev;
      const secs = (Math.max(2500, settings.sweepIntervalMs) / 1000)
        .toFixed(1)
        .replace(".", ",");
      setLiveStatusText(
        next ? `Varrimento ao vivo ativo (${secs}s)` : "Varrimento em pausa",
      );
      return next;
    });
  };

  const capturePhotoForInspect = useCallback(() => {
    const video = videoRef.current;
    const frame = video
      ? captureVideoFrame(
          video,
          DEEP_INSPECT_MAX_EDGE,
          DEEP_INSPECT_JPEG_QUALITY,
          MAX_UPLOAD_IMAGE_BYTES,
        )
      : null;
    if (frame) {
      setPhotos((prev) => [...prev, frame].slice(0, MAX_PHOTOS));
      setSavedToHistory(false);
    }
    setActivePanel("none");
    setInspectOpen(true);
  }, []);

  const handleCaptureAnother = useCallback(() => {
    const video = videoRef.current;
    const frame = video
      ? captureVideoFrame(
          video,
          DEEP_INSPECT_MAX_EDGE,
          DEEP_INSPECT_JPEG_QUALITY,
          MAX_UPLOAD_IMAGE_BYTES,
        )
      : null;
    if (frame) {
      setPhotos((prev) => [...prev, frame].slice(0, MAX_PHOTOS));
      setSavedToHistory(false);
      setInspectError(null);
    } else {
      galleryInputRef.current?.click();
    }
  }, []);

  const handleOpenGallery = useCallback(() => {
    galleryInputRef.current?.click();
  }, []);

  const handleGalleryChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList).slice(0, MAX_PHOTOS);
    try {
      const compressed = await Promise.all(
        files.map((file) =>
          compressImageFile(
            file,
            DEEP_INSPECT_MAX_EDGE,
            DEEP_INSPECT_JPEG_QUALITY,
            MAX_UPLOAD_IMAGE_BYTES,
          ),
        ),
      );
      setPhotos((prev) => [...prev, ...compressed].slice(0, MAX_PHOTOS));
      setSavedToHistory(false);
      setInspectError(null);
      setActivePanel("none");
      setInspectOpen(true);
    } catch {
      setInspectError("Não foi possível processar uma das imagens da galeria.");
      setActivePanel("none");
      setInspectOpen(true);
    } finally {
      e.target.value = "";
    }
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
    setSavedToHistory(false);
  };

  const handleSelectDetection = (detection: ShelfDetection) => {
    setCategory(detection.category);
    const video = videoRef.current;
    const frame = video
      ? captureVideoFrame(
          video,
          DEEP_INSPECT_MAX_EDGE,
          DEEP_INSPECT_JPEG_QUALITY,
          MAX_UPLOAD_IMAGE_BYTES,
        )
      : null;
    if (frame) {
      setPhotos([frame]);
    }
    setSavedToHistory(false);
    setActivePanel("none");
    setInspectOpen(true);
  };

  const handleAnalyzeDeep = useCallback(async () => {
    setIsDeepAnalyzing(true);
    setInspectError(null);
    setSavedToHistory(false);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, DEEP_INSPECT_TIMEOUT_MS);

    try {
      if (photos.length === 0) {
        const mock = buildMockDeepInspect(category, cost);
        setInspectResult(mock);
        setIsDeepMock(true);
        setInspectError(
          "Sem fotos selecionadas — a mostrar exemplo de demonstração. Tira uma foto ou escolhe da Galeria.",
        );
        return;
      }

      const skipVision =
        getVisionUsage().isLimitReached || !settings.visionEnabled;

      const res = await fetch("/api/deep-inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          images: photos.map((p) => ({
            imageBase64: p.base64,
            mimeType: p.mimeType,
          })),
          category,
          cost,
          eurToCveRate: settings.eurToCveRate,
          skipVision,
        }),
      });

      if (!res.ok) {
        const rawText = await res.text().catch(() => "");
        let parsedBody: {
          error?: string;
          code?: string;
          detail?: string;
        } | null = null;
        if (rawText) {
          try {
            parsedBody = JSON.parse(rawText) as {
              error?: string;
              code?: string;
              detail?: string;
            };
          } catch {
            parsedBody = null;
          }
        }

        if (res.status === 429) {
          setInspectError(
            parsedBody?.error ||
              "Limite gratuito atingido (HTTP 429) — aguarda alguns segundos e tenta novamente.",
          );
          return;
        }

        const codePart = parsedBody?.code ? ` / ${parsedBody.code}` : "";
        const plainSnippet =
          !parsedBody && rawText
            ? rawText
                .replace(/<[^>]+>/g, " ")
                .replace(/\s+/g, " ")
                .trim()
                .slice(0, 140)
            : "";
        const msgPart =
          parsedBody?.error ||
          parsedBody?.detail ||
          plainSnippet ||
          res.statusText ||
          "Falha na análise";
        throw new Error(`HTTP ${res.status}${codePart}: ${msgPart}`);
      }

      const rawOkText = await res.text();
      let data: (DeepInspectResult & { visionUsed?: boolean }) | {
        inspection: DeepInspectResult;
        visionUsed?: boolean;
      };
      try {
        data = JSON.parse(rawOkText) as
          | (DeepInspectResult & { visionUsed?: boolean })
          | { inspection: DeepInspectResult; visionUsed?: boolean };
      } catch {
        throw new Error("Resposta inválida do servidor (formato não-JSON).");
      }

      if (data.visionUsed === true) {
        incrementVisionUsage();
      }

      const parsed = "inspection" in data ? data.inspection : data;
      setInspectResult(parsed);
      setIsDeepMock(false);
    } catch (err) {
      const mock = buildMockDeepInspect(category, cost);
      setInspectResult(mock);
      setIsDeepMock(true);

      const isTimeout =
        (err instanceof DOMException && err.name === "AbortError") ||
        (err instanceof Error && err.name === "AbortError");
      const reason = isTimeout
        ? "Tempo limite excedido (15s)"
        : err instanceof Error && err.message
          ? err.message
          : "Erro de rede ou timeout";
      setInspectError(
        `Falha na análise (${reason}) — a mostrar estimativa de exemplo.`,
      );
    } finally {
      window.clearTimeout(timeoutId);
      setIsDeepAnalyzing(false);
    }
  }, [category, cost, photos, settings.eurToCveRate, settings.visionEnabled]);

  const handleSaveToHistory = useCallback(
    async (profit: ProfitCalculation) => {
      if (!inspectResult) return;

      const rawThumb = photos[0]
        ? await createThumbnailDataUrl(photos[0].dataUrl, 160, 0.6)
        : videoRef.current
          ? await createThumbnailDataUrl(videoRef.current, 160, 0.6)
          : "";
      const thumbnailDataUrl = await compressThumbnailDataUrl(rawThumb);

      const item: StoredFlipItem = {
        id:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `flip-${Date.now()}`,
        createdAt: new Date().toISOString(),
        thumbnailDataUrl,
        category,
        cost: {
          ...cost,
          usdToCveRate: settings.usdToCveRate,
          platformFeePercent: settings.platformFeePercent,
        },
        profit,
        inspection: inspectResult,
        status: "guardado",
      };

      const nextList = saveFlip(item);
      setFlips(nextList);
      setSavedToHistory(true);
    },
    [
      category,
      cost,
      inspectResult,
      photos,
      settings.platformFeePercent,
      settings.usdToCveRate,
    ],
  );

  const handleMarkBought = useCallback((id: string) => {
    setFlips(updateFlipStatus(id, "comprado"));
  }, []);

  const handleMarkSold = useCallback((id: string, soldPriceCve: number) => {
    setFlips(updateFlipStatus(id, "vendido", soldPriceCve));
  }, []);

  const handleDeleteFlip = useCallback((id: string) => {
    setFlips(deleteFlip(id));
  }, []);

  const handleClearFlips = useCallback(() => {
    setFlips(clearFlips());
  }, []);

  // Compute live HUD metrics from Deep Inspect result or best Live Scan detection
  const hudMetrics = useMemo(() => {
    if (inspectResult) {
      const mid = getMidPriceCve(inspectResult.usedPriceCve);
      const profit = calculateQuickProfit(
        mid,
        cost,
        settings.buyMultiplier,
        settings.maybeMultiplier,
      );
      return {
        originalityScore: inspectResult.originalityScore,
        conditionScore: inspectResult.conditionScore,
        expectedResaleCve: mid,
        verdict: cost.buyPrice > 0 ? profit.verdict : inspectResult.verdict,
      };
    }

    const bestDetection =
      sweepResponse?.detections.find(
        (d) => d.isBestFind || d.id === sweepResponse.bestFindId,
      ) ?? sweepResponse?.detections[0];

    if (bestDetection) {
      const midResale = getMidPriceCve(bestDetection.estimatedResaleCve);
      const profit = calculateQuickProfit(
        midResale,
        cost,
        settings.buyMultiplier,
        settings.maybeMultiplier,
      );
      return {
        originalityScore: null,
        conditionScore: null,
        expectedResaleCve: midResale,
        verdict: cost.buyPrice > 0 ? profit.verdict : "COMPRAR",
      };
    }

    return {
      originalityScore: null,
      conditionScore: null,
      expectedResaleCve: null,
      verdict: null,
    };
  }, [
    cost,
    inspectResult,
    settings.buyMultiplier,
    settings.maybeMultiplier,
    sweepResponse,
  ]);

  const effectiveStatusText =
    sweepActive && !isTabVisible
      ? "Em pausa (separador oculto)"
      : sweepActive && inspectOpen
        ? "Em pausa (Inspeção aberta)"
        : sweepActive && activePanel !== "none"
          ? "Em pausa (painel aberto)"
          : liveStatusText;

  const panelTitle =
    activePanel === "calc"
      ? "Calculadora Rápida"
      : activePanel === "history"
        ? "Histórico"
        : activePanel === "settings"
          ? "Definições"
          : "";

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden overscroll-none bg-zinc-950 select-none">
      {/* Hidden multi-photo Android gallery input */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleGalleryChange}
        className="hidden"
        aria-label="Selecionar 1 a 3 fotos da galeria"
      />

      {/* Full-screen rear camera viewfinder */}
      <CameraView videoRef={videoRef} onReadyChange={setCameraReady} />

      {/* Normalized bounding boxes + "VER ESTE" overlay */}
      <SweepOverlay
        detections={sweepResponse?.detections ?? []}
        bestFindId={sweepResponse?.bestFindId ?? null}
        active={sweepActive && !overlayOpen}
        onSelectDetection={handleSelectDetection}
      />

      {/* Astra-style dark glassmorphic top HUD */}
      <LiveHud
        cost={cost}
        onChangeCost={setCost}
        originalityScore={hudMetrics.originalityScore}
        conditionScore={hudMetrics.conditionScore}
        expectedResaleCve={hudMetrics.expectedResaleCve}
        verdict={hudMetrics.verdict}
        sweepActive={sweepActive && isTabVisible && !overlayOpen}
        isAnalyzing={isLiveAnalyzing}
        isMockMode={isLiveMock || isDeepMock}
        statusText={effectiveStatusText}
      />

      {/* One-handed bottom control bar */}
      <nav
        aria-label="Controlos principais da aplicação"
        className="pointer-events-auto fixed inset-x-0 bottom-0 z-20 px-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto max-w-lg rounded-3xl border border-white/15 bg-zinc-950/80 px-2 py-2 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between gap-2">
            {/* Toggle: Varrimento ao Vivo */}
            <button
              type="button"
              onClick={handleToggleSweep}
              className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl border px-1.5 text-center transition active:scale-95 ${
                sweepActive
                  ? "border-amber-400/60 bg-amber-400 text-zinc-950 shadow-lg shadow-amber-400/25"
                  : "border-white/15 bg-white/5 text-white"
              }`}
              aria-pressed={sweepActive}
            >
              <span className="flex items-center gap-1 text-[11px] font-bold leading-tight">
                <span
                  className={`h-2 w-2 rounded-full ${
                    sweepActive
                      ? "animate-pulse bg-zinc-950"
                      : cameraReady
                        ? "bg-emerald-400"
                        : "bg-zinc-400"
                  }`}
                />
                Varrimento
              </span>
              <span
                className={`text-[9px] font-medium leading-tight ${
                  sweepActive ? "text-zinc-900" : "text-zinc-400"
                }`}
              >
                {sweepActive ? "Ao Vivo (Ativo)" : "ao Vivo"}
              </span>
            </button>

            {/* Primary Capture / Shutter button */}
            <button
              type="button"
              onClick={capturePhotoForInspect}
              className="flex h-15 w-15 shrink-0 items-center justify-center rounded-full border-4 border-white/80 bg-white/15 shadow-lg transition active:scale-90"
              aria-label="Capturar foto para Inspeção Detalhada"
            >
              <span className="h-10 w-10 rounded-full bg-white" />
            </button>

            {/* Galeria button (1–3 photos) */}
            <button
              type="button"
              onClick={handleOpenGallery}
              className="flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl border border-white/15 bg-white/5 px-1.5 text-center text-white transition active:scale-95 active:bg-white/15"
            >
              <svg
                className="h-4 w-4 text-zinc-200"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                <circle cx="9" cy="9" r="2" />
                <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
              </svg>
              <span className="text-[11px] font-bold leading-tight">Galeria</span>
              <span className="text-[9px] text-zinc-400 leading-tight">
                {photos.length > 0 ? `${photos.length}/3 fotos` : "1–3 fotos"}
              </span>
            </button>
          </div>

          {/* Track 3 quick tabs (polegar): Calculadora, Histórico, Definições */}
          <div className="mt-2 grid grid-cols-3 gap-1.5 border-t border-white/10 pt-2">
            <button
              type="button"
              onClick={() =>
                setActivePanel((prev) => (prev === "calc" ? "none" : "calc"))
              }
              className={`flex min-h-11 items-center justify-center rounded-xl text-[11px] font-semibold transition active:scale-95 ${
                activePanel === "calc"
                  ? "bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/40"
                  : "bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              Calculadora
            </button>
            <button
              type="button"
              onClick={() =>
                setActivePanel((prev) =>
                  prev === "history" ? "none" : "history",
                )
              }
              className={`flex min-h-11 items-center justify-center gap-1 rounded-xl text-[11px] font-semibold transition active:scale-95 ${
                activePanel === "history"
                  ? "bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/40"
                  : "bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              Histórico
              {flips.length > 0 && (
                <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-white">
                  {flips.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                setActivePanel((prev) =>
                  prev === "settings" ? "none" : "settings",
                )
              }
              className={`flex min-h-11 items-center justify-center rounded-xl text-[11px] font-semibold transition active:scale-95 ${
                activePanel === "settings"
                  ? "bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/40"
                  : "bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              Definições
            </button>
          </div>
        </div>
      </nav>

      {/* Track 3 Bottom Sheet: Calculadora / Histórico / Definições */}
      {activePanel !== "none" && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={panelTitle}
        >
          <button
            type="button"
            onClick={() => setActivePanel("none")}
            className="absolute inset-0 cursor-default"
            aria-label={`Fechar ${panelTitle}`}
          />
          <section className="relative z-10 flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border-t border-white/15 bg-zinc-950/95 shadow-2xl backdrop-blur-xl">
            <div className="shrink-0 border-b border-white/10 px-4 pt-2.5 pb-3">
              <div className="mx-auto mb-2.5 h-1.5 w-11 rounded-full bg-white/25" />
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-bold text-white">{panelTitle}</h2>
                <button
                  type="button"
                  onClick={() => setActivePanel("none")}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-200 transition active:scale-95"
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

            <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {activePanel === "calc" && (
                <CostCalculator
                  cost={cost}
                  onChange={setCost}
                  settings={settings}
                  onSettingsChange={handleSettingsChange}
                  expectedResaleCve={hudMetrics.expectedResaleCve ?? 0}
                />
              )}
              {activePanel === "history" && (
                <HistoryDrawer
                  items={flips}
                  onMarkBought={handleMarkBought}
                  onMarkSold={handleMarkSold}
                  onDelete={handleDeleteFlip}
                  onClearAll={handleClearFlips}
                />
              )}
              {activePanel === "settings" && (
                <SettingsSheet
                  settings={settings}
                  onChange={handleSettingsChange}
                  onReset={handleResetSettings}
                />
              )}
            </div>
          </section>
        </div>
      )}

      {/* Inspeção Detalhada bottom sheet */}
      <DeepInspectSheet
        open={inspectOpen}
        onClose={() => setInspectOpen(false)}
        category={category}
        onSelectCategory={(id) => {
          setCategory(id);
          setSavedToHistory(false);
        }}
        photos={photos}
        onRemovePhoto={handleRemovePhoto}
        onCaptureAnother={handleCaptureAnother}
        onOpenGallery={handleOpenGallery}
        cost={cost}
        buyMultiplier={settings.buyMultiplier}
        maybeMultiplier={settings.maybeMultiplier}
        onAnalyze={() => void handleAnalyzeDeep()}
        isAnalyzing={isDeepAnalyzing}
        result={inspectResult}
        isMockResult={isDeepMock}
        errorText={inspectError}
        onSaveToHistory={(profit) => void handleSaveToHistory(profit)}
        savedToHistory={savedToHistory}
      />
    </main>
  );
}
