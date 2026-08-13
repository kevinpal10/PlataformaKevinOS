"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createCourse } from "@/server/actions/courses";

const LEVELS = [
  { value: "beginner", label: "Principiante" },
  { value: "intermediate", label: "Intermedio" },
  { value: "advanced", label: "Avanzado" },
];

export function NewCourseForm({
  categories,
}: {
  categories: { id: string; name: string }[];
}) {
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [level, setLevel] = useState<string>("beginner");
  const [price, setPrice] = useState("0");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const categoryItems = categories.map((c) => ({ value: c.id, label: c.name }));

  return (
    <form
      className="mt-6 space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        const priceCents = Math.round(Number(price) * 100);
        startTransition(async () => {
          const result = await createCourse({
            title,
            subtitle: subtitle || null,
            categoryId,
            level: level as "beginner" | "intermediate" | "advanced",
            priceCents,
          });
          if (result.error) {
            setError(result.error);
            return;
          }
          router.push(`/instructor/courses/${result.courseId}/edit`);
        });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="title">Título</Label>
        <Input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          minLength={5}
          maxLength={80}
          required
        />
        <p className="text-xs text-muted-foreground">{title.length}/80 · mínimo 5 caracteres</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="subtitle">Descripción corta</Label>
        <Textarea
          id="subtitle"
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          maxLength={160}
          rows={2}
        />
        <p className="text-xs text-muted-foreground">{subtitle.length}/160</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="category">Categoría</Label>
          <Select
            items={categoryItems}
            value={categoryId}
            onValueChange={(v) => setCategoryId(v ?? "")}
            required
          >
            <SelectTrigger id="category" aria-label="Categoría">
              <SelectValue placeholder="Selecciona" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="level">Nivel</Label>
          <Select items={LEVELS} value={level} onValueChange={(v) => setLevel(v ?? "beginner")}>
            <SelectTrigger id="level" aria-label="Nivel">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LEVELS.map((l) => (
                <SelectItem key={l.value} value={l.value}>
                  {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="price">Precio (EUR)</Label>
        <Input
          id="price"
          type="number"
          min={0}
          max={999}
          step="0.01"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">0 para curso gratuito. Máximo 999 €.</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" disabled={pending || !categoryId}>
        {pending ? "Creando…" : "Crear curso"}
      </Button>
    </form>
  );
}
