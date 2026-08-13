"use server";

import { redirect } from "next/navigation";
import type { ZodError } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit, recordAttempt } from "@/server/rate-limit";
import { appUrl } from "@/config/env";
import { signUpSchema, signInSchema, type SignUpInput, type SignInInput } from "@/lib/validation/auth";

export interface ActionResult {
  error?: string;
  fieldErrors?: Record<string, string>;
}

// SPEC #4 Flujo 1 happy path 1-3.
export async function signUp(input: SignUpInput): Promise<ActionResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) {
    return { fieldErrors: flattenZod(parsed.error) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName, role: parsed.data.role },
      emailRedirectTo: `${appUrl}/auth/callback`,
    },
  });

  if (error) {
    return { error: error.message };
  }

  // Supabase devuelve un usuario con `identities: []` cuando el email ya
  // tiene cuenta confirmada (SPEC: "Este email ya tiene cuenta").
  if (data.user && data.user.identities && data.user.identities.length === 0) {
    return { error: "Este email ya tiene cuenta. Inicia sesión en su lugar." };
  }

  return {};
}

export async function signIn(input: SignInInput): Promise<ActionResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) {
    return { fieldErrors: flattenZod(parsed.error) };
  }

  const { allowed } = await checkRateLimit(parsed.data.email, "login", 5, 15);
  if (!allowed) {
    return { error: "Demasiados intentos. Inténtalo de nuevo en unos minutos." };
  }
  await recordAttempt(parsed.data.email, "login");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: "Email o contraseña incorrectos." };
  }

  return {};
}

export async function signInWithGoogle(): Promise<{ url?: string; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${appUrl}/auth/callback` },
  });

  if (error) return { error: error.message };
  return { url: data.url };
}

export async function resendVerificationEmail(email: string): Promise<ActionResult> {
  const { allowed } = await checkRateLimit(email, "resend_verification", 3, 60);
  if (!allowed) {
    return { error: "Has alcanzado el límite de 3 reenvíos por hora. Inténtalo más tarde." };
  }
  await recordAttempt(email, "resend_verification");

  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: `${appUrl}/auth/callback` },
  });

  if (error) return { error: error.message };
  return {};
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// SPEC #3 Módulo 1: "puede solicitar el cambio de student a instructor...
// el cambio es inmediato y no requiere aprobación manual".
export async function becomeInstructor(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Debes iniciar sesión." };

  const { error } = await supabase
    .from("profiles")
    .update({ role: "instructor" })
    .eq("id", user.id);

  if (error) return { error: error.message };
  return {};
}

function flattenZod(error: ZodError) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}
