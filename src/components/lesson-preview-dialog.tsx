"use client";

import { useState } from "react";
import { PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getLessonPlaybackUrl } from "@/server/actions/video";

export function LessonPreviewDialog({ lessonId, title }: { lessonId: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="gap-1 text-primary"
        onClick={async () => {
          setOpen(true);
          setError(null);
          const result = await getLessonPlaybackUrl(lessonId);
          if (result.error) setError(result.error);
          else setUrl(result.url ?? null);
        }}
      >
        <PlayCircle className="h-4 w-4" aria-hidden />
        Vista previa
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          {error && <p className="text-sm text-destructive">{error}</p>}
          {url && <video src={url} controls autoPlay className="w-full rounded-md" />}
        </DialogContent>
      </Dialog>
    </>
  );
}
