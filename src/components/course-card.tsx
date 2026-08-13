import Link from "next/link";
import Image from "next/image";
import { Star, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatPriceCents } from "@/lib/format";
import type { CatalogCourse } from "@/server/queries/catalog";

export function CourseCard({ course }: { course: CatalogCourse }) {
  return (
    <Link
      href={`/courses/${course.slug}`}
      className="group flex flex-col overflow-hidden rounded-lg border transition-shadow hover:shadow-md"
    >
      <div className="relative aspect-video w-full bg-muted">
        {course.thumbnail_url && (
          <Image
            src={course.thumbnail_url}
            alt=""
            fill
            className="object-cover"
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 100vw"
          />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        {course.category_name && (
          <Badge variant="secondary" className="w-fit">
            {course.category_name}
          </Badge>
        )}
        <h3 className="line-clamp-2 font-medium leading-snug group-hover:underline">
          {course.title}
        </h3>
        <p className="text-sm text-muted-foreground">{course.instructor_name}</p>
        <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
          {course.reviews_count > 0 && (
            <span className="flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-current text-amber-500" aria-hidden />
              {course.avg_rating.toFixed(1)}
            </span>
          )}
          <span className="flex items-center gap-1">
            <Users className="h-3.5 w-3.5" aria-hidden />
            {course.students_count}
          </span>
        </div>
        <p className="mt-auto pt-2 font-semibold">{formatPriceCents(course.price_cents)}</p>
      </div>
    </Link>
  );
}
