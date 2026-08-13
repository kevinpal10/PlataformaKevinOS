import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

// Cliente con `service_role`: ignora RLS por completo. SOLO se usa dentro de
// webhooks (Stripe/Mux) y Server Actions muy concretas (inscripción,
// certificados, URLs firmadas) que ya han verificado permisos a mano. Nunca
// se importa en un componente de cliente ("server-only" lo garantiza en build).
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY. Configura tu proyecto Supabase en .env.local."
    );
  }

  return createSupabaseClient<Database>(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
