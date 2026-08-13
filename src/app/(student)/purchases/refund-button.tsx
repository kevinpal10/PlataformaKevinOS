"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getRefundEligibility, requestRefund } from "@/server/actions/enrollments";

// SPEC #3 Módulo 5 / #2 caso 3: "el botón de reembolso solo está disponible
// si han pasado menos de 14 días desde la compra y el progreso del curso es
// inferior al 30%; en caso contrario aparece deshabilitado con el motivo."
export function RefundButton({ enrollmentId }: { enrollmentId: string }) {
  const [eligibility, setEligibility] = useState<{ eligible: boolean; reason?: string } | null>(
    null
  );
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  useEffect(() => {
    getRefundEligibility(enrollmentId).then(setEligibility);
  }, [enrollmentId]);

  if (!eligibility) return null;

  return (
    <div className="text-right">
      <Button
        size="sm"
        variant="outline"
        disabled={!eligibility.eligible || pending}
        title={eligibility.reason}
        onClick={() => {
          startTransition(async () => {
            await requestRefund(enrollmentId);
            router.refresh();
          });
        }}
      >
        {pending ? "Procesando…" : "Solicitar reembolso"}
      </Button>
      {!eligibility.eligible && (
        <p className="mt-1 max-w-40 text-xs text-muted-foreground">{eligibility.reason}</p>
      )}
    </div>
  );
}
