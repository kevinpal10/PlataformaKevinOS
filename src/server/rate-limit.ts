import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// SPEC #6 Seguridad: "máximo 5 intentos de login por email cada 15 minutos"
// y #4 Flujo 1: "Reenviar email, limitado a 3 envíos por hora y por cuenta".
export async function checkRateLimit(
  key: string,
  action: string,
  maxAttempts: number,
  windowMinutes: number
): Promise<{ allowed: boolean; remaining: number }> {
  const admin = createAdminClient();
  const since = new Date(Date.now() - windowMinutes * 60 * 1000).toISOString();

  const { count } = await admin
    .from("auth_rate_limits")
    .select("id", { count: "exact", head: true })
    .eq("key", key.toLowerCase())
    .eq("action", action)
    .gte("created_at", since);

  const used = count ?? 0;
  return { allowed: used < maxAttempts, remaining: Math.max(0, maxAttempts - used) };
}

export async function recordAttempt(key: string, action: string): Promise<void> {
  const admin = createAdminClient();
  await admin.from("auth_rate_limits").insert({ key: key.toLowerCase(), action });
}
