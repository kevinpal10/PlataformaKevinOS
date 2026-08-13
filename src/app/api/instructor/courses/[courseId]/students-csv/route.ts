import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEnrolledStudents } from "@/server/queries/instructor";
import { formatDate } from "@/lib/format";

// SPEC #3 Módulo 8: "exportar la lista de sus estudiantes inscritos en CSV
// (nombre, email, fecha de inscripción, progreso)".
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ courseId: string }> }
) {
  const { courseId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { data: course } = await supabase
    .from("courses")
    .select("id, title, instructor_id")
    .eq("id", courseId)
    .single();
  if (!course || course.instructor_id !== user.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const students = await getEnrolledStudents(courseId);
  const admin = createAdminClient();
  const emails = await Promise.all(
    students.map(async (s) => {
      const { data } = await admin.auth.admin.getUserById(s.studentId);
      return data.user?.email ?? "";
    })
  );

  const rows = [
    ["nombre", "email", "fecha_inscripcion", "progreso"],
    ...students.map((s, i) => [
      s.fullName ?? "",
      emails[i],
      formatDate(s.enrolledAt),
      `${s.progressPercent}%`,
    ]),
  ];
  const csv = rows.map((row) => row.map(escapeCsvField).join(",")).join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${course.title.replace(/[^a-z0-9]+/gi, "-")}-estudiantes.csv"`,
    },
  });
}

function escapeCsvField(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}
