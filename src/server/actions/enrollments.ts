"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/server/queries/auth";
import { createCheckoutSession, refundPayment } from "@/server/payments";
import { sendNotification } from "@/server/email";
import { logAudit } from "@/server/audit";
import { appUrl } from "@/config/env";
import type { ActionResult } from "@/server/actions/auth";

export interface StartCheckoutResult extends ActionResult {
  redirectUrl?: string;
}

// SPEC #4 Flujo 3: comprar (Stripe) o inscribirse gratis con un clic. El
// INSERT en `enrollments` está bloqueado por RLS para `authenticated`
// (SPEC #5), así que aquí siempre se usa el cliente `service_role` tras
// verificar a mano los permisos, igual que haría el webhook real.
export async function startCheckout(courseId: string): Promise<StartCheckoutResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Debes iniciar sesión." };
  if (!user.emailVerified) {
    return { error: "Verifica tu email para comprar." };
  }

  const supabase = await createClient();
  const { data: course } = await supabase
    .from("courses")
    .select("id, title, price_cents, currency, status")
    .eq("id", courseId)
    .single();
  if (!course || course.status !== "published") {
    return { error: "Este curso no está disponible." };
  }

  const { data: existing } = await supabase
    .from("enrollments")
    .select("id, status")
    .eq("course_id", courseId)
    .eq("student_id", user.id)
    .maybeSingle();
  if (existing && existing.status === "active") {
    return { redirectUrl: `/learn/${courseId}` };
  }

  if (course.price_cents === 0) {
    const admin = createAdminClient();
    const { error } = await admin.from("enrollments").insert({
      course_id: courseId,
      student_id: user.id,
      amount_paid_cents: 0,
      status: "active",
    });
    if (error && !error.message.includes("duplicate")) return { error: error.message };

    await logAudit(user.id, "enrollment.created", "course", courseId, { free: true });
    await sendNotification(
      "purchase_confirmation",
      user.profile.notification_prefs,
      {
        to: user.email ?? "",
        subject: `Ya tienes acceso a "${course.title}"`,
        html: `<p>Te has inscrito en <strong>${course.title}</strong>. <a href="${appUrl}/learn/${courseId}">Empieza ahora</a>.</p>`,
      }
    );
    revalidatePath(`/learn/${courseId}`);
    return { redirectUrl: `/learn/${courseId}` };
  }

  const session = await createCheckoutSession({
    courseId,
    courseTitle: course.title,
    priceCents: course.price_cents,
    currency: course.currency,
    studentId: user.id,
    studentEmail: user.email ?? "",
  });

  return { redirectUrl: session.url };
}

// Completa una compra simulada (modo sin Stripe real) exactamente como lo
// haría el webhook `checkout.session.completed`.
export async function confirmSimulatedCheckout(
  courseId: string,
  sessionId: string,
  amountCents: number
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Debes iniciar sesión." };

  const admin = createAdminClient();
  const { error } = await admin.from("enrollments").insert({
    course_id: courseId,
    student_id: user.id,
    stripe_session_id: sessionId,
    amount_paid_cents: amountCents,
    status: "active",
  });
  // Idempotente: stripe_session_id es único (SPEC #5).
  if (error && !error.message.includes("duplicate")) return { error: error.message };

  await logAudit(user.id, "enrollment.created", "course", courseId, { simulated: true });
  revalidatePath(`/learn/${courseId}`);
  return {};
}

const REFUND_WINDOW_DAYS = 14;
const REFUND_MAX_PROGRESS_PERCENT = 30;

export interface RefundEligibility {
  eligible: boolean;
  reason?: string;
}

export async function getRefundEligibility(
  enrollmentId: string
): Promise<RefundEligibility> {
  const supabase = await createClient();
  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("id, course_id, created_at, status")
    .eq("id", enrollmentId)
    .single();
  if (!enrollment || enrollment.status !== "active") {
    return { eligible: false, reason: "Esta matrícula no es reembolsable." };
  }

  const daysSincePurchase =
    (Date.now() - new Date(enrollment.created_at).getTime()) / (1000 * 60 * 60 * 24);
  if (daysSincePurchase > REFUND_WINDOW_DAYS) {
    return { eligible: false, reason: "Han pasado más de 14 días desde la compra." };
  }

  const progress = await getCourseProgressPercent(enrollment.id, enrollment.course_id);
  if (progress >= REFUND_MAX_PROGRESS_PERCENT) {
    return { eligible: false, reason: `Ya has completado el ${progress}% del curso.` };
  }

  return { eligible: true };
}

export async function getCourseProgressPercent(
  enrollmentId: string,
  courseId: string
): Promise<number> {
  const supabase = await createClient();
  const { data: sections } = await supabase
    .from("sections")
    .select("id")
    .eq("course_id", courseId);
  const sectionIds = (sections ?? []).map((s) => s.id);

  const { count: totalLessons } = sectionIds.length
    ? await supabase
        .from("lessons")
        .select("id", { count: "exact", head: true })
        .in("section_id", sectionIds)
    : { count: 0 };

  if (!totalLessons) return 0;

  const { count: completedLessons } = await supabase
    .from("lesson_progress")
    .select("id", { count: "exact", head: true })
    .eq("enrollment_id", enrollmentId)
    .eq("completed", true);

  return Math.round(((completedLessons ?? 0) / totalLessons) * 100);
}

// SPEC #3 Módulo 5 / #4 Flujo 5.
export async function requestRefund(enrollmentId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Debes iniciar sesión." };

  const eligibility = await getRefundEligibility(enrollmentId);
  if (!eligibility.eligible) return { error: eligibility.reason };

  const supabase = await createClient();
  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("id, stripe_session_id, student_id")
    .eq("id", enrollmentId)
    .single();
  if (!enrollment || enrollment.student_id !== user.id) return { error: "No autorizado." };

  const refund = enrollment.stripe_session_id
    ? await refundPayment(enrollment.stripe_session_id)
    : { status: "refunded" as const };

  const admin = createAdminClient();
  await admin
    .from("enrollments")
    .update({
      status: refund.status,
      refunded_at: refund.status === "refunded" ? new Date().toISOString() : null,
    })
    .eq("id", enrollmentId);

  await logAudit(user.id, "enrollment.refunded", "enrollment", enrollmentId);
  revalidatePath("/purchases");
  return {};
}
