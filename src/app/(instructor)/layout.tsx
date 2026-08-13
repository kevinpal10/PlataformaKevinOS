import Link from "next/link";

export default function InstructorLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-6xl gap-8 px-4 py-8">
      <aside className="hidden w-48 shrink-0 md:block">
        <nav aria-label="Panel de instructor" className="sticky top-20 space-y-1 text-sm">
          <Link href="/instructor" className="block rounded-md px-3 py-2 hover:bg-accent">
            Resumen
          </Link>
          <Link
            href="/instructor/courses"
            className="block rounded-md px-3 py-2 hover:bg-accent"
          >
            Mis cursos
          </Link>
          <Link
            href="/instructor/earnings"
            className="block rounded-md px-3 py-2 hover:bg-accent"
          >
            Ingresos
          </Link>
        </nav>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
