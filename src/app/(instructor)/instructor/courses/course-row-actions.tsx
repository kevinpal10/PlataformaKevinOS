"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  archiveCourse,
  unpublishCourse,
  deleteCourse,
  publishCourse,
} from "@/server/actions/courses";

export function CourseRowActions({ courseId, status }: { courseId: string; status: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <div className="flex gap-2">
        <Link
          href={`/instructor/courses/${courseId}/edit`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Editar
        </Link>

        {status === "draft" && (
          <Button
            size="sm"
            disabled={pending}
            onClick={() => {
              setError(null);
              startTransition(async () => {
                const result = await publishCourse(courseId);
                if (result.error) setError(result.missing?.[0] ?? result.error);
                router.refresh();
              });
            }}
          >
            Publicar
          </Button>
        )}

        {status === "published" && (
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() => {
              startTransition(async () => {
                await unpublishCourse(courseId);
                router.refresh();
              });
            }}
          >
            Despublicar
          </Button>
        )}

        {status !== "archived" && (
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              setError(null);
              startTransition(async () => {
                const result = await deleteCourse(courseId);
                if (result.error) setError(result.error);
                router.refresh();
              });
            }}
          >
            Eliminar
          </Button>
        )}

        {status !== "archived" && (
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              startTransition(async () => {
                await archiveCourse(courseId);
                router.refresh();
              });
            }}
          >
            Archivar
          </Button>
        )}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
