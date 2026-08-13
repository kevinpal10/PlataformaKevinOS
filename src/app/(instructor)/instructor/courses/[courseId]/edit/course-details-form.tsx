"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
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
import { updateCourseDetails, uploadCourseThumbnail } from "@/server/actions/courses";
import { MIN_DESCRIPTION_LENGTH } from "@/lib/validation/courses";
import type { CourseEditData } from "@/server/queries/courses";

const LEVELS = [
  { value: "beginner", label: "Principiante" },
  { value: "intermediate", label: "Intermedio" },
  { value: "advanced", label: "Avanzado" },
];

export function CourseDetailsForm({
  courseId,
  course,
  categories,
}: {
  courseId: string;
  course: CourseEditData["course"];
  categories: { id: string; name: string }[];
}) {
  const [title, setTitle] = useState(course.title);
  const [subtitle, setSubtitle] = useState(course.subtitle ?? "");
  const [descriptionMd, setDescriptionMd] = useState(course.description_md ?? "");
  const [categoryId, setCategoryId] = useState(course.category_id ?? "");
  const [level, setLevel] = useState(course.level ?? "beginner");
  const [price, setPrice] = useState(String(course.price_cents / 100));
  const [thumbnailUrl, setThumbnailUrl] = useState(course.thumbnail_url);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const categoryItems = categories.map((c) => ({ value: c.id, label: c.name }));

  return (
    <div className="max-w-2xl space-y-8">
      <section>
        <Label>Portada</Label>
        <div className="mt-2 flex items-start gap-4">
          <div className="relative h-28 w-48 shrink-0 overflow-hidden rounded-md bg-muted">
            {thumbnailUrl && (
              <Image src={thumbnailUrl} alt="" fill className="object-cover" sizes="192px" />
            )}
          </div>
          <div>
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const img = new window.Image();
                const objectUrl = URL.createObjectURL(file);
                img.onload = () => {
                  const formData = new FormData();
                  formData.set("file", file);
                  formData.set("width", String(img.naturalWidth));
                  formData.set("height", String(img.naturalHeight));
                  startTransition(async () => {
                    const result = await uploadCourseThumbnail(courseId, formData);
                    if (result.error) setError(result.error);
                    else {
                      setThumbnailUrl(objectUrl);
                      setMessage("Portada actualizada.");
                    }
                  });
                };
                img.src = objectUrl;
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInput.current?.click()}
              disabled={pending}
            >
              Subir portada
            </Button>
            <p className="mt-1 text-xs text-muted-foreground">
              Mín. 1280×720px. JPG, PNG o WebP. Máx. 5 MB.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="title">Título</Label>
          <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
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
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Descripción larga</Label>
          <Textarea
            id="description"
            value={descriptionMd}
            onChange={(e) => setDescriptionMd(e.target.value)}
            rows={8}
          />
          <p
            className={
              descriptionMd.length >= MIN_DESCRIPTION_LENGTH
                ? "text-xs text-emerald-600 dark:text-emerald-400"
                : "text-xs text-muted-foreground"
            }
          >
            {descriptionMd.length}/{MIN_DESCRIPTION_LENGTH} caracteres mínimos para poder publicar
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="category">Categoría</Label>
            <Select
              items={categoryItems}
              value={categoryId}
              onValueChange={(v) => setCategoryId(v ?? "")}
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
            className="max-w-40"
          />
        </div>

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

        <Button
          type="button"
          disabled={pending}
          onClick={() => {
            setError(null);
            setMessage(null);
            startTransition(async () => {
              const result = await updateCourseDetails(courseId, {
                title,
                subtitle: subtitle || null,
                descriptionMd,
                categoryId: categoryId || undefined,
                level: level as "beginner" | "intermediate" | "advanced",
                priceCents: Math.round(Number(price) * 100),
              });
              if (result.error) setError(result.error);
              else setMessage("Cambios guardados.");
            });
          }}
        >
          Guardar cambios
        </Button>
      </section>
    </div>
  );
}
