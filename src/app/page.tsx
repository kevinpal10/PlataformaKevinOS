import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { CourseCard } from "@/components/course-card";
import { getCatalog } from "@/server/queries/catalog";

export const revalidate = 60;

export default async function Home() {
  const { courses } = await getCatalog({ sort: "bestselling", page: 1 });

  return (
    <div>
      <section className="border-b bg-muted/30">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-20">
          <h1 className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
            Aprende de instructores independientes, a tu ritmo
          </h1>
          <p className="max-w-xl text-lg text-muted-foreground">
            Cursos en vídeo sobre desarrollo, diseño, negocios y más. Compra una vez, accede para
            siempre y sigue tu progreso desde un único panel.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/courses" className={buttonVariants({ size: "lg" })}>
              Explorar cursos
            </Link>
            <Link
              href="/signup?role=instructor"
              className={buttonVariants({ size: "lg", variant: "outline" })}
            >
              Empieza a enseñar
            </Link>
          </div>
        </div>
      </section>

      {courses.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-16">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold tracking-tight">Cursos destacados</h2>
            <Link href="/courses" className="text-sm font-medium underline underline-offset-4">
              Ver todos
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {courses.slice(0, 8).map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
