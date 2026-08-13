import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/server/queries/auth";
import { getEnrollment } from "@/server/queries/enrollments";
import { createClient } from "@/lib/supabase/server";

// SPEC #4 Flujo 4: "se carga la última lección vista o la primera si es su
// primer acceso". Sin matrícula activa (ni ser el instructor), 403 y
// redirección a la ficha del curso.
export default async function LearnCourseRedirectPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/learn/${courseId}`);

  const supabase = await createClient();
  const { data: course } = await supabase
    .from("courses")
    .select("id, slug, instructor_id")
    .eq("id", courseId)
    .single();
  if (!course) notFound();

  const enrollment = await getEnrollment(courseId, user.id);
  const isOwner = course.instructor_id === user.id || user.profile.role === "admin";
  if ((!enrollment || enrollment.status !== "active") && !isOwner) {
    redirect(`/courses/${course.slug}?error=not_enrolled`);
  }

  let lastLessonId: string | null = null;
  if (enrollment) {
    const { data: lastProgress } = await supabase
      .from("lesson_progress")
      .select("lesson_id, updated_at")
      .eq("enrollment_id", enrollment.id)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    lastLessonId = lastProgress?.lesson_id ?? null;
  }

  if (!lastLessonId) {
    const { data: firstSection } = await supabase
      .from("sections")
      .select("id")
      .eq("course_id", courseId)
      .order("position")
      .limit(1)
      .maybeSingle();

    if (firstSection) {
      const { data: firstLesson } = await supabase
        .from("lessons")
        .select("id")
        .eq("section_id", firstSection.id)
        .order("position")
        .limit(1)
        .maybeSingle();
      lastLessonId = firstLesson?.id ?? null;
    }
  }

  if (!lastLessonId) redirect(`/courses/${course.slug}`);
  redirect(`/learn/${courseId}/${lastLessonId}`);
}
