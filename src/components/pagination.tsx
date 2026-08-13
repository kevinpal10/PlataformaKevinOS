import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const paginationButtonClass = cn(buttonVariants({ variant: "outline", size: "sm" }));
const paginationButtonDisabledClass = cn(paginationButtonClass, "pointer-events-none opacity-50");

export function PaginationBar({
  page,
  pageCount,
  buildHref,
}: {
  page: number;
  pageCount: number;
  buildHref: (page: number) => string;
}) {
  if (pageCount <= 1) return null;

  const isFirst = page <= 1;
  const isLast = page >= pageCount;

  return (
    <nav aria-label="Paginación" className="mt-8 flex items-center justify-center gap-2">
      {isFirst ? (
        <span aria-disabled="true" className={paginationButtonDisabledClass}>
          Anterior
        </span>
      ) : (
        <Link href={buildHref(page - 1)} className={paginationButtonClass}>
          Anterior
        </Link>
      )}
      <span className="text-sm text-muted-foreground">
        Página {page} de {pageCount}
      </span>
      {isLast ? (
        <span aria-disabled="true" className={paginationButtonDisabledClass}>
          Siguiente
        </span>
      ) : (
        <Link href={buildHref(page + 1)} className={paginationButtonClass}>
          Siguiente
        </Link>
      )}
    </nav>
  );
}
