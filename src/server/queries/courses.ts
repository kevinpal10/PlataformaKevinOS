import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function getCategories() {
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("id, slug, name").order("name");
  return data ?? [];
}

export async function getInstructorCourses(instructorId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("courses")
    .select("id, title, slug, status, price_cents, thumbnail_url, created_at")
    .eq("instructor_id", instructorId)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export interface CourseEditData {
  course: {
    id: string;
    title: string;
    subtitle: string | null;
    description_md: string | null;
    category_id: string | null;
    level: string | null;
    price_cents: number;
    thumbnail_url: string | null;
    status: string;
  };
  sections: {
    id: string;
    title: string;
    position: number;
    lessons: {
      id: string;
      title: string;
      type: string;
      status: string;
      is_preview: boolean;
      duration_seconds: number;
      content_md: string | null;
      position: number;
    }[];
  }[];
}

export async function getCourseForEdit(courseId: string): Promise<CourseEditData | null> {
  const supabase = await createClient();
  const { data: course } = await supabase
    .from("courses")
    .select(
      "id, title, subtitle, description_md, category_id, level, price_cents, thumbnail_url, status"
    )
    .eq("id", courseId)
    .single();
  if (!course) return null;

  const { data: sections } = await supabase
    .from("sections")
    .select("id, title, position")
    .eq("course_id", courseId)
    .order("position");

  const sectionIds = (sections ?? []).map((s) => s.id);
  const { data: lessons } = sectionIds.length
    ? await supabase
        .from("lessons")
        .select("id, section_id, title, type, status, is_preview, duration_seconds, content_md, position")
        .in("section_id", sectionIds)
        .order("position")
    : { data: [] };

  return {
    course,
    sections: (sections ?? []).map((s) => ({
      ...s,
      lessons: (lessons ?? []).filter((l) => l.section_id === s.id),
    })),
  };
}
