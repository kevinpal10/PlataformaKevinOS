import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/types/database";

// Cliente para Server Components / Server Actions / Route Handlers. Respeta
// RLS con la sesión del usuario actual (SPEC #5: la lógica de negocio se
// ejecuta en servidor, nunca con service_role desde el cliente).
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // set() puede lanzar si se llama desde un Server Component sin
            // response mutable; el middleware ya refresca la sesión.
          }
        },
      },
    }
  );
}
