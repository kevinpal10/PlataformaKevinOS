"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createDirectUpload, getSignedPlaybackUrl } from "@/server/video";
import { getCurrentUser } from "@/server/queries/auth";
import type { ActionResult } from "@/server/actions/auth";

export interface PlaybackResult extends ActionResult {
  url?: string;
  expiresAt?: number;
}

// SPEC #5 "Reproducción segura": genera la URL firmada solo tras verificar
// en servidor que la lección es preview o el usuario tiene matrícula activa
// (o es el instructor propietario).
export async function getLessonPlaybackUrl(lessonId: string): Promise<PlaybackResult> {
  const supabase = await createClient();
  const { data: lesson } = await supabase
    .from("lessons")
    .select("id, mux_playback_id, is_preview, status, section_id")
    .eq("id", lessonId)
    .single();
  if (!lesson || lesson.status !== "ready") return { error: "Contenido no disponible." };

  if (!lesson.is_preview) {
    const { data: section } = await supabase
      .from("sections")
      .select("course_id, courses(instructor_id)")
      .eq("id", lesson.section_id)
      .single();
    if (!section) return { error: "Contenido no disponible." };

    const user = await getCurrentUser();
    if (!user) return { error: "Debes iniciar sesión." };

    const courseInstructorId = (
      section.courses as unknown as { instructor_id: string } | null
    )?.instructor_id;
    const isOwner = user.profile.role === "admin" || courseInstructorId === user.id;
    const { data: enrollment } = await supabase
      .from("enrollments")
      .select("id")
      .eq("course_id", section.course_id)
      .eq("student_id", user.id)
      .eq("status", "active")
      .maybeSingle();

    if (!enrollment && !isOwner) {
      return { error: "Necesitas estar inscrito para ver esta lección." };
    }
  }

  const playback = await getSignedPlaybackUrl(lesson.mux_playback_id);
  return { url: playback.url, expiresAt: playback.expiresAt };
}

export interface RequestUploadResult extends ActionResult {
  uploadUrl?: string;
  uploadId?: string;
  simulated?: boolean;
}

// SPEC #3 Módulo 3 / #4 Flujo 2: sube vídeo vía URL firmada de subida; la UI
// muestra el porcentaje y permite reanudar. Devuelve la URL a la que el
// cliente sube el archivo directamente (Mux Direct Upload).
export async function requestVideoUpload(
  courseId: string,
  lessonId: string
): Promise<RequestUploadResult> {
  const upload = await createDirectUpload();

  const supabase = await createClient();
  const { error } = await supabase
    .from("lessons")
    .update({ mux_asset_id: upload.uploadId, status: "processing" })
    .eq("id", lessonId);
  if (error) return { error: error.message };

  revalidatePath(`/instructor/courses/${courseId}/edit`);
  return { uploadUrl: upload.uploadUrl, uploadId: upload.uploadId, simulated: upload.simulated };
}

// Mux no está configurado: en vez de esperar el webhook real de
// `video.asset.ready`, esta acción cierra el ciclo simulando que el vídeo ya
// procesó, para poder probar el reproductor sin cuenta de Mux.
export async function completeSimulatedUpload(
  courseId: string,
  lessonId: string,
  durationSeconds: number
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("lessons")
    .update({ status: "ready", duration_seconds: Math.round(durationSeconds) })
    .eq("id", lessonId);
  if (error) return { error: error.message };

  revalidatePath(`/instructor/courses/${courseId}/edit`);
  return {};
}

export async function markUploadFailed(courseId: string, lessonId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("lessons")
    .update({ status: "upload_failed" })
    .eq("id", lessonId);
  if (error) return { error: error.message };
  revalidatePath(`/instructor/courses/${courseId}/edit`);
  return {};
}
