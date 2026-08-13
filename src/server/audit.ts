import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// SPEC #6 Observabilidad: "Se registran eventos de negocio auditables:
// creación de curso, publicación, compra, reembolso y cambio de rol, con
// actor, fecha y recurso afectado." La tabla audit_log no tiene policies
// para `authenticated`, así que se escribe con `service_role`.
export async function logAudit(
  actorId: string | null,
  action: string,
  resourceType: string,
  resourceId?: string,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  const admin = createAdminClient();
  await admin.from("audit_log").insert({
    actor_id: actorId,
    action,
    resource_type: resourceType,
    resource_id: resourceId,
    metadata,
  });
}
