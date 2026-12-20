/**
 * Utilitários de compressão de imagem no cliente (Android Chrome).
 * Reduz o consumo de dados móveis, quota de API e espaço no localStorage.
 * Garante que todas as fotos Deep Inspect ficam até 800px (lado maior) e abaixo de 120KB.
 */

export const MAX_UPLOAD_IMAGE_BYTES = 120 * 1024; // 120KB
export const DEEP_INSPECT_MAX_EDGE = 800;
export const DEEP_INSPECT_JPEG_QUALITY = 0.7;

export interface CompressedImage {
  /** Dados base64 puros (sem prefixo data:image/...;base64,). */
  base64: string;
  /** Data URL completa para pré-visualização imediata. */
  dataUrl: string;
  mimeType: "image/jpeg";
  width: number;
  height: number;
  /** Tamanho aproximado em bytes do JPEG final. */
  sizeBytes: number;
}

export function estimateBase64Bytes(base64: string): number {
  if (!base64) return 0;
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

function fitDimensions(
  srcWidth: number,
  srcHeight: number,
  maxEdge: number,
): { width: number; height: number } {
  if (srcWidth <= 0 || srcHeight <= 0) {
    return { width: maxEdge, height: Math.round(maxEdge * 0.75) };
  }
  const longestEdge = Math.max(srcWidth, srcHeight);
  if (longestEdge <= maxEdge) {
    return { width: Math.round(srcWidth), height: Math.round(srcHeight) };
  }
  const ratio = maxEdge / longestEdge;
  return {
    width: Math.max(1, Math.round(srcWidth * ratio)),
    height: Math.max(1, Math.round(srcHeight * ratio)),
  };
}

function splitDataUrl(dataUrl: string): string {
  const idx = dataUrl.indexOf(",");
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

/**
 * Codifica uma fonte de imagem/vídeo em canvas garantindo que o JPEG final
 * fique abaixo de `maxBytes` (por defeito 120KB).
 */
function encodeSourceUnderLimit(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  initialMaxEdge: number,
  initialQuality: number,
  maxBytes: number = MAX_UPLOAD_IMAGE_BYTES,
): CompressedImage | null {
  let targetMaxEdge = initialMaxEdge;
  let quality = initialQuality;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  let best: CompressedImage | null = null;

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const { width, height } = fitDimensions(srcWidth, srcHeight, targetMaxEdge);
    canvas.width = width;
    canvas.height = height;
    ctx.drawImage(source, 0, 0, width, height);

    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const base64 = splitDataUrl(dataUrl);
    const sizeBytes = estimateBase64Bytes(base64);

    best = {
      base64,
      dataUrl,
      mimeType: "image/jpeg",
      width,
      height,
      sizeBytes,
    };

    if (sizeBytes <= maxBytes) {
      return best;
    }

    // Primeiro reduz a qualidade JPEG; depois reduz as dimensões se necessário
    if (quality > 0.48) {
      quality = Math.max(0.42, Number((quality - 0.12).toFixed(2)));
    } else {
      targetMaxEdge = Math.max(360, Math.round(targetMaxEdge * 0.78));
      quality = Math.max(0.38, Number((quality - 0.04).toFixed(2)));
    }
  }

  return best;
}

/**
 * Captura um frame do vídeo da câmara traseira em JPEG comprimido (< 120KB por defeito).
 */
export function captureVideoFrame(
  video: HTMLVideoElement,
  maxEdge = 640,
  quality = 0.65,
  maxBytes = MAX_UPLOAD_IMAGE_BYTES,
): CompressedImage | null {
  if (
    !video ||
    video.readyState < 2 ||
    video.videoWidth === 0 ||
    video.videoHeight === 0
  ) {
    return null;
  }

  return encodeSourceUnderLimit(
    video,
    video.videoWidth,
    video.videoHeight,
    maxEdge,
    quality,
    maxBytes,
  );
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Não foi possível carregar a imagem."));
    img.src = src;
  });
}

/**
 * Comprime um ficheiro de foto da galeria Android ou câmara para JPEG
 * (máx. 800px no lado maior, qualidade 0.7, alvo < 120KB).
 */
export async function compressImageFile(
  file: File,
  maxEdge = DEEP_INSPECT_MAX_EDGE,
  quality = DEEP_INSPECT_JPEG_QUALITY,
  maxBytes = MAX_UPLOAD_IMAGE_BYTES,
): Promise<CompressedImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const result = encodeSourceUnderLimit(
      img,
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      maxEdge,
      quality,
      maxBytes,
    );

    if (!result) {
      throw new Error("Contexto de imagem indisponível.");
    }

    return result;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Converte uma imagem comprimida em objeto File (síncrono, preserva o gesto do utilizador
 * para navigator.share no Android Chrome).
 */
export function compressedImageToFile(
  image: CompressedImage,
  filename = "garimposcan-foto.jpg",
): File {
  const binary = atob(image.base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], filename, {
    type: image.mimeType || "image/jpeg",
  });
}

/**
 * Cria uma miniatura JPEG muito leve (~160px, < 24KB) para guardar no localStorage.
 */
export async function createThumbnailDataUrl(
  source: HTMLVideoElement | string,
  maxWidth = 160,
  quality = 0.6,
): Promise<string> {
  const MAX_THUMB_BYTES = 24 * 1024;

  if (typeof source !== "string") {
    const frame = captureVideoFrame(source, maxWidth, quality, MAX_THUMB_BYTES);
    return frame?.dataUrl ?? "";
  }

  try {
    const img = await loadImageElement(source);
    const encoded = encodeSourceUnderLimit(
      img,
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      maxWidth,
      quality,
      MAX_THUMB_BYTES,
    );
    return encoded?.dataUrl ?? "";
  } catch {
    return "";
  }
}
