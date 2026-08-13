import "server-only";
import { isMuxConfigured } from "@/config/env";

// Adaptador de vídeo (Mux). Sin MUX_TOKEN_ID/SECRET configurados, las subidas
// se simulan: la lección pasa directamente a `ready` con un vídeo de muestra
// público, para poder probar el reproductor y el cálculo de progreso en
// local (SPEC #3 Módulo 3 y #5 "Servicio de Ingesta de Vídeo").
const SAMPLE_PLAYBACK_URL =
  "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";

export interface DirectUploadResult {
  uploadUrl: string;
  uploadId: string;
  simulated: boolean;
}

export async function createDirectUpload(): Promise<DirectUploadResult> {
  if (!isMuxConfigured) {
    return {
      uploadUrl: "/api/video/simulated-upload",
      uploadId: `sim_${crypto.randomUUID()}`,
      simulated: true,
    };
  }

  const { default: Mux } = await import("@mux/mux-node");
  const mux = new Mux({
    tokenId: process.env.MUX_TOKEN_ID!,
    tokenSecret: process.env.MUX_TOKEN_SECRET!,
  });

  const upload = await mux.video.uploads.create({
    cors_origin: "*",
    new_asset_settings: { playback_policy: ["signed"] },
  });
  if (!upload.url) throw new Error("Mux no devolvió una URL de subida.");

  return { uploadUrl: upload.url, uploadId: upload.id, simulated: false };
}

export interface PlaybackInfo {
  url: string;
  expiresAt: number;
  simulated: boolean;
}

// Genera la URL de reproducción firmada. Solo se llama tras verificar en
// servidor que el usuario tiene una matrícula activa o la lección es preview
// (SPEC #5 "Reproducción segura", caducidad máxima 60 min por SPEC #3).
export async function getSignedPlaybackUrl(playbackId: string | null): Promise<PlaybackInfo> {
  const expiresAt = Date.now() + 60 * 60 * 1000;

  if (!isMuxConfigured || !playbackId) {
    return { url: SAMPLE_PLAYBACK_URL, expiresAt, simulated: true };
  }

  const jwt = await import("jsonwebtoken");
  const token = jwt.sign(
    {
      sub: playbackId,
      aud: "v",
      exp: Math.floor(expiresAt / 1000),
      kid: process.env.MUX_SIGNING_KEY_ID,
    },
    (process.env.MUX_SIGNING_KEY_PRIVATE ?? "").replace(/\\n/g, "\n"),
    { algorithm: "RS256" }
  );

  return {
    url: `https://stream.mux.com/${playbackId}.m3u8?token=${token}`,
    expiresAt,
    simulated: false,
  };
}
