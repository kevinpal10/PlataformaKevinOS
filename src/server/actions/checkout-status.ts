"use server";

import { createClient } from "@/lib/supabase/server";

export async function getEnrollmentBySession(
  sessionId: string
): Promise<{ courseId: string } | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("enrollments")
    .select("course_id")
    .eq("stripe_session_id", sessionId)
    .maybeSingle();
  return data ? { courseId: data.course_id } : null;
}
