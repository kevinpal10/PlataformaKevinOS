"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { publishCourse, unpublishCourse } from "@/server/actions/courses";

const STATUS_LABEL: Record<string, string> = {
  draft: "Borrador",
  pending_review: "En revisión",
  published: "Publicado",
  rejected: "Rechazado",
  archived: "Archivado",
};

export function PublishPanel({ courseId, status }: { courseId: string; status: string }) {
  const [missing, setMissing] = useState<string[] | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <div className="mt-3 flex items-center gap-3">
      <Badge variant={status === "published" ? "default" : "secondary"}>
        {STATUS_LABEL[status] ?? status}
      </Badge>

      {status === "published" ? (
        <Button
          size="sm"
          variant="outline"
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
      ) : (
        <Button
          size="sm"
          disabled={pending}
          onClick={() => {
            setMissing(null);
            startTransition(async () => {
              const result = await publishCourse(courseId);
              if (result.missing) setMissing(result.missing);
              else if (result.error) setMissing([result.error]);
              else router.refresh();
            });
          }}
        >
          {pending ? "Comprobando…" : "Publicar"}
        </Button>
      )}

      {missing && missing.length > 0 && (
        <Alert variant="destructive" className="max-w-md">
          <AlertTitle>No se puede publicar todavía</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4">
              {missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
