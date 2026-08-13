import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type CurrentUser = {
  id: string;
  email: string | undefined;
  emailVerified: boolean;
  profile: Database["public"]["Tables"]["profiles"]["Row"];
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile) return null;
  return {
    id: user.id,
    email: user.email,
    // SPEC #3 Módulo 1: el usuario debe verificar el email antes de comprar
    // o publicar cursos.
    emailVerified: Boolean(user.email_confirmed_at),
    profile,
  };
}
