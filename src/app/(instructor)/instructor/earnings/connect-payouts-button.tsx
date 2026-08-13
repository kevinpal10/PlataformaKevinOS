"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { startPayoutsOnboarding } from "@/server/actions/payouts";

export function ConnectPayoutsButton() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div>
      <Button
        type="button"
        disabled={pending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await startPayoutsOnboarding();
            if (result.url) window.location.href = result.url;
            else setError(result.error ?? "No se pudo iniciar la configuración.");
          });
        }}
      >
        {pending ? "Redirigiendo…" : "Conectar cuenta de Stripe"}
      </Button>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}
