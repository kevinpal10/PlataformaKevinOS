import { redirect } from "next/navigation";
import { getEnrollmentBySession } from "@/server/actions/checkout-status";
import { PollingConfirmation } from "./polling-confirmation";

// SPEC #4 Flujo 3 "Cuando algo falla": "Webhook retrasado: la página de
// éxito muestra 'Confirmando tu pago…' y consulta el estado cada 3 segundos
// durante un máximo de 60 s".
export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id } = await searchParams;
  if (!session_id) redirect("/courses");

  const enrollment = await getEnrollmentBySession(session_id);
  if (enrollment) redirect(`/learn/${enrollment.courseId}?checkout=success`);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <PollingConfirmation sessionId={session_id} />
    </div>
  );
}
