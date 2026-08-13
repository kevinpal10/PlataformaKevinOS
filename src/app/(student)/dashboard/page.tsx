import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/queries/auth";
import { getMyEnrollments } from "@/server/queries/enrollments";
import { getCourseProgressPercent } from "@/server/actions/enrollments";
import { Progress } from "@/components/ui/progress";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Tu panel" };

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");

  const enrollments = (await getMyEnrollments(user.id)).filter((e) => e.status === "active");

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">
        Hola, {user.profile.full_name ?? "de nuevo"}
      </h1>

      {enrollments.length === 0 ? (
        <div className="mt-8 rounded-lg border p-8 text-center">
          <p className="text-sm text-muted-foreground">Todavía no tienes cursos en marcha.</p>
          <Link href="/courses" className={buttonVariants({ className: "mt-4" })}>
            Explorar cursos
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {await Promise.all(
            enrollments.map(async (enrollment) => {
              const course = enrollment.courses as unknown as {
                id: string;
                title: string;
                thumbnail_url: string | null;
              } | null;
              if (!course) return null;
              const progress = await getCourseProgressPercent(enrollment.id, course.id);
              return (
                <Link
                  key={enrollment.id}
                  href={`/learn/${course.id}`}
                  className="overflow-hidden rounded-lg border hover:shadow-md"
                >
                  <div className="relative aspect-video bg-muted">
                    {course.thumbnail_url && (
                      <Image
                        src={course.thumbnail_url}
                        alt=""
                        fill
                        className="object-cover"
                        sizes="320px"
                      />
                    )}
                  </div>
                  <div className="p-3">
                    <p className="line-clamp-2 text-sm font-medium">{course.title}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <Progress value={progress} aria-label={`Progreso de ${course.title}`} />
                      <span className="text-xs text-muted-foreground">{progress}%</span>
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
