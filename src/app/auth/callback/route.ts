import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Recibe el enlace de verificación de email (válido 24 h) y el callback de
// OAuth (Google). Intercambia el `code` por una sesión y redirige según el
// rol (SPEC #4 Flujo 1, paso 4).
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      const role = data.user?.app_metadata?.role ?? data.user?.user_metadata?.role;
      const destination = next ?? (role === "instructor" ? "/instructor" : "/dashboard");
      return NextResponse.redirect(`${origin}${destination}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=verification_failed`);
}
