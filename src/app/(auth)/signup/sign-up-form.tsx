"use client";

import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { signUp, signInWithGoogle, resendVerificationEmail } from "@/server/actions/auth";
import { passwordSchema } from "@/lib/validation/auth";
import { cn } from "@/lib/utils";

type Role = "student" | "instructor";

export function SignUpForm({ initialRole }: { initialRole: Role }) {
  const [role, setRole] = useState<Role>(initialRole);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const passwordCheck = useMemo(() => passwordSchema.safeParse(password), [password]);
  const canSubmit =
    email.length > 3 && fullName.trim().length >= 2 && passwordCheck.success && !pending;

  if (sentTo) {
    return <VerifyEmailNotice email={sentTo} />;
  }

  return (
    <form
      className="mt-6 space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await signUp({ email, password, fullName, role });
          if (result.error) {
            setError(result.error);
            return;
          }
          if (result.fieldErrors) {
            setError(Object.values(result.fieldErrors)[0]);
            return;
          }
          setSentTo(email);
        });
      }}
    >
      <div>
        <span className="text-sm font-medium">Quiero...</span>
        <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Rol">
          <RoleOption
            label="Aprender"
            description="Comprar y ver cursos"
            selected={role === "student"}
            onSelect={() => setRole("student")}
          />
          <RoleOption
            label="Enseñar"
            description="Crear y vender cursos"
            selected={role === "instructor"}
            onSelect={() => setRole("instructor")}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="fullName">Nombre</Label>
        <Input
          id="fullName"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          autoComplete="name"
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Contraseña</Label>
        <Input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          aria-describedby="password-requirement"
          required
        />
        <p
          id="password-requirement"
          className={cn(
            "text-xs",
            password.length === 0
              ? "text-muted-foreground"
              : passwordCheck.success
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-destructive"
          )}
        >
          Mínimo 8 caracteres y al menos 1 dígito.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" className="w-full" disabled={!canSubmit}>
        {pending ? "Creando cuenta…" : "Crear cuenta"}
      </Button>

      <div className="relative py-1 text-center text-xs text-muted-foreground">
        <span className="bg-background px-2">o</span>
      </div>

      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={pending}
        onClick={() => {
          startTransition(async () => {
            const result = await signInWithGoogle();
            if (result.url) window.location.href = result.url;
            else setError(result.error ?? "No se pudo continuar con Google.");
          });
        }}
      >
        Continuar con Google
      </Button>
    </form>
  );
}

function RoleOption({
  label,
  description,
  selected,
  onSelect,
}: {
  label: string;
  description: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "rounded-lg border p-3 text-left transition-colors",
        selected ? "border-primary bg-primary/5" : "border-input hover:bg-accent"
      )}
    >
      <span className="block text-sm font-medium">{label}</span>
      <span className="block text-xs text-muted-foreground">{description}</span>
    </button>
  );
}

function VerifyEmailNotice({ email }: { email: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="mt-8 space-y-4 text-center">
      <h2 className="text-xl font-semibold">Revisa tu correo</h2>
      <p className="text-sm text-muted-foreground">
        Hemos enviado un enlace de verificación a <strong>{email}</strong>. Válido durante 24
        horas.
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() => {
          setMessage(null);
          startTransition(async () => {
            const result = await resendVerificationEmail(email);
            setMessage(result.error ?? "Hemos reenviado el email de verificación.");
          });
        }}
      >
        {pending ? "Enviando…" : "Reenviar email"}
      </Button>
      {message && <p className="text-sm text-muted-foreground">{message}</p>}
    </div>
  );
}
