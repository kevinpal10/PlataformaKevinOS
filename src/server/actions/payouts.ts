"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/server/queries/auth";
import { createConnectOnboardingLink } from "@/server/payments";
import type { ActionResult } from "@/server/actions/auth";

export interface ConnectOnboardingResult extends ActionResult {
  url?: string;
}

export async function startPayoutsOnboarding(): Promise<ConnectOnboardingResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Debes iniciar sesión." };

  const result = await createConnectOnboardingLink(user.id, user.profile.stripe_account_id);

  if ("pendingConfiguration" in result) {
    return {
      error:
        "Stripe Connect no está configurado en este entorno todavía. Añade STRIPE_SECRET_KEY para habilitar los cobros.",
    };
  }

  const supabase = await createClient();
  await supabase.from("profiles").update({ stripe_account_id: result.accountId }).eq("id", user.id);

  return { url: result.url };
}
