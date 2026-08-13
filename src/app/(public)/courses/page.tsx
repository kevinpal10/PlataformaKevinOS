import type { Metadata } from "next";
import { Suspense } from "react";
import { getCatalog } from "@/server/queries/catalog";
import { getCategories } from "@/server/queries/courses";
import { CourseCard } from "@/components/course-card";
import { PaginationBar } from "@/components/pagination";
import { CatalogFilters } from "./catalog-filters";

export const metadata: Metadata = { title: "Explorar cursos" };

type SearchParams = Record<string, string | undefined>;

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">Explorar cursos</h1>
      <div className="mt-4">
        <Suspense>
          <CategoriesLoader />
        </Suspense>
      </div>
      <Suspense fallback={<CatalogSkeleton />}>
        <CatalogResults params={params} />
      </Suspense>
    </div>
  );
}

async function CategoriesLoader() {
  const categories = await getCategories();
  return <CatalogFilters categories={categories} />;
}

async function CatalogResults({ params }: { params: SearchParams }) {
  const { courses, total, page, pageCount } = await getCatalog({
    q: params.q,
    category: params.category,
    level: params.level as never,
    price: params.price === "free" || params.price === "paid" ? params.price : undefined,
    minRating: params.minRating ? Number(params.minRating) : undefined,
    sort: params.sort as never,
    page: params.page ? Number(params.page) : 1,
  });

  return (
    <>
      <p className="mt-6 text-sm text-muted-foreground">{total} cursos encontrados</p>
      {courses.length === 0 ? (
        <p className="mt-8 text-sm text-muted-foreground">
          No hay cursos que coincidan con tu búsqueda.
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      )}
      <PaginationBar
        page={page}
        pageCount={pageCount}
        buildHref={(p) => {
          const next = new URLSearchParams(params as Record<string, string>);
          next.set("page", String(p));
          return `/courses?${next.toString()}`;
        }}
      />
    </>
  );
}

function CatalogSkeleton() {
  return (
    <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="aspect-[4/5] animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  );
}
