"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { GripVertical, ChevronUp, ChevronDown, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createSection,
  deleteSection,
  reorderSections,
  createLesson,
  deleteLesson,
  reorderLessons,
  togglePreviewLesson,
  updateLessonText,
} from "@/server/actions/courses";
import { MAX_PREVIEW_LESSONS } from "@/lib/validation/courses";
import type { CourseEditData } from "@/server/queries/courses";
import { VideoUploader } from "./video-uploader";

const LESSON_TYPE_ITEMS = [
  { value: "video", label: "Vídeo" },
  { value: "text", label: "Texto" },
  { value: "resource", label: "Adjunto" },
  { value: "quiz", label: "Quiz" },
];

type Section = CourseEditData["sections"][number];

function moveItem<T>(list: T[], from: number, to: number): T[] {
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

export function CurriculumEditor({
  courseId,
  sections: initialSections,
}: {
  courseId: string;
  sections: Section[];
}) {
  const [sections, setSections] = useState(initialSections);
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [dragSectionId, setDragSectionId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();

  const totalPreview = sections.reduce(
    (acc, s) => acc + s.lessons.filter((l) => l.is_preview).length,
    0
  );

  function persistSectionOrder(next: Section[]) {
    setSections(next);
    startTransition(async () => {
      await reorderSections(courseId, next.map((s) => s.id));
    });
  }

  function moveSectionBy(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    persistSectionOrder(moveItem(sections, index, target));
  }

  function updateSectionLessons(sectionId: string, lessons: Section["lessons"]) {
    setSections((prev) => prev.map((s) => (s.id === sectionId ? { ...s, lessons } : s)));
  }

  return (
    <div className="space-y-6">
      <ul className="space-y-4">
        {sections.map((section, index) => (
          <li
            key={section.id}
            draggable
            onDragStart={() => setDragSectionId(section.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (!dragSectionId || dragSectionId === section.id) return;
              const from = sections.findIndex((s) => s.id === dragSectionId);
              const to = sections.findIndex((s) => s.id === section.id);
              persistSectionOrder(moveItem(sections, from, to));
              setDragSectionId(null);
            }}
            className="rounded-lg border bg-card"
          >
            <div className="flex items-center gap-2 border-b p-3">
              <GripVertical
                aria-hidden
                className="h-4 w-4 shrink-0 cursor-grab text-muted-foreground"
              />
              <span className="flex-1 font-medium">{section.title}</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Subir sección ${section.title}`}
                onClick={() => moveSectionBy(index, -1)}
                disabled={index === 0}
              >
                <ChevronUp className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Bajar sección ${section.title}`}
                onClick={() => moveSectionBy(index, 1)}
                disabled={index === sections.length - 1}
              >
                <ChevronDown className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Eliminar sección ${section.title}`}
                onClick={() => {
                  setSections((prev) => prev.filter((s) => s.id !== section.id));
                  startTransition(async () => {
                    await deleteSection(courseId, section.id);
                  });
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>

            <LessonList
              courseId={courseId}
              sectionId={section.id}
              lessons={section.lessons}
              totalPreview={totalPreview}
              onChange={(lessons) => updateSectionLessons(section.id, lessons)}
              onRefresh={() => router.refresh()}
            />
          </li>
        ))}
      </ul>

      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!newSectionTitle.trim()) return;
          startTransition(async () => {
            await createSection(courseId, newSectionTitle.trim());
            setNewSectionTitle("");
            router.refresh();
          });
        }}
      >
        <Input
          value={newSectionTitle}
          onChange={(e) => setNewSectionTitle(e.target.value)}
          placeholder="Título de la nueva sección"
          aria-label="Título de la nueva sección"
          className="max-w-sm"
        />
        <Button type="submit">Añadir sección</Button>
      </form>

      <p className="text-xs text-muted-foreground">
        {totalPreview}/{MAX_PREVIEW_LESSONS} lecciones marcadas como vista previa gratuita.
      </p>
    </div>
  );
}

function LessonList({
  courseId,
  sectionId,
  lessons: initialLessons,
  totalPreview,
  onChange,
  onRefresh,
}: {
  courseId: string;
  sectionId: string;
  lessons: Section["lessons"];
  totalPreview: number;
  onChange: (lessons: Section["lessons"]) => void;
  onRefresh: () => void;
}) {
  const [lessons, setLessons] = useState(initialLessons);
  const [dragId, setDragId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newType, setNewType] = useState<"video" | "text" | "resource" | "quiz">("video");
  const [, startTransition] = useTransition();

  function apply(next: Section["lessons"]) {
    setLessons(next);
    onChange(next);
  }

  function persistOrder(next: Section["lessons"]) {
    apply(next);
    startTransition(async () => {
      await reorderLessons(
        courseId,
        sectionId,
        next.map((l) => l.id)
      );
    });
  }

  function moveBy(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= lessons.length) return;
    persistOrder(moveItem(lessons, index, target));
  }

  return (
    <div className="p-3">
      <ul className="space-y-2">
        {lessons.map((lesson, index) => (
          <li
            key={lesson.id}
            draggable
            onDragStart={() => setDragId(lesson.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (!dragId || dragId === lesson.id) return;
              const from = lessons.findIndex((l) => l.id === dragId);
              const to = lessons.findIndex((l) => l.id === lesson.id);
              persistOrder(moveItem(lessons, from, to));
              setDragId(null);
            }}
            className="rounded-md border p-3"
          >
            <div className="flex items-center gap-2">
              <GripVertical aria-hidden className="h-4 w-4 shrink-0 cursor-grab text-muted-foreground" />
              <span className="flex-1 text-sm font-medium">{lesson.title}</span>
              <Badge variant="outline" className="capitalize">
                {lesson.type}
              </Badge>
              <StatusBadge status={lesson.status} />
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Subir lección ${lesson.title}`}
                onClick={() => moveBy(index, -1)}
                disabled={index === 0}
              >
                <ChevronUp className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Bajar lección ${lesson.title}`}
                onClick={() => moveBy(index, 1)}
                disabled={index === lessons.length - 1}
              >
                <ChevronDown className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Eliminar lección ${lesson.title}`}
                onClick={() => {
                  apply(lessons.filter((l) => l.id !== lesson.id));
                  startTransition(async () => {
                    await deleteLesson(courseId, lesson.id);
                  });
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>

            <label className="mt-2 flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={lesson.is_preview}
                disabled={!lesson.is_preview && totalPreview >= MAX_PREVIEW_LESSONS}
                onChange={(e) => {
                  const checked = e.target.checked;
                  apply(
                    lessons.map((l) => (l.id === lesson.id ? { ...l, is_preview: checked } : l))
                  );
                  startTransition(async () => {
                    const result = await togglePreviewLesson(courseId, lesson.id, checked);
                    if (result.error) onRefresh();
                  });
                }}
              />
              Vista previa gratuita
            </label>

            {lesson.type === "video" && (
              <VideoUploader
                courseId={courseId}
                lessonId={lesson.id}
                status={lesson.status}
                onStatusChange={(status, durationSeconds) => {
                  apply(
                    lessons.map((l) =>
                      l.id === lesson.id
                        ? { ...l, status, duration_seconds: durationSeconds ?? l.duration_seconds }
                        : l
                    )
                  );
                }}
              />
            )}

            {lesson.type === "text" && (
              <TextLessonEditor
                courseId={courseId}
                lessonId={lesson.id}
                initialContent={lesson.content_md ?? ""}
              />
            )}
          </li>
        ))}
      </ul>

      <form
        className="mt-3 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!newTitle.trim()) return;
          startTransition(async () => {
            const result = await createLesson(courseId, sectionId, {
              title: newTitle.trim(),
              type: newType,
            });
            if (result.lessonId) {
              apply([
                ...lessons,
                {
                  id: result.lessonId,
                  title: newTitle.trim(),
                  type: newType,
                  status: newType === "video" ? "draft" : "ready",
                  is_preview: false,
                  duration_seconds: 0,
                  content_md: null,
                  position: lessons.length + 1,
                },
              ]);
              setNewTitle("");
            }
          });
        }}
      >
        <Input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Título de la lección"
          aria-label="Título de la nueva lección"
          className="max-w-xs"
        />
        <Select
          items={LESSON_TYPE_ITEMS}
          value={newType}
          onValueChange={(v) => setNewType(v as typeof newType)}
        >
          <SelectTrigger aria-label="Tipo de lección" className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="video">Vídeo</SelectItem>
            <SelectItem value="text">Texto</SelectItem>
            <SelectItem value="resource">Adjunto</SelectItem>
            <SelectItem value="quiz">Quiz</SelectItem>
          </SelectContent>
        </Select>
        <Button type="submit" size="sm" variant="secondary">
          Añadir lección
        </Button>
      </form>
    </div>
  );
}

function TextLessonEditor({
  courseId,
  lessonId,
  initialContent,
}: {
  courseId: string;
  lessonId: string;
  initialContent: string;
}) {
  const [content, setContent] = useState(initialContent);
  const [saved, setSaved] = useState(true);
  const [pending, startTransition] = useTransition();

  return (
    <div className="mt-2 space-y-1">
      <Textarea
        value={content}
        onChange={(e) => {
          setContent(e.target.value);
          setSaved(false);
        }}
        rows={3}
        aria-label="Contenido de la lección de texto"
      />
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending || saved}
        onClick={() => {
          startTransition(async () => {
            await updateLessonText(courseId, lessonId, content);
            setSaved(true);
          });
        }}
      >
        {saved ? "Guardado" : "Guardar texto"}
      </Button>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === "ready") return null;
  const label: Record<string, string> = {
    draft: "Sin subir",
    processing: "Procesando",
    upload_failed: "Fallo de subida",
  };
  return (
    <Badge variant={status === "upload_failed" ? "destructive" : "secondary"}>
      {label[status] ?? status}
    </Badge>
  );
}
