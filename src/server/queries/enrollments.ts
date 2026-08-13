import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function getEnrollment(courseId: string, studentId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("enrollments")
    .select("*")
    .eq("course_id", courseId)
    .eq("student_id", studentId)
    .maybeSingle();
  return data;
}

export async function getMyEnrollments(studentId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("enrollments")
    .select("*, courses(id, title, slug, thumbnail_url, instructor_id)")
    .eq("student_id", studentId)
    .order("created_at", { ascending: false });
  return data ?? [];
}
