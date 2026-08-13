"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/server/queries/auth";
import {
  createCourseSchema,
  updateCourseDetailsSchema,
  sectionSchema,
  lessonSchema,
  MIN_DESCRIPTION_LENGTH,
  MIN_SECTIONS_TO_PUBLISH,
  MAX_PREVIEW_LESSONS,
  type CreateCourseInput,
  type UpdateCourseDetailsInput,
} from "@/lib/validation/courses";
import { logAudit } from "@/server/audit";
import type { ActionResult } from "@/server/actions/auth";
import type { Database } from "@/types/database";

export interface CreateCourseResult extends ActionResult {
  courseId?: string;
  slug?: string;
}

export async function createCourse(input: CreateCourseInput): Promise<CreateCourseResult> {
  const parsed = createCourseSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const user = await getCurrentUser();
  if (!user) return { error: "Debes iniciar sesión." };
  if (user.profile.role !== "instructor" && user.profile.role !== "admin") {
    return { error: "Necesitas una cuenta de instructor para crear cursos." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("courses")
    .insert({
      instructor_id: user.id,
      title: parsed.data.title,
      subtitle: parsed.data.subtitle ?? null,
      category_id: parsed.data.categoryId,
      level: parsed.data.level,
      price_cents: parsed.data.priceCents,
    })
    .select("id, slug")
    .single();

  if (error || !data) return { error: error?.message ?? "No se pudo crear el curso." };

  await logAudit(user.id, "course.created", "course", data.id);
  revalidatePath("/instructor/courses");
  return { courseId: data.id, slug: data.slug };
}

export async function updateCourseDetails(
  courseId: string,
  input: UpdateCourseDetailsInput
): Promise<ActionResult> {
  const parsed = updateCourseDetailsSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const supabase = await createClient();
  const payload: Database["public"]["Tables"]["courses"]["Update"] = {};
  if (parsed.data.title !== undefined) payload.title = parsed.data.title;
  if (parsed.data.subtitle !== undefined) payload.subtitle = parsed.data.subtitle;
  if (parsed.data.categoryId !== undefined) payload.category_id = parsed.data.categoryId;
  if (parsed.data.level !== undefined) payload.level = parsed.data.level;
  if (parsed.data.priceCents !== undefined) payload.price_cents = parsed.data.priceCents;
  if (parsed.data.descriptionMd !== undefined) payload.description_md = parsed.data.descriptionMd;

  const { error } = await supabase.from("courses").update(payload).eq("id", courseId);
  if (error) return { error: error.message };

  revalidatePath(`/instructor/courses/${courseId}/edit`);
  return {};
}

const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024;
const ALLOWED_THUMBNAIL_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MIN_THUMBNAIL_WIDTH = 1280;
const MIN_THUMBNAIL_HEIGHT = 720;

export async function uploadCourseThumbnail(
  courseId: string,
  formData: FormData
): Promise<ActionResult> {
  const file = formData.get("file");
  const width = Number(formData.get("width") ?? 0);
  const height = Number(formData.get("height") ?? 0);

  if (!(file instanceof File)) return { error: "Selecciona una imagen." };
  if (!ALLOWED_THUMBNAIL_TYPES.includes(file.type)) {
    return { error: "La portada debe ser JPG, PNG o WebP." };
  }
  if (file.size > MAX_THUMBNAIL_BYTES) {
    return { error: "La portada no puede superar 5 MB." };
  }
  if (width && height && (width < MIN_THUMBNAIL_WIDTH || height < MIN_THUMBNAIL_HEIGHT)) {
    return { error: `La portada debe medir al menos ${MIN_THUMBNAIL_WIDTH}×${MIN_THUMBNAIL_HEIGHT}px.` };
  }

  const supabase = await createClient();
  const extension = file.name.split(".").pop() ?? "jpg";
  const path = `${courseId}/cover.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from("thumbnails")
    .upload(path, file, { upsert: true, contentType: file.type });
  if (uploadError) return { error: uploadError.message };

  const {
    data: { publicUrl },
  } = supabase.storage.from("thumbnails").getPublicUrl(path);

  const { error } = await supabase
    .from("courses")
    .update({
      thumbnail_url: `${publicUrl}?t=${Date.now()}`,
      thumbnail_width: width || null,
      thumbnail_height: height || null,
    })
    .eq("id", courseId);
  if (error) return { error: error.message };

  revalidatePath(`/instructor/courses/${courseId}/edit`);
  return {};
}

export async function archiveCourse(courseId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("courses").update({ status: "archived" }).eq("id", courseId);
  if (error) return { error: error.message };
  revalidatePath("/instructor/courses");
  return {};
}

// SPEC #3 Módulo 2: "puede despublicar un curso; los estudiantes ya
// inscritos conservan el acceso completo" (RLS de lessons no depende del
// status del curso para alumnos con matrícula activa).
export async function unpublishCourse(courseId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("courses").update({ status: "draft" }).eq("id", courseId);
  if (error) return { error: error.message };
  revalidatePath("/instructor/courses");
  return {};
}

export async function deleteCourse(courseId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("enrollments")
    .select("id", { count: "exact", head: true })
    .eq("course_id", courseId);

  if ((count ?? 0) > 0) {
    return { error: "Este curso tiene inscripciones; solo puedes archivarlo." };
  }

  const { error } = await supabase.from("courses").delete().eq("id", courseId);
  if (error) return { error: error.message };
  revalidatePath("/instructor/courses");
  return {};
}

export interface PublishResult extends ActionResult {
  missing?: string[];
}

// SPEC #3 Módulo 2: requisitos de publicación verificables.
export async function publishCourse(courseId: string): Promise<PublishResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Debes iniciar sesión." };
  if (!user.emailVerified) {
    return { error: "Verifica tu email para poder publicar cursos." };
  }

  const supabase = await createClient();
  const { data: course, error: courseError } = await supabase
    .from("courses")
    .select("id, title, description_md, thumbnail_url, price_cents")
    .eq("id", courseId)
    .single();
  if (courseError || !course) return { error: "Curso no encontrado." };

  const { data: sections } = await supabase
    .from("sections")
    .select("id")
    .eq("course_id", courseId);

  const missing: string[] = [];
  if (!course.thumbnail_url) missing.push("Sube una imagen de portada.");
  if ((course.description_md ?? "").length < MIN_DESCRIPTION_LENGTH) {
    missing.push(`La descripción debe tener al menos ${MIN_DESCRIPTION_LENGTH} caracteres.`);
  }
  if ((sections ?? []).length < MIN_SECTIONS_TO_PUBLISH) {
    missing.push("Añade al menos 1 sección.");
  }

  if (missing.length > 0) {
    return { error: "El curso no cumple los requisitos para publicarse.", missing };
  }

  const { error } = await supabase
    .from("courses")
    .update({ status: "published", published_at: new Date().toISOString() })
    .eq("id", courseId);
  if (error) return { error: error.message };

  await logAudit(user.id, "course.published", "course", courseId);
  revalidatePath("/instructor/courses");
  revalidatePath("/courses");
  return {};
}

// --- Secciones ---------------------------------------------------------

export async function createSection(courseId: string, title: string): Promise<ActionResult> {
  const parsed = sectionSchema.safeParse({ title });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("sections")
    .select("position")
    .eq("course_id", courseId)
    .order("position", { ascending: false })
    .limit(1);

  const nextPosition = (existing?.[0]?.position ?? 0) + 1;
  const { error } = await supabase
    .from("sections")
    .insert({ course_id: courseId, title: parsed.data.title, position: nextPosition });
  if (error) return { error: error.message };

  revalidatePath(`/instructor/courses/${courseId}/edit`);
  return {};
}

export async function renameSection(sectionId: string, title: string): Promise<ActionResult> {
  const parsed = sectionSchema.safeParse({ title });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("sections")
    .update({ title: parsed.data.title })
    .eq("id", sectionId);
  if (error) return { error: error.message };
  return {};
}

export async function deleteSection(courseId: string, sectionId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("sections").delete().eq("id", sectionId);
  if (error) return { error: error.message };
  revalidatePath(`/instructor/courses/${courseId}/edit`);
  return {};
}

export async function reorderSections(
  courseId: string,
  orderedIds: string[]
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("reorder_sections", {
    p_course_id: courseId,
    p_ordered_ids: orderedIds,
  });
  if (error) return { error: error.message };
  revalidatePath(`/instructor/courses/${courseId}/edit`);
  return {};
}

// --- Lecciones -----------------------------------------------------------

export interface CreateLessonResult extends ActionResult {
  lessonId?: string;
}

export async function createLesson(
  courseId: string,
  sectionId: string,
  input: { title: string; type: "video" | "text" | "resource" | "quiz" }
): Promise<CreateLessonResult> {
  const parsed = lessonSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("lessons")
    .select("position")
    .eq("section_id", sectionId)
    .order("position", { ascending: false })
    .limit(1);

  const nextPosition = (existing?.[0]?.position ?? 0) + 1;
  const { data, error } = await supabase
    .from("lessons")
    .insert({
      section_id: sectionId,
      title: parsed.data.title,
      type: parsed.data.type,
      position: nextPosition,
      status: parsed.data.type === "video" ? "draft" : "ready",
    })
    .select("id")
    .single();
  if (error || !data) return { error: error?.message ?? "No se pudo crear la lección." };

  revalidatePath(`/instructor/courses/${courseId}/edit`);
  return { lessonId: data.id };
}

export async function updateLessonText(
  courseId: string,
  lessonId: string,
  contentMd: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("lessons")
    .update({ content_md: contentMd, status: "ready" })
    .eq("id", lessonId);
  if (error) return { error: error.message };
  revalidatePath(`/instructor/courses/${courseId}/edit`);
  return {};
}

export async function deleteLesson(courseId: string, lessonId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("lessons").delete().eq("id", lessonId);
  if (error) return { error: error.message };
  revalidatePath(`/instructor/courses/${courseId}/edit`);
  return {};
}

export async function reorderLessons(
  courseId: string,
  sectionId: string,
  orderedIds: string[]
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("reorder_lessons", {
    p_section_id: sectionId,
    p_ordered_ids: orderedIds,
  });
  if (error) return { error: error.message };
  revalidatePath(`/instructor/courses/${courseId}/edit`);
  return {};
}

// SPEC #3 Módulo 3: hasta 3 lecciones por curso como vista previa gratuita.
export async function togglePreviewLesson(
  courseId: string,
  lessonId: string,
  isPreview: boolean
): Promise<ActionResult> {
  const supabase = await createClient();

  if (isPreview) {
    const { data: sections } = await supabase
      .from("sections")
      .select("id")
      .eq("course_id", courseId);
    const sectionIds = (sections ?? []).map((s) => s.id);
    const { count } = sectionIds.length
      ? await supabase
          .from("lessons")
          .select("id", { count: "exact", head: true })
          .in("section_id", sectionIds)
          .eq("is_preview", true)
      : { count: 0 };

    if ((count ?? 0) >= MAX_PREVIEW_LESSONS) {
      return { error: `Solo puedes marcar hasta ${MAX_PREVIEW_LESSONS} lecciones como vista previa.` };
    }
  }

  const { error } = await supabase
    .from("lessons")
    .update({ is_preview: isPreview })
    .eq("id", lessonId);
  if (error) return { error: error.message };
  revalidatePath(`/instructor/courses/${courseId}/edit`);
  return {};
}
