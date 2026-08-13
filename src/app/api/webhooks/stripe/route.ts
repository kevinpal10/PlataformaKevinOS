import { NextResponse, type NextRequest } from "next/server";
import { constructWebhookEvent } from "@/server/payments";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendNotification } from "@/server/email";
import { logAudit } from "@/server/audit";
import { appUrl } from "@/config/env";
import type Stripe from "stripe";

// SPEC #4 Flujo 3 / #5 "Servicio de Pagos": inserta la matrícula de forma
// idempotente (clave única stripe_session_id) al recibir
// checkout.session.completed. Toda petición sin firma válida se rechaza
// con 400 (SPEC #5 "Webhooks").
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Falta la firma" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = constructWebhookEvent(rawBody, signature);
  } catch {
    return NextResponse.json({ error: "Firma inválida" }, { status: 400 });
  }

  const admin = createAdminClient();

  const { error: insertError } = await admin
    .from("webhook_events")
    .insert({ id: event.id, provider: "stripe" });
  if (insertError) {
    // Evento ya procesado: idempotencia (SPEC #5/#6).
    return NextResponse.json({ received: true, duplicate: true });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const courseId = session.metadata?.course_id;
    const studentId = session.metadata?.student_id;

    if (courseId && studentId) {
      const { error } = await admin.from("enrollments").insert({
        course_id: courseId,
        student_id: studentId,
        stripe_session_id: session.id,
        amount_paid_cents: session.amount_total ?? 0,
        status: "active",
      });

      if (!error) {
        await logAudit(studentId, "enrollment.created", "course", courseId);

        const { data: profile } = await admin
          .from("profiles")
          .select("notification_prefs")
          .eq("id", studentId)
          .single();
        const { data: course } = await admin
          .from("courses")
          .select("title")
          .eq("id", courseId)
          .single();

        if (profile && course && session.customer_email) {
          await sendNotification(
            "purchase_confirmation",
            profile.notification_prefs,
            {
              to: session.customer_email,
              subject: `Ya tienes acceso a "${course.title}"`,
              html: `<p>Gracias por tu compra. <a href="${appUrl}/learn/${courseId}">Empieza el curso</a>.</p>`,
            }
          );
        }
      }
    }
  }

  return NextResponse.json({ received: true });
}
