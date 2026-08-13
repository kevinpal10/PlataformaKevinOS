import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/queries/auth";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Tu perfil" };

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/profile");

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Tu perfil</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Edita tu información pública y tus preferencias de notificaciones.
      </p>
      <ProfileForm user={user} />
    </div>
  );
}
