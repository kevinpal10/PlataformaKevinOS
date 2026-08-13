import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/queries/auth";
import { getInstructorCourses } from "@/server/queries/courses";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatPriceCents } from "@/lib/format";
import { CourseRowActions } from "./course-row-actions";

export const metadata: Metadata = { title: "Mis cursos" };

const STATUS_LABEL: Record<string, string> = {
  draft: "Borrador",
  pending_review: "En revisión",
  published: "Publicado",
  rejected: "Rechazado",
  archived: "Archivado",
};

export default async function InstructorCoursesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/instructor/courses");

  const courses = await getInstructorCourses(user.id);

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Mis cursos</h1>
        <Link href="/instructor/courses/new" className={buttonVariants()}>
          Crear curso
        </Link>
      </div>

      {courses.length === 0 ? (
        <p className="mt-8 text-sm text-muted-foreground">
          Todavía no has creado ningún curso.
        </p>
      ) : (
        <ul className="mt-6 divide-y rounded-lg border">
          {courses.map((course) => (
            <li key={course.id} className="flex items-center gap-4 p-4">
              <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded bg-muted">
                {course.thumbnail_url && (
                  <Image
                    src={course.thumbnail_url}
                    alt=""
                    fill
                    className="object-cover"
                    sizes="96px"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/instructor/courses/${course.id}/edit`}
                  className="truncate font-medium hover:underline"
                >
                  {course.title}
                </Link>
                <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant={course.status === "published" ? "default" : "secondary"}>
                    {STATUS_LABEL[course.status] ?? course.status}
                  </Badge>
                  <span>{formatPriceCents(course.price_cents)}</span>
                </div>
              </div>
              <CourseRowActions courseId={course.id} status={course.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
