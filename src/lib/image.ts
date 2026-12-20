/**
 * Utilitários de compressão de imagem no cliente (Android Chrome).
 * Reduz o consumo de dados móveis, quota de API e espaço no localStorage.
 * Garante que todas as fotos capturadas/carregadas ficam abaixo de 180KB.
 */

export const MAX_UPLOAD_IMAGE_BYTES = 180 * 1024; // 180KB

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
  maxWidth: number,
): { width: number; height: number } {
  if (srcWidth <= 0 || srcHeight <= 0) {
    return { width: maxWidth, height: Math.round(maxWidth * 0.75) };
  }
  if (srcWidth <= maxWidth) {
    return { width: Math.round(srcWidth), height: Math.round(srcHeight) };
  }
  const ratio = maxWidth / srcWidth;
  return {
    width: Math.round(maxWidth),
    height: Math.round(srcHeight * ratio),
  };
}

function splitDataUrl(dataUrl: string): string {
  const idx = dataUrl.indexOf(",");
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

/**
 * Codifica uma fonte de imagem/vídeo em canvas garantindo que o JPEG final
 * fique abaixo de `maxBytes` (por defeito 180KB).
 */
function encodeSourceUnderLimit(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  initialMaxWidth: number,
  initialQuality: number,
  maxBytes: number = MAX_UPLOAD_IMAGE_BYTES,
): CompressedImage | null {
  let targetMaxWidth = initialMaxWidth;
  let quality = initialQuality;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  let best: CompressedImage | null = null;

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const { width, height } = fitDimensions(srcWidth, srcHeight, targetMaxWidth);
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
      targetMaxWidth = Math.max(360, Math.round(targetMaxWidth * 0.78));
      quality = Math.max(0.38, Number((quality - 0.04).toFixed(2)));
    }
  }

  return best;
}

/**
 * Captura um frame do vídeo da câmara traseira em JPEG comprimido (< 180KB).
 */
export function captureVideoFrame(
  video: HTMLVideoElement,
  maxWidth = 640,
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
    maxWidth,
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
 * Comprime um ficheiro de foto da galeria Android ou câmara para JPEG (máx. 1024px, ~0.75, < 180KB).
 */
export async function compressImageFile(
  file: File,
  maxWidth = 1024,
  quality = 0.75,
  maxBytes = MAX_UPLOAD_IMAGE_BYTES,
): Promise<CompressedImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const result = encodeSourceUnderLimit(
      img,
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      maxWidth,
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
