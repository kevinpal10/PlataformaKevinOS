"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getEnrollmentBySession } from "@/server/actions/checkout-status";

const POLL_INTERVAL_MS = 3000;
const MAX_WAIT_MS = 60000;

export function PollingConfirmation({ sessionId }: { sessionId: string }) {
  const [timedOut, setTimedOut] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const start = Date.now();
    const interval = setInterval(async () => {
      const enrollment = await getEnrollmentBySession(sessionId);
      if (enrollment) {
        clearInterval(interval);
        router.push(`/learn/${enrollment.courseId}?checkout=success`);
        return;
      }
      if (Date.now() - start > MAX_WAIT_MS) {
        clearInterval(interval);
        setTimedOut(true);
      }
    }, POLL_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [sessionId, router]);

  if (timedOut) {
    return (
      <>
        <h1 className="text-xl font-semibold">Tu acceso llegará por email</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Estamos confirmando tu pago. En cuanto termine recibirás un email con acceso directo al
          curso.
        </p>
      </>
    );
  }

  return (
    <>
      <div
        className="h-8 w-8 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent"
        role="status"
        aria-label="Confirmando tu pago"
      />
      <h1 className="mt-4 text-xl font-semibold">Confirmando tu pago…</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Esto no debería tardar más de un minuto.
      </p>
    </>
  );
}
