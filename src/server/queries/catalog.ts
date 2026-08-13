import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { CourseLevel } from "@/types/database";

export interface CatalogFilters {
  q?: string;
  category?: string;
  level?: CourseLevel;
  price?: "free" | "paid";
  minRating?: number;
  sort?: "recent" | "bestselling" | "top-rated" | "price-asc" | "price-desc";
  page?: number;
}

// SPEC #3 Módulo 4: 12 resultados por página, filtros combinables.
export const CATALOG_PAGE_SIZE = 12;

export interface CatalogCourse {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  thumbnail_url: string | null;
  price_cents: number;
  currency: string;
  level: string | null;
  category_name: string | null;
  category_slug: string | null;
  instructor_name: string | null;
  instructor_avatar_url: string | null;
  published_at: string | null;
  avg_rating: number;
  reviews_count: number;
  students_count: number;
  total_minutes: number;
}

export async function getCatalog(
  filters: CatalogFilters
): Promise<{ courses: CatalogCourse[]; total: number; page: number; pageCount: number }> {
  const supabase = await createClient();
  const page = Math.max(1, filters.page ?? 1);
  const from = (page - 1) * CATALOG_PAGE_SIZE;
  const to = from + CATALOG_PAGE_SIZE - 1;

  let query = supabase.from("course_catalog").select("*", { count: "exact" });

  if (filters.q) {
    const term = filters.q.replace(/[%_]/g, "");
    query = query.or(`title.ilike.%${term}%,subtitle.ilike.%${term}%`);
  }
  if (filters.category) query = query.eq("category_slug", filters.category);
  if (filters.level) query = query.eq("level", filters.level);
  if (filters.price === "free") query = query.eq("price_cents", 0);
  if (filters.price === "paid") query = query.gt("price_cents", 0);
  if (filters.minRating) query = query.gte("avg_rating", filters.minRating);

  switch (filters.sort) {
    case "bestselling":
      query = query.order("students_count", { ascending: false });
      break;
    case "top-rated":
      query = query.order("avg_rating", { ascending: false });
      break;
    case "price-asc":
      query = query.order("price_cents", { ascending: true });
      break;
    case "price-desc":
      query = query.order("price_cents", { ascending: false });
      break;
    default:
      query = query.order("published_at", { ascending: false });
  }

  const { data, count, error } = await query.range(from, to);
  if (error) throw new Error(error.message);

  const total = count ?? 0;
  return {
    courses: data ?? [],
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / CATALOG_PAGE_SIZE)),
  };
}

export interface CourseDetail extends CatalogCourse {
  description_md: string | null;
}

export async function getCourseBySlug(slug: string): Promise<CourseDetail | null> {
  const supabase = await createClient();
  const { data: course } = await supabase
    .from("course_catalog")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (!course) return null;

  const { data: full } = await supabase
    .from("courses")
    .select("description_md")
    .eq("id", course.id)
    .single();

  return { ...course, description_md: full?.description_md ?? null };
}

export interface CurriculumSection {
  id: string;
  title: string;
  position: number;
  lessons: {
    id: string;
    title: string;
    type: string;
    duration_seconds: number;
    is_preview: boolean;
    position: number;
  }[];
}

export async function getPublicCurriculum(courseId: string): Promise<CurriculumSection[]> {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("course_curriculum")
    .select("*")
    .eq("course_id", courseId)
    .order("section_position")
    .order("lesson_position");

  const sections = new Map<string, CurriculumSection>();
  for (const row of rows ?? []) {
    if (!sections.has(row.section_id)) {
      sections.set(row.section_id, {
        id: row.section_id,
        title: row.section_title,
        position: row.section_position,
        lessons: [],
      });
    }
    sections.get(row.section_id)!.lessons.push({
      id: row.lesson_id,
      title: row.lesson_title,
      type: row.lesson_type,
      duration_seconds: row.duration_seconds,
      is_preview: row.is_preview,
      position: row.lesson_position,
    });
  }
  return Array.from(sections.values());
}
