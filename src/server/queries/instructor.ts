import "server-only";
import { createClient } from "@/lib/supabase/server";
import { calculateNetCents } from "@/server/payments";

export interface InstructorCourseStat {
  id: string;
  title: string;
  status: string;
  enrollmentsCount: number;
  grossCents: number;
  netCents: number;
  avgRating: number;
}

export interface InstructorOverview {
  totalGrossCents: number;
  totalNetCents: number;
  monthGrossCents: number;
  monthNetCents: number;
  totalEnrollments: number;
  courses: InstructorCourseStat[];
}

// SPEC #3 Módulo 8: ingresos totales, ingresos del mes, nº de inscripciones y
// valoración media por curso; ingresos netos aplicando la comisión del 10%
// y descontando las compras reembolsadas (las `refunded`/`refund_pending`
// quedan fuera al filtrar por status = 'active').
export async function getInstructorOverview(instructorId: string): Promise<InstructorOverview> {
  const supabase = await createClient();

  const { data: courses } = await supabase
    .from("courses")
    .select("id, title, status")
    .eq("instructor_id", instructorId);

  const courseIds = (courses ?? []).map((c) => c.id);
  if (courseIds.length === 0) {
    return {
      totalGrossCents: 0,
      totalNetCents: 0,
      monthGrossCents: 0,
      monthNetCents: 0,
      totalEnrollments: 0,
      courses: [],
    };
  }

  const { data: enrollments } = await supabase
    .from("enrollments")
    .select("course_id, amount_paid_cents, status, created_at")
    .in("course_id", courseIds)
    .eq("status", "active");

  const { data: stats } = await supabase
    .from("course_stats")
    .select("course_id, avg_rating")
    .in("course_id", courseIds);
  const ratingByCourse = new Map((stats ?? []).map((s) => [s.course_id, s.avg_rating]));

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  let totalGrossCents = 0;
  let monthGrossCents = 0;
  const grossByCourse = new Map<string, number>();
  const countByCourse = new Map<string, number>();

  for (const e of enrollments ?? []) {
    totalGrossCents += e.amount_paid_cents;
    grossByCourse.set(e.course_id, (grossByCourse.get(e.course_id) ?? 0) + e.amount_paid_cents);
    countByCourse.set(e.course_id, (countByCourse.get(e.course_id) ?? 0) + 1);
    if (new Date(e.created_at) >= startOfMonth) monthGrossCents += e.amount_paid_cents;
  }

  const courseStats: InstructorCourseStat[] = (courses ?? []).map((c) => {
    const gross = grossByCourse.get(c.id) ?? 0;
    return {
      id: c.id,
      title: c.title,
      status: c.status,
      enrollmentsCount: countByCourse.get(c.id) ?? 0,
      grossCents: gross,
      netCents: calculateNetCents(gross).netCents,
      avgRating: ratingByCourse.get(c.id) ?? 0,
    };
  });

  return {
    totalGrossCents,
    totalNetCents: calculateNetCents(totalGrossCents).netCents,
    monthGrossCents,
    monthNetCents: calculateNetCents(monthGrossCents).netCents,
    totalEnrollments: (enrollments ?? []).length,
    courses: courseStats,
  };
}

export interface EnrolledStudent {
  studentId: string;
  fullName: string | null;
  email: string | null;
  enrolledAt: string;
  progressPercent: number;
}

export async function getEnrolledStudents(courseId: string): Promise<EnrolledStudent[]> {
  const supabase = await createClient();
  const { data: enrollments } = await supabase
    .from("enrollments")
    .select("id, student_id, created_at")
    .eq("course_id", courseId)
    .eq("status", "active");

  if (!enrollments || enrollments.length === 0) return [];

  const studentIds = enrollments.map((e) => e.student_id);
  const { data: profiles } = await supabase
    .from("public_profiles")
    .select("id, full_name")
    .in("id", studentIds);
  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  const { data: sections } = await supabase.from("sections").select("id").eq("course_id", courseId);
  const sectionIds = (sections ?? []).map((s) => s.id);
  const { count: totalLessons } = sectionIds.length
    ? await supabase
        .from("lessons")
        .select("id", { count: "exact", head: true })
        .in("section_id", sectionIds)
    : { count: 0 };

  const results: EnrolledStudent[] = [];
  for (const enrollment of enrollments) {
    const { count: completedLessons } = await supabase
      .from("lesson_progress")
      .select("id", { count: "exact", head: true })
      .eq("enrollment_id", enrollment.id)
      .eq("completed", true);

    results.push({
      studentId: enrollment.student_id,
      fullName: nameById.get(enrollment.student_id) ?? null,
      email: null,
      enrolledAt: enrollment.created_at,
      progressPercent: totalLessons ? Math.round(((completedLessons ?? 0) / totalLessons) * 100) : 0,
    });
  }
  return results;
}
