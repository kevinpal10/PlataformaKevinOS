import Link from "next/link";
import { getCurrentUser } from "@/server/queries/auth";
import { buttonVariants } from "@/components/ui/button";
import { UserMenu } from "@/components/user-menu";

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Cursos<span className="text-primary">Online</span>
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-6 text-sm md:flex">
          <Link href="/courses" className="text-muted-foreground hover:text-foreground">
            Explorar cursos
          </Link>
          {user?.profile.role === "instructor" || user?.profile.role === "admin" ? (
            <Link href="/instructor" className="text-muted-foreground hover:text-foreground">
              Panel de instructor
            </Link>
          ) : null}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <UserMenu
              name={user.profile.full_name ?? user.email ?? "Cuenta"}
              avatarUrl={user.profile.avatar_url}
              role={user.profile.role}
            />
          ) : (
            <>
              <Link href="/login" className={buttonVariants({ variant: "ghost" })}>
                Iniciar sesión
              </Link>
              <Link href="/signup" className={buttonVariants()}>
                Crear cuenta
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
