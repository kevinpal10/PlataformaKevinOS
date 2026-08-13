import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// SPEC #5 "Servicio de Ingesta de Vídeo": Edge Function que actualiza
// lessons.status a processing -> ready al recibir el webhook de Mux.
// Se implementa aquí como Route Handler para simplificar el despliegue en
// Vercel; la firma se valida igual que exige el SPEC #5 "Webhooks".
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("mux-signature");

  if (!process.env.MUX_WEBHOOK_SECRET || !signature) {
    return NextResponse.json({ error: "Firma inválida" }, { status: 400 });
  }

  const { default: Mux } = await import("@mux/mux-node");
  const mux = new Mux({
    tokenId: process.env.MUX_TOKEN_ID,
    tokenSecret: process.env.MUX_TOKEN_SECRET,
  });

  let event: { type: string; id: string; data: Record<string, unknown> };
  try {
    event = (await mux.webhooks.unwrap(
      rawBody,
      request.headers,
      process.env.MUX_WEBHOOK_SECRET
    )) as never;
  } catch {
    return NextResponse.json({ error: "Firma inválida" }, { status: 400 });
  }

  const admin = createAdminClient();

  // Idempotencia (SPEC #5): los eventos ya procesados se descartan por event_id.
  const { error: insertError } = await admin
    .from("webhook_events")
    .insert({ id: event.id, provider: "mux" });
  if (insertError) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  if (event.type === "video.asset.ready") {
    const uploadId = event.data.upload_id as string | undefined;
    const assetId = event.data.id as string | undefined;
    const playbackId = (event.data.playback_ids as { id: string }[] | undefined)?.[0]?.id;
    const durationSeconds = event.data.duration as number | undefined;

    if (uploadId) {
      await admin
        .from("lessons")
        .update({
          status: "ready",
          mux_asset_id: assetId,
          mux_playback_id: playbackId,
          duration_seconds: durationSeconds ? Math.round(durationSeconds) : undefined,
        })
        .eq("mux_asset_id", uploadId);
    }
  }

  if (event.type === "video.asset.errored") {
    const uploadId = event.data.upload_id as string | undefined;
    if (uploadId) {
      await admin.from("lessons").update({ status: "upload_failed" }).eq("mux_asset_id", uploadId);
    }
  }

  return NextResponse.json({ received: true });
}
