"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  updateProfile,
  uploadAvatar,
  updateNotificationPrefs,
} from "@/server/actions/profile";
import { becomeInstructor } from "@/server/actions/auth";
import type { CurrentUser } from "@/server/queries/auth";
import type { NotificationPrefs } from "@/types/database";

const NOTIFICATION_LABELS: Record<keyof NotificationPrefs, string> = {
  purchase_confirmation: "Confirmación de compra",
  new_enrollment: "Nueva inscripción a tu curso",
  new_review: "Nueva valoración",
  new_question: "Nueva pregunta de un estudiante",
  new_lesson: "Nuevas lecciones en cursos comprados",
};

export function ProfileForm({ user }: { user: CurrentUser }) {
  const [fullName, setFullName] = useState(user.profile.full_name ?? "");
  const [bio, setBio] = useState(user.profile.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState(user.profile.avatar_url);
  const [prefs, setPrefs] = useState<NotificationPrefs>(user.profile.notification_prefs);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const router = useRouter();

  return (
    <div className="mt-8 space-y-10">
      <section>
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16">
            <AvatarImage src={avatarUrl ?? undefined} alt="" />
            <AvatarFallback>{(fullName || "U").slice(0, 1).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div>
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const formData = new FormData();
                formData.set("file", file);
                startTransition(async () => {
                  const result = await uploadAvatar(formData);
                  if (result.error) setError(result.error);
                  else {
                    setAvatarUrl(URL.createObjectURL(file));
                    setMessage("Avatar actualizado.");
                  }
                });
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInput.current?.click()}
              disabled={pending}
            >
              Cambiar avatar
            </Button>
            <p className="mt-1 text-xs text-muted-foreground">JPG, PNG o WebP. Máx. 2 MB.</p>
          </div>
        </div>
      </section>

      <Separator />

      <section
        className="space-y-4"
        aria-label="Datos del perfil"
        onSubmit={(e) => e.preventDefault()}
      >
        <div className="space-y-2">
          <Label htmlFor="fullName">Nombre público</Label>
          <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="bio">Biografía</Label>
          <Textarea
            id="bio"
            value={bio}
            maxLength={500}
            rows={4}
            onChange={(e) => setBio(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">{bio.length}/500</p>
        </div>
        <Button
          type="button"
          disabled={pending}
          onClick={() => {
            setError(null);
            setMessage(null);
            startTransition(async () => {
              const result = await updateProfile({ fullName, bio });
              if (result.error) setError(result.error);
              else setMessage("Perfil actualizado.");
            });
          }}
        >
          Guardar cambios
        </Button>
      </section>

      <Separator />

      <section>
        <h2 className="text-lg font-medium">Rol de instructor</h2>
        {user.profile.role === "student" ? (
          <>
            <p className="mt-1 text-sm text-muted-foreground">
              Pasa a instructor para crear y vender tus propios cursos. El cambio es inmediato.
            </p>
            <Button
              type="button"
              className="mt-3"
              variant="secondary"
              disabled={pending}
              onClick={() => {
                startTransition(async () => {
                  const result = await becomeInstructor();
                  if (result.error) setError(result.error);
                  else {
                    setMessage("Ahora eres instructor.");
                    router.refresh();
                  }
                });
              }}
            >
              Convertirme en instructor
            </Button>
          </>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">
            Ya tienes permisos de instructor, además de tu cuenta de estudiante.
          </p>
        )}
      </section>

      <Separator />

      <section>
        <h2 className="text-lg font-medium">Notificaciones por email</h2>
        <div className="mt-3 space-y-3">
          {(Object.keys(NOTIFICATION_LABELS) as (keyof NotificationPrefs)[]).map((key) => (
            <label key={key} className="flex items-center justify-between gap-4 text-sm">
              <span>{NOTIFICATION_LABELS[key]}</span>
              <input
                type="checkbox"
                aria-label={NOTIFICATION_LABELS[key]}
                checked={prefs[key]}
                onChange={(e) => {
                  const next = { ...prefs, [key]: e.target.checked };
                  setPrefs(next);
                  startTransition(async () => {
                    await updateNotificationPrefs(next);
                  });
                }}
              />
            </label>
          ))}
        </div>
      </section>

      {message && (
        <Alert>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
