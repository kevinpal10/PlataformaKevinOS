import { redirect } from "next/navigation";
import { confirmSimulatedCheckout } from "@/server/actions/enrollments";

// Solo existe porque Stripe no está configurado en este entorno: sustituye
// al webhook `checkout.session.completed` para poder probar el flujo de
// compra de principio a fin sin cuenta de Stripe real (ver
// src/server/payments/index.ts).
export default async function SimulateCheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string; course_id?: string; amount_cents?: string }>;
}) {
  const { session_id, course_id, amount_cents } = await searchParams;
  if (!session_id || !course_id) redirect("/courses");

  const result = await confirmSimulatedCheckout(
    course_id,
    session_id,
    Number(amount_cents ?? 0)
  );

  if (result.error) {
    redirect(`/courses?checkout=error`);
  }

  redirect(`/learn/${course_id}?checkout=success`);
}
