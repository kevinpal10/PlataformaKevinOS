import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";

// Cliente para componentes de cliente ("use client"). Usa siempre la clave
// pública (anon); nunca importar service_role aquí (SPEC #6 Seguridad).
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
