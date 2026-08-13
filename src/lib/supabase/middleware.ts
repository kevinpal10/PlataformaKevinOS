import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";

const STUDENT_ROUTES = ["/dashboard", "/learn", "/purchases", "/profile"];
const INSTRUCTOR_ROUTES = ["/instructor"];

// SPEC #5 "Servicio de Autorización": valida el JWT de Supabase en cada
// petición a rutas privadas y refresca la cookie de sesión. El rol se lee
// del app_metadata del JWT (replicado por trigger), nunca del cliente.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  const isStudentRoute = STUDENT_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
  const isInstructorRoute = INSTRUCTOR_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  if (!user && (isStudentRoute || isInstructorRoute)) {
    const redirectUrl = new URL("/login", request.url);
    redirectUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  if (user && isInstructorRoute) {
    const role = user.app_metadata?.role;
    if (role !== "instructor" && role !== "admin") {
      // SPEC #3 Módulo 1: "impide que un usuario acceda a rutas de
      // instructor (/instructor/*) si su rol no es instructor, devolviendo
      // redirección a /dashboard".
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return response;
}
