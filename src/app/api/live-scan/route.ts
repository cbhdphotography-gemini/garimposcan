import { NextResponse } from "next/server";
import {
  analyzeLiveScan,
  isRateLimitError,
  RATE_LIMIT_MESSAGE_PT,
} from "@/lib/gemini";
import { DEFAULT_EUR_TO_CVE } from "@/types/scan";

interface LiveScanBody {
  imageBase64?: unknown;
  image?: unknown;
  mimeType?: unknown;
  eurToCveRate?: unknown;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as LiveScanBody;
    const rawImage =
      typeof body.imageBase64 === "string"
        ? body.imageBase64
        : typeof body.image === "string"
          ? body.image
          : "";

    if (!rawImage.trim()) {
      return NextResponse.json(
        { error: "Imagem em base64 em falta para o varrimento ao vivo." },
        { status: 400 },
      );
    }

    const mimeType =
      typeof body.mimeType === "string" && body.mimeType.trim()
        ? body.mimeType.trim()
        : "image/jpeg";

    const eurToCveRate =
      typeof body.eurToCveRate === "number" && body.eurToCveRate > 0
        ? body.eurToCveRate
        : DEFAULT_EUR_TO_CVE;

    const result = await analyzeLiveScan(
      { base64: rawImage, mimeType },
      eurToCveRate,
    );

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (isRateLimitError(err)) {
      return NextResponse.json(
        { error: RATE_LIMIT_MESSAGE_PT },
        { status: 429 },
      );
    }

    const message =
      err instanceof Error && err.message
        ? err.message
        : "Erro ao analisar o frame no Varrimento ao Vivo.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
