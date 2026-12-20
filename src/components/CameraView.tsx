"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

interface CameraViewProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  onReadyChange?: (ready: boolean) => void;
}

type CameraStatus = "initializing" | "ready" | "denied" | "insecure" | "unavailable";

export function CameraView({ videoRef, onReadyChange }: CameraViewProps) {
  const [status, setStatus] = useState<CameraStatus>("initializing");
  const [errorMessage, setErrorMessage] = useState<string>("");

  const startCamera = useCallback(async () => {
    setStatus("initializing");
    setErrorMessage("");
    onReadyChange?.(false);

    // Verifica contexto seguro (HTTPS ou localhost) — Android Chrome bloqueia câmara em HTTP
    if (typeof window !== "undefined" && window.isSecureContext === false) {
      setStatus("insecure");
      setErrorMessage(
        "A câmara está bloqueada porque esta página foi aberta por HTTP em vez de HTTPS. Abre o endereço seguro (https://...) no Android Chrome ou usa o botão Galeria para enviar fotos.",
      );
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setStatus("unavailable");
      setErrorMessage(
        "Câmara indisponível neste navegador. Certifica-te de que estás a usar HTTPS no Android Chrome ou carrega fotos através da Galeria.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      if (video.srcObject instanceof MediaStream) {
        video.srcObject.getTracks().forEach((t) => t.stop());
      }

      video.srcObject = stream;
      await video.play().catch(() => {
        // Android Chrome pode precisar de interação; playsInline + muted minimizam bloqueios.
      });
      setStatus("ready");
      onReadyChange?.(true);
    } catch (err) {
      const error = err as DOMException | Error;
      const name = "name" in error ? error.name : "";

      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setStatus("denied");
        setErrorMessage(
          "Permissão de câmara negada. No Android Chrome, toca no ícone do cadeado/definições junto ao endereço, ativa a opção Câmara e carrega em Tentar novamente. Também podes usar a Galeria.",
        );
      } else if (name === "SecurityError") {
        setStatus("insecure");
        setErrorMessage(
          "Por segurança, a câmara só funciona em ligações HTTPS (ou localhost). Abre o GarimpoScan via HTTPS no Android Chrome ou usa a Galeria.",
        );
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setStatus("unavailable");
        setErrorMessage(
          "Nenhuma câmara traseira foi detetada neste dispositivo. Podes testar o Varrimento em modo exemplo ou carregar fotos da Galeria.",
        );
      } else if (name === "NotReadableError" || name === "TrackStartError") {
        setStatus("unavailable");
        setErrorMessage(
          "A câmara está a ser utilizada por outra aplicação. Fecha as outras apps que usam a câmara e carrega em Tentar novamente.",
        );
      } else {
        setStatus("unavailable");
        setErrorMessage(
          "Não foi possível aceder à câmara traseira. Verifica as permissões do Chrome, confirma que estás em HTTPS ou usa a Galeria.",
        );
      }
      onReadyChange?.(false);
    }
  }, [onReadyChange, videoRef]);

  useEffect(() => {
    void startCamera();
    const videoEl = videoRef.current;

    return () => {
      if (videoEl && videoEl.srcObject instanceof MediaStream) {
        videoEl.srcObject.getTracks().forEach((t) => t.stop());
        videoEl.srcObject = null;
      }
    };
  }, [startCamera, videoRef]);

  const titleText =
    status === "denied"
      ? "Acesso à câmara bloqueado"
      : status === "insecure"
        ? "Ligação insegura (HTTP)"
        : "Câmara indisponível";

  return (
    <div className="relative h-full w-full overflow-hidden bg-zinc-950">
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className={`h-full w-full object-cover transition-opacity duration-300 ${
          status === "ready" ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Fallback elegante quando a câmara não está ativa */}
      {status !== "ready" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[radial-gradient(circle_at_center,rgba(39,39,42,0.55)_0%,rgba(9,9,11,1)_75%)] px-8 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-white/5 backdrop-blur-md">
            <svg
              className="h-8 w-8 text-zinc-300"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
              <circle cx="12" cy="13" r="3" />
              {status !== "initializing" ? <path d="m2 2 20 20" /> : null}
            </svg>
          </div>

          {status === "initializing" ? (
            <>
              <p className="text-sm font-medium text-zinc-100">
                A iniciar câmara traseira...
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Aceita a permissão no Chrome para começar a garimpar.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-zinc-100">{titleText}</p>
              <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-zinc-400">
                {errorMessage}
              </p>
              <button
                type="button"
                onClick={() => void startCamera()}
                className="mt-5 min-h-11 rounded-full border border-white/20 bg-white/10 px-5 text-sm font-medium text-white backdrop-blur-md transition active:scale-95 active:bg-white/20"
              >
                Tentar novamente
              </button>
            </>
          )}
        </div>
      )}

      {/* Subtle viewfinder corner guides */}
      {status === "ready" && (
        <div
          className="pointer-events-none absolute inset-x-8 top-28 bottom-36 opacity-35"
          aria-hidden="true"
        >
          <span className="absolute top-0 left-0 h-6 w-6 rounded-tl-xl border-t-2 border-l-2 border-white" />
          <span className="absolute top-0 right-0 h-6 w-6 rounded-tr-xl border-t-2 border-r-2 border-white" />
          <span className="absolute bottom-0 left-0 h-6 w-6 rounded-bl-xl border-b-2 border-l-2 border-white" />
          <span className="absolute right-0 bottom-0 h-6 w-6 rounded-br-xl border-r-2 border-b-2 border-white" />
        </div>
      )}
    </div>
  );
}
