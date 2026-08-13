import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/server/queries/auth";
import { getInstructorOverview } from "@/server/queries/instructor";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPriceCents } from "@/lib/format";

export const metadata: Metadata = { title: "Panel de instructor" };

export default async function InstructorOverviewPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/instructor");

  const overview = await getInstructorOverview(user.id);

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Resumen</h1>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Ingresos netos totales" value={formatPriceCents(overview.totalNetCents)} />
        <StatCard label="Ingresos netos este mes" value={formatPriceCents(overview.monthNetCents)} />
        <StatCard label="Inscripciones" value={String(overview.totalEnrollments)} />
        <StatCard label="Cursos" value={String(overview.courses.length)} />
      </div>

      <h2 className="mt-10 text-lg font-medium">Por curso</h2>
      <div className="mt-3 overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="p-3 font-medium">Curso</th>
              <th className="p-3 font-medium">Inscripciones</th>
              <th className="p-3 font-medium">Ingresos netos</th>
              <th className="p-3 font-medium">Valoración</th>
              <th className="p-3 font-medium">Estudiantes</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {overview.courses.map((c) => (
              <tr key={c.id}>
                <td className="p-3">
                  <Link href={`/instructor/courses/${c.id}/edit`} className="hover:underline">
                    {c.title}
                  </Link>
                </td>
                <td className="p-3">{c.enrollmentsCount}</td>
                <td className="p-3">{formatPriceCents(c.netCents)}</td>
                <td className="p-3">{c.avgRating > 0 ? c.avgRating.toFixed(1) : "—"}</td>
                <td className="p-3">
                  <a
                    href={`/api/instructor/courses/${c.id}/students-csv`}
                    className="text-primary underline underline-offset-4"
                  >
                    Exportar CSV
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-normal text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent className="text-2xl font-semibold">{value}</CardContent>
    </Card>
  );
}
