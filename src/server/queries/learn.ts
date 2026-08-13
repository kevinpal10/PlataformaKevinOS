import "server-only";
import { createClient } from "@/lib/supabase/server";

export interface LearnLesson {
  id: string;
  title: string;
  type: string;
  duration_seconds: number;
  status: string;
  content_md: string | null;
  position: number;
  completed: boolean;
  seconds_watched: number;
  last_position_seconds: number;
}

export interface LearnSection {
  id: string;
  title: string;
  position: number;
  lessons: LearnLesson[];
}

export interface LearnData {
  enrollment: { id: string; course_id: string };
  course: { id: string; title: string; slug: string };
  sections: LearnSection[];
  progressPercent: number;
}

// Solo debe llamarse tras confirmar que el usuario tiene una matrícula
// activa (o es el instructor propietario) para este curso.
export async function getLearnData(
  courseId: string,
  enrollmentId: string | null
): Promise<LearnData | null> {
  const supabase = await createClient();
  const { data: course } = await supabase
    .from("courses")
    .select("id, title, slug")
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
        .select("id, section_id, title, type, duration_seconds, status, content_md, position")
        .in("section_id", sectionIds)
        .order("position")
    : { data: [] };

  const { data: progressRows } = enrollmentId
    ? await supabase
        .from("lesson_progress")
        .select("lesson_id, completed, seconds_watched, last_position_seconds")
        .eq("enrollment_id", enrollmentId)
    : { data: [] };

  const progressByLesson = new Map((progressRows ?? []).map((p) => [p.lesson_id, p]));
  const allLessons = lessons ?? [];

  const sectionsWithLessons: LearnSection[] = (sections ?? []).map((s) => ({
    ...s,
    lessons: allLessons
      .filter((l) => l.section_id === s.id)
      .map((l) => {
        const progress = progressByLesson.get(l.id);
        return {
          ...l,
          completed: progress?.completed ?? false,
          seconds_watched: progress?.seconds_watched ?? 0,
          last_position_seconds: progress?.last_position_seconds ?? 0,
        };
      }),
  }));

  const completedCount = allLessons.filter((l) => progressByLesson.get(l.id)?.completed).length;
  const progressPercent = allLessons.length
    ? Math.round((completedCount / allLessons.length) * 100)
    : 0;

  return {
    enrollment: { id: enrollmentId ?? "", course_id: courseId },
    course,
    sections: sectionsWithLessons,
    progressPercent,
  };
}

export async function getLessonNotes(enrollmentId: string, lessonId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("lesson_notes")
    .select("id, timestamp_seconds, body, created_at")
    .eq("enrollment_id", enrollmentId)
    .eq("lesson_id", lessonId)
    .order("timestamp_seconds");
  return data ?? [];
}
