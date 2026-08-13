import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Star, Users, Clock, Lock } from "lucide-react";
import { getCourseBySlug, getPublicCurriculum } from "@/server/queries/catalog";
import { getCurrentUser } from "@/server/queries/auth";
import { getEnrollment } from "@/server/queries/enrollments";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { EnrollButton } from "@/components/enroll-button";
import { LessonPreviewDialog } from "@/components/lesson-preview-dialog";
import { formatPriceCents, formatDuration } from "@/lib/format";

export const revalidate = 60;

const LEVEL_LABEL: Record<string, string> = {
  beginner: "Principiante",
  intermediate: "Intermedio",
  advanced: "Avanzado",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  return { title: course?.title ?? "Curso no encontrado" };
}

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  if (!course) notFound();

  const [curriculum, user] = await Promise.all([
    getPublicCurriculum(course.id),
    getCurrentUser(),
  ]);

  const enrollment = user ? await getEnrollment(course.id, user.id) : null;
  const totalLessons = curriculum.reduce((acc, s) => acc + s.lessons.length, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
        <div>
          {course.category_name && <Badge variant="secondary">{course.category_name}</Badge>}
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{course.title}</h1>
          {course.subtitle && <p className="mt-2 text-lg text-muted-foreground">{course.subtitle}</p>}

          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Star className="h-4 w-4 fill-current text-amber-500" aria-hidden />
              {course.avg_rating.toFixed(1)} ({course.reviews_count} valoraciones)
            </span>
            <span className="flex items-center gap-1">
              <Users className="h-4 w-4" aria-hidden />
              {course.students_count} estudiantes
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" aria-hidden />
              {formatDuration(course.total_minutes * 60)}
            </span>
            {course.level && <Badge variant="outline">{LEVEL_LABEL[course.level]}</Badge>}
          </div>

          <div className="mt-4 flex items-center gap-2">
            <Avatar className="h-8 w-8">
              <AvatarImage src={course.instructor_avatar_url ?? undefined} alt="" />
              <AvatarFallback>{(course.instructor_name ?? "I").slice(0, 1)}</AvatarFallback>
            </Avatar>
            <span className="text-sm">
              Por <strong>{course.instructor_name}</strong>
            </span>
          </div>

          {course.description_md && (
            <section className="prose prose-sm mt-8 max-w-none dark:prose-invert">
              <h2 className="text-xl font-semibold">Descripción</h2>
              <p className="whitespace-pre-line">{course.description_md}</p>
            </section>
          )}

          <section className="mt-8">
            <h2 className="text-xl font-semibold">
              Currículo <span className="text-muted-foreground">({totalLessons} lecciones)</span>
            </h2>
            <ul className="mt-4 space-y-4">
              {curriculum.map((section) => (
                <li key={section.id} className="rounded-lg border">
                  <h3 className="border-b bg-muted/50 p-3 font-medium">{section.title}</h3>
                  <ul className="divide-y">
                    {section.lessons.map((lesson) => (
                      <li
                        key={lesson.id}
                        className="flex items-center justify-between gap-3 p-3 text-sm"
                      >
                        <span>{lesson.title}</span>
                        <div className="flex items-center gap-2">
                          {lesson.duration_seconds > 0 && (
                            <span className="text-xs text-muted-foreground">
                              {formatDuration(lesson.duration_seconds)}
                            </span>
                          )}
                          {lesson.is_preview ? (
                            <LessonPreviewDialog lessonId={lesson.id} title={lesson.title} />
                          ) : (
                            <Lock
                              className="h-4 w-4 text-muted-foreground"
                              aria-label="Contenido bloqueado"
                            />
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="lg:sticky lg:top-20 lg:h-fit">
          <div className="rounded-lg border p-4">
            <div className="relative aspect-video w-full overflow-hidden rounded-md bg-muted">
              {course.thumbnail_url && (
                <Image src={course.thumbnail_url} alt="" fill className="object-cover" sizes="360px" />
              )}
            </div>
            <p className="mt-4 text-2xl font-semibold">{formatPriceCents(course.price_cents)}</p>
            <div className="mt-4">
              <EnrollButton
                courseId={course.id}
                priceCents={course.price_cents}
                isLoggedIn={Boolean(user)}
                isEnrolled={Boolean(enrollment && enrollment.status === "active")}
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
