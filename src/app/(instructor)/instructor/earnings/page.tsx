import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/queries/auth";
import { getInstructorOverview } from "@/server/queries/instructor";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPriceCents } from "@/lib/format";
import { platformFeePercent } from "@/config/env";
import { ConnectPayoutsButton } from "./connect-payouts-button";

export const metadata: Metadata = { title: "Ingresos" };

// SPEC #4 Flujo 5: "El instructor ve en /instructor/earnings las ventas
// netas..."; SPEC #3 Módulo 8: comisión de plataforma del 10%.
export default async function EarningsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/instructor/earnings");

  const overview = await getInstructorOverview(user.id);

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Ingresos</h1>

      {!user.profile.stripe_account_id && (
        <Card className="mt-6 border-amber-500/40 bg-amber-500/5">
          <CardHeader>
            <CardTitle className="text-base">Configura tus cobros</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Conecta una cuenta de Stripe Connect para poder recibir los pagos de tus cursos.
              Hasta entonces tus ingresos quedan pendientes de configuración.
            </p>
            <ConnectPayoutsButton />
          </CardContent>
        </Card>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-normal text-muted-foreground">
              Ingresos brutos totales
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {formatPriceCents(overview.totalGrossCents)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-normal text-muted-foreground">
              Comisión de plataforma ({platformFeePercent}%)
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {formatPriceCents(overview.totalGrossCents - overview.totalNetCents)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-normal text-muted-foreground">
              Ingresos netos totales
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {formatPriceCents(overview.totalNetCents)}
          </CardContent>
        </Card>
      </div>

      <p className="mt-4 text-xs text-muted-foreground">
        Los ingresos ya descuentan las compras reembolsadas: solo se contabilizan las matrículas
        con estado activo.
      </p>
    </div>
  );
}
