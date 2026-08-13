import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { getCurrentUser } from "@/server/queries/auth";
import { getMyEnrollments } from "@/server/queries/enrollments";
import { getCourseProgressPercent } from "@/server/actions/enrollments";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatPriceCents } from "@/lib/format";
import { RefundButton } from "./refund-button";

export const metadata: Metadata = { title: "Mis compras" };

export default async function PurchasesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/purchases");

  const enrollments = await getMyEnrollments(user.id);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Mis compras</h1>

      {enrollments.length === 0 ? (
        <p className="mt-8 text-sm text-muted-foreground">
          Todavía no has comprado ningún curso.{" "}
          <Link href="/courses" className="underline underline-offset-4">
            Explora el catálogo
          </Link>
          .
        </p>
      ) : (
        <ul className="mt-6 divide-y rounded-lg border">
          {enrollments.map((enrollment) => (
            <EnrollmentRow key={enrollment.id} enrollment={enrollment} />
          ))}
        </ul>
      )}
    </div>
  );
}

type Enrollment = Awaited<ReturnType<typeof getMyEnrollments>>[number];

async function EnrollmentRow({ enrollment }: { enrollment: Enrollment }) {
  const course = enrollment.courses as unknown as {
    id: string;
    title: string;
    slug: string;
    thumbnail_url: string | null;
  } | null;
  if (!course) return null;
  const progress = await getCourseProgressPercent(enrollment.id, course.id);

  return (
    <li className="flex items-center gap-4 p-4">
      <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded bg-muted">
        {course.thumbnail_url && (
          <Image src={course.thumbnail_url} alt="" fill className="object-cover" sizes="96px" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <Link href={`/learn/${course.id}`} className="font-medium hover:underline">
          {course.title}
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant={enrollment.status === "active" ? "default" : "secondary"}>
            {enrollment.status === "active"
              ? "Activo"
              : enrollment.status === "refunded"
                ? "Reembolsado"
                : "Reembolso pendiente"}
          </Badge>
          <span>Comprado el {formatDate(enrollment.created_at)}</span>
          <span>{formatPriceCents(enrollment.amount_paid_cents)}</span>
          <span>{progress}% completado</span>
        </div>
      </div>
      {enrollment.status === "active" && <RefundButton enrollmentId={enrollment.id} />}
    </li>
  );
}
