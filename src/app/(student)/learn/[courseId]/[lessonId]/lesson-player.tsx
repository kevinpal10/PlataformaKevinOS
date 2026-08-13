"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Circle, PartyPopper } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getLessonPlaybackUrl } from "@/server/actions/video";
import { saveProgress, setLessonCompleted, addLessonNote } from "@/server/actions/progress";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { LearnSection } from "@/server/queries/learn";

const SAVE_INTERVAL_MS = 10_000; // SPEC #3 Módulo 6: guarda la posición cada 10s.
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const SPEED_ITEMS = SPEEDS.map((s) => ({ value: String(s), label: `${s}x` }));
const PENDING_KEY = "cursos:pending-progress";

type Note = { id: string; timestamp_seconds: number; body: string; created_at: string };

// Render this component with `key={currentLessonId}` from the parent so it
// fully remounts on lesson change: local state then starts fresh from props
// instead of needing effects to reset it manually.
export function LessonPlayer({
  courseId,
  courseTitle,
  enrollmentId,
  sections,
  currentLessonId,
  progressPercent,
  initialNotes,
}: {
  courseId: string;
  courseTitle: string;
  enrollmentId: string | null;
  sections: LearnSection[];
  currentLessonId: string;
  progressPercent: number;
  initialNotes: Note[];
}) {
  const router = useRouter();
  const allLessons = sections.flatMap((s) => s.lessons);
  const lesson = allLessons.find((l) => l.id === currentLessonId)!;

  const videoRef = useRef<HTMLVideoElement>(null);
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [speed, setSpeed] = useState(1);
  const [notes, setNotes] = useState(initialNotes);
  const [noteText, setNoteText] = useState("");
  const [completed, setCompleted] = useState(lesson.completed);

  useEffect(() => {
    let active = true;
    if (lesson.type === "video") {
      getLessonPlaybackUrl(lesson.id).then((result) => {
        if (!active) return;
        if (result.error) setPlaybackError(result.error);
        else {
          setPlaybackUrl(result.url ?? null);
          setExpiresAt(result.expiresAt ?? null);
        }
      });
    }
    flushPendingProgress(router);
    return () => {
      active = false;
    };
  }, [lesson.id, lesson.type, router]);

  // Renueva la URL firmada en silencio antes de que caduque, sin cortar la
  // reproducción (SPEC #4 Flujo 4).
  useEffect(() => {
    if (!expiresAt) return;
    const msUntilExpiry = expiresAt - Date.now() - 5000;
    if (msUntilExpiry <= 0) return;
    const timeout = setTimeout(async () => {
      const currentTime = videoRef.current?.currentTime ?? 0;
      const result = await getLessonPlaybackUrl(lesson.id);
      if (result.url) {
        setPlaybackUrl(result.url);
        setExpiresAt(result.expiresAt ?? null);
        requestAnimationFrame(() => {
          if (videoRef.current) videoRef.current.currentTime = currentTime;
        });
      }
    }, msUntilExpiry);
    return () => clearTimeout(timeout);
  }, [expiresAt, lesson.id]);

  async function persist(secondsWatched: number, lastPosition: number) {
    if (!enrollmentId) return;
    const result = await persistLessonProgress({
      enrollmentId,
      lessonId: lesson.id,
      secondsWatched,
      lastPosition,
      durationSeconds: lesson.duration_seconds,
    });
    if (result.completed) setCompleted(true);
  }

  useEffect(() => {
    if (!enrollmentId || lesson.type !== "video") return;
    const interval = setInterval(() => {
      const video = videoRef.current;
      if (!video || video.paused) return;
      persistLessonProgress({
        enrollmentId,
        lessonId: lesson.id,
        secondsWatched: Math.floor(video.currentTime),
        lastPosition: Math.floor(video.currentTime),
        durationSeconds: lesson.duration_seconds,
      }).then((result) => {
        if (result.completed) setCompleted(true);
      });
    }, SAVE_INTERVAL_MS);
    const onOnline = () => flushPendingProgress(router);
    window.addEventListener("online", onOnline);
    return () => {
      clearInterval(interval);
      window.removeEventListener("online", onOnline);
    };
  }, [enrollmentId, lesson.id, lesson.type, lesson.duration_seconds, router]);

  const nextLesson = allLessons[allLessons.findIndex((l) => l.id === currentLessonId) + 1];

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col lg:flex-row">
      <div className="flex-1 overflow-y-auto p-4 lg:p-8">
        <Link href={`/courses`} className="text-sm text-muted-foreground hover:underline">
          {courseTitle}
        </Link>
        <h1 className="mt-1 text-xl font-semibold">{lesson.title}</h1>

        {lesson.type === "video" && (
          <div className="mt-4">
            {playbackError && <p className="text-sm text-destructive">{playbackError}</p>}
            {playbackUrl && (
              <>
                <video
                  ref={videoRef}
                  src={playbackUrl}
                  controls
                  autoPlay={false}
                  className="aspect-video w-full rounded-lg bg-black"
                  onLoadedMetadata={() => {
                    if (videoRef.current && lesson.last_position_seconds > 0) {
                      videoRef.current.currentTime = lesson.last_position_seconds;
                    }
                  }}
                  onPause={(e) => {
                    const video = e.currentTarget;
                    persist(Math.floor(video.currentTime), Math.floor(video.currentTime));
                  }}
                  onEnded={(e) => {
                    const video = e.currentTarget;
                    persist(Math.floor(video.duration), Math.floor(video.duration));
                  }}
                />
                <div className="mt-2 flex items-center gap-2">
                  <label htmlFor="speed" className="text-sm text-muted-foreground">
                    Velocidad
                  </label>
                  <Select
                    items={SPEED_ITEMS}
                    value={String(speed)}
                    onValueChange={(v) => {
                      const value = Number(v);
                      setSpeed(value);
                      if (videoRef.current) videoRef.current.playbackRate = value;
                    }}
                  >
                    <SelectTrigger id="speed" className="w-24" aria-label="Velocidad de reproducción">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SPEEDS.map((s) => (
                        <SelectItem key={s} value={String(s)}>
                          {s}x
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
          </div>
        )}

        {lesson.type === "text" && (
          <div className="prose prose-sm mt-4 max-w-none dark:prose-invert">
            <p className="whitespace-pre-line">{lesson.content_md}</p>
          </div>
        )}

        <div className="mt-6 flex items-center gap-3">
          <Button
            type="button"
            variant={completed ? "secondary" : "default"}
            disabled={!enrollmentId}
            onClick={() => {
              const next = !completed;
              setCompleted(next);
              if (enrollmentId) {
                setLessonCompleted(courseId, enrollmentId, lesson.id, next);
              }
            }}
          >
            {completed ? "Marcada como completada" : "Marcar como completada"}
          </Button>
          {nextLesson && (
            <Link
              href={`/learn/${courseId}/${nextLesson.id}`}
              className={buttonVariants({ variant: "outline" })}
            >
              Siguiente lección
            </Link>
          )}
        </div>

        {progressPercent === 100 && (
          <div className="mt-6 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-400">
            <PartyPopper className="h-5 w-5" aria-hidden />
            ¡Enhorabuena, has completado el curso!
          </div>
        )}

        {lesson.type === "video" && (
          <section className="mt-8">
            <h2 className="text-lg font-medium">Tus notas</h2>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!enrollmentId || !noteText.trim()) return;
                const timestamp = videoRef.current?.currentTime ?? 0;
                addLessonNote(enrollmentId, lesson.id, timestamp, noteText).then(() => {
                  setNotes((prev) => [
                    ...prev,
                    {
                      id: crypto.randomUUID(),
                      timestamp_seconds: Math.round(timestamp),
                      body: noteText,
                      created_at: new Date().toISOString(),
                    },
                  ]);
                  setNoteText("");
                });
              }}
            >
              <Textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Añade una nota en el minuto actual del vídeo…"
                rows={2}
                aria-label="Nueva nota"
              />
              <Button type="submit" disabled={!enrollmentId}>
                Añadir
              </Button>
            </form>
            <ul className="mt-3 space-y-2">
              {notes
                .slice()
                .sort((a, b) => a.timestamp_seconds - b.timestamp_seconds)
                .map((note) => (
                  <li key={note.id} className="flex items-start gap-2 text-sm">
                    <button
                      type="button"
                      className="shrink-0 font-mono text-primary underline underline-offset-2"
                      onClick={() => {
                        if (videoRef.current) {
                          videoRef.current.currentTime = note.timestamp_seconds;
                          videoRef.current.play();
                        }
                      }}
                    >
                      {formatDuration(note.timestamp_seconds)}
                    </button>
                    <span>{note.body}</span>
                  </li>
                ))}
            </ul>
          </section>
        )}
      </div>

      <aside className="w-full shrink-0 border-t lg:w-80 lg:border-l lg:border-t-0">
        <div className="p-4">
          <p className="text-sm font-medium">Progreso del curso</p>
          <div className="mt-2 flex items-center gap-2">
            <Progress value={progressPercent} aria-label="Progreso del curso" />
            <span className="text-sm text-muted-foreground">{progressPercent}%</span>
          </div>
        </div>
        <nav aria-label="Temario" className="max-h-[70vh] overflow-y-auto px-2 pb-4">
          {sections.map((section) => (
            <div key={section.id} className="mb-2">
              <p className="px-2 py-1 text-xs font-semibold uppercase text-muted-foreground">
                {section.title}
              </p>
              <ul>
                {section.lessons.map((l) => (
                  <li key={l.id}>
                    <Link
                      href={`/learn/${courseId}/${l.id}`}
                      className={cn(
                        "flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent",
                        l.id === currentLessonId && "bg-accent font-medium"
                      )}
                      aria-current={l.id === currentLessonId ? "page" : undefined}
                    >
                      {l.completed ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                      )}
                      <span className="flex-1 truncate">{l.title}</span>
                      {l.duration_seconds > 0 && (
                        <Badge variant="outline" className="shrink-0 text-[10px]">
                          {formatDuration(l.duration_seconds)}
                        </Badge>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
    </div>
  );
}

interface PendingProgress {
  enrollmentId: string;
  lessonId: string;
  secondsWatched: number;
  lastPosition: number;
  durationSeconds: number;
}

// Función pura de nivel de módulo (sin closures sobre el componente) para
// que pueda llamarse tanto desde manejadores de eventos como desde efectos
// sin arrastrar problemas de memoización o de dependencias.
async function persistLessonProgress(
  params: PendingProgress
): Promise<{ ok: boolean; completed: boolean }> {
  try {
    const result = await saveProgress(
      params.enrollmentId,
      params.lessonId,
      params.secondsWatched,
      params.lastPosition,
      params.durationSeconds
    );
    if (result.error) throw new Error(result.error);
    const completed =
      params.durationSeconds > 0 && params.secondsWatched / params.durationSeconds >= 0.9;
    return { ok: true, completed };
  } catch {
    // SPEC #4 Flujo 4 "Sin conexión": se guarda en local y se sincroniza al
    // reconectar, conservando el valor mayor.
    queuePendingProgress(params);
    return { ok: false, completed: false };
  }
}

function flushPendingProgress(router: { refresh: () => void }) {
  const pending = readPendingProgress();
  if (pending.length === 0) return;
  router.refresh();
  for (const item of pending) {
    saveProgress(
      item.enrollmentId,
      item.lessonId,
      item.secondsWatched,
      item.lastPosition,
      item.durationSeconds
    ).catch(() => {});
  }
  clearPendingProgress();
}

function queuePendingProgress(item: PendingProgress) {
  const pending = readPendingProgress().filter((p) => p.lessonId !== item.lessonId);
  pending.push(item);
  localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
}

function readPendingProgress(): PendingProgress[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function clearPendingProgress() {
  localStorage.removeItem(PENDING_KEY);
}
