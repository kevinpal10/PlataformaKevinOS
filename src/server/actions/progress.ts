"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/server/actions/auth";

const COMPLETION_THRESHOLD = 0.9;

// SPEC #3 Módulo 6 / #4 Flujo 4: guarda el segundo de reproducción cada
// pocos segundos y marca completada la lección al superar el 90% de su
// duración. `lesson_progress` solo es escribible por el alumno dueño de la
// matrícula (RLS), así que basta con el cliente autenticado normal.
export async function saveProgress(
  enrollmentId: string,
  lessonId: string,
  secondsWatched: number,
  lastPositionSeconds: number,
  durationSeconds: number
): Promise<ActionResult> {
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("lesson_progress")
    .select("completed, seconds_watched")
    .eq("enrollment_id", enrollmentId)
    .eq("lesson_id", lessonId)
    .maybeSingle();

  // Conserva siempre el mayor valor visto (SPEC #4 Flujo 4 "Sin conexión":
  // al reconectar se sincroniza conservando el valor mayor).
  const mergedSeconds = Math.max(existing?.seconds_watched ?? 0, secondsWatched);
  const autoCompleted =
    durationSeconds > 0 && mergedSeconds / durationSeconds >= COMPLETION_THRESHOLD;

  const { error } = await supabase.from("lesson_progress").upsert(
    {
      enrollment_id: enrollmentId,
      lesson_id: lessonId,
      seconds_watched: mergedSeconds,
      last_position_seconds: lastPositionSeconds,
      completed: existing?.completed || autoCompleted,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "enrollment_id,lesson_id" }
  );
  if (error) return { error: error.message };
  return {};
}

export async function setLessonCompleted(
  courseId: string,
  enrollmentId: string,
  lessonId: string,
  completed: boolean
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("lesson_progress").upsert(
    {
      enrollment_id: enrollmentId,
      lesson_id: lessonId,
      completed,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "enrollment_id,lesson_id" }
  );
  if (error) return { error: error.message };
  revalidatePath(`/learn/${courseId}`);
  return {};
}

export async function addLessonNote(
  enrollmentId: string,
  lessonId: string,
  timestampSeconds: number,
  body: string
): Promise<ActionResult> {
  if (!body.trim()) return { error: "La nota no puede estar vacía." };
  const supabase = await createClient();
  const { error } = await supabase.from("lesson_notes").insert({
    enrollment_id: enrollmentId,
    lesson_id: lessonId,
    timestamp_seconds: Math.round(timestampSeconds),
    body: body.trim(),
  });
  if (error) return { error: error.message };
  return {};
}
