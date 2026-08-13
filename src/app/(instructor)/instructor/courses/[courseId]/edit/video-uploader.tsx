"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  requestVideoUpload,
  completeSimulatedUpload,
  markUploadFailed,
} from "@/server/actions/video";
import { ALLOWED_VIDEO_MIME_TYPES, MAX_VIDEO_SIZE_BYTES } from "@/lib/validation/courses";

type LessonStatus = "draft" | "processing" | "ready" | "upload_failed";

export function VideoUploader({
  courseId,
  lessonId,
  status,
  onStatusChange,
}: {
  courseId: string;
  lessonId: string;
  status: string;
  onStatusChange: (status: LessonStatus, durationSeconds?: number) => void;
}) {
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const lastFile = useRef<File | null>(null);

  async function handleFile(file: File) {
    setError(null);

    // SPEC #4 Flujo 2: rechazo antes de subir con el motivo concreto.
    if (!ALLOWED_VIDEO_MIME_TYPES.includes(file.type)) {
      setError("Formato no admitido. Usa MP4, MOV o WebM.");
      return;
    }
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
      setError("El vídeo no puede superar 2 GB.");
      return;
    }

    lastFile.current = file;
    setUploading(true);
    setProgress(0);
    onStatusChange("processing");

    const duration = await readVideoDuration(file).catch(() => 300);
    const upload = await requestVideoUpload(courseId, lessonId);
    if (upload.error || !upload.uploadUrl) {
      setError(upload.error ?? "No se pudo iniciar la subida.");
      setUploading(false);
      await markUploadFailed(courseId, lessonId);
      onStatusChange("upload_failed");
      return;
    }

    if (upload.simulated) {
      // Sin Mux configurado: simula el progreso para poder probar el flujo.
      await simulateProgress(setProgress);
      await completeSimulatedUpload(courseId, lessonId, duration);
      setUploading(false);
      onStatusChange("ready", duration);
      return;
    }

    try {
      await putWithProgress(upload.uploadUrl, file, setProgress);
      // El estado pasa a "ready" cuando llega el webhook de Mux
      // (asset.ready); mientras tanto se muestra "Procesando".
      setUploading(false);
      onStatusChange("processing");
    } catch {
      setUploading(false);
      setError("Fallo de red durante la subida.");
      await markUploadFailed(courseId, lessonId);
      onStatusChange("upload_failed");
    }
  }

  return (
    <div className="mt-2 space-y-2">
      <input
        ref={fileInput}
        type="file"
        accept="video/mp4,video/quicktime,video/webm"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
        }}
      />
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => fileInput.current?.click()}
          disabled={uploading}
        >
          {status === "ready" ? "Reemplazar vídeo" : "Subir vídeo"}
        </Button>
        {status === "upload_failed" && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => lastFile.current && handleFile(lastFile.current)}
          >
            Reintentar
          </Button>
        )}
      </div>
      {uploading && (
        <div className="max-w-xs">
          <Progress value={progress} aria-label="Progreso de subida del vídeo" />
          <p className="mt-1 text-xs text-muted-foreground">{progress}%</p>
        </div>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

function simulateProgress(setProgress: (n: number) => void): Promise<void> {
  return new Promise((resolve) => {
    let value = 0;
    const interval = setInterval(() => {
      value = Math.min(100, value + Math.round(10 + Math.random() * 20));
      setProgress(value);
      if (value >= 100) {
        clearInterval(interval);
        resolve();
      }
    }, 150);
  });
}

function putWithProgress(
  url: string,
  file: File,
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url, true);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject());
    xhr.onerror = () => reject();
    xhr.send(file);
  });
}

function readVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(video.src);
      resolve(video.duration);
    };
    video.onerror = () => reject(new Error("no-duration"));
    video.src = URL.createObjectURL(file);
  });
}
