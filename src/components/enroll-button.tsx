"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { startCheckout } from "@/server/actions/enrollments";
import { formatPriceCents } from "@/lib/format";

export function EnrollButton({
  courseId,
  priceCents,
  isLoggedIn,
  isEnrolled,
}: {
  courseId: string;
  priceCents: number;
  isLoggedIn: boolean;
  isEnrolled: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (isEnrolled) {
    return (
      <Link href={`/learn/${courseId}`} className={buttonVariants({ size: "lg", className: "w-full" })}>
        Ir al curso
      </Link>
    );
  }

  if (!isLoggedIn) {
    return (
      <Link
        href={`/login?next=/courses`}
        className={buttonVariants({ size: "lg", className: "w-full" })}
      >
        {priceCents === 0 ? "Inicia sesión para inscribirte" : "Inicia sesión para comprar"}
      </Link>
    );
  }

  return (
    <div className="space-y-2">
      <Button
        size="lg"
        className="w-full"
        disabled={pending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await startCheckout(courseId);
            if (result.error) {
              setError(result.error);
              return;
            }
            if (result.redirectUrl) window.location.href = result.redirectUrl;
          });
        }}
      >
        {pending
          ? "Procesando…"
          : priceCents === 0
            ? "Inscribirme gratis"
            : `Comprar por ${formatPriceCents(priceCents)}`}
      </Button>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
