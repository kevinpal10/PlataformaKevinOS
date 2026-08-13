import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/server/queries/auth";
import { getEnrollment } from "@/server/queries/enrollments";
import { getLearnData, getLessonNotes } from "@/server/queries/learn";
import { createClient } from "@/lib/supabase/server";
import { LessonPlayer } from "./lesson-player";

export const metadata: Metadata = { title: "Aprendiendo" };

export default async function LessonPage({
  params,
}: {
  params: Promise<{ courseId: string; lessonId: string }>;
}) {
  const { courseId, lessonId } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/learn/${courseId}/${lessonId}`);

  const supabase = await createClient();
  const { data: course } = await supabase
    .from("courses")
    .select("id, slug, instructor_id")
    .eq("id", courseId)
    .single();
  if (!course) notFound();

  const enrollment = await getEnrollment(courseId, user.id);
  const isOwner = course.instructor_id === user.id || user.profile.role === "admin";
  // SPEC #4 Flujo 4 "Cuando algo falla": acceso sin matrícula -> 403 y
  // redirección a la ficha del curso.
  if ((!enrollment || enrollment.status !== "active") && !isOwner) {
    redirect(`/courses/${course.slug}?error=not_enrolled`);
  }

  const data = await getLearnData(courseId, enrollment?.id ?? null);
  if (!data) notFound();

  const currentLesson = data.sections.flatMap((s) => s.lessons).find((l) => l.id === lessonId);
  if (!currentLesson) notFound();

  const notes = enrollment ? await getLessonNotes(enrollment.id, lessonId) : [];

  return (
    <LessonPlayer
      key={lessonId}
      courseId={courseId}
      courseTitle={data.course.title}
      enrollmentId={enrollment?.id ?? null}
      sections={data.sections}
      currentLessonId={lessonId}
      progressPercent={data.progressPercent}
      initialNotes={notes}
    />
  );
}
