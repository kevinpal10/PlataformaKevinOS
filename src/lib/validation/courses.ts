import { z } from "zod";

// SPEC #3 Módulo 2: título 5–80, subtítulo (descripción corta) ≤160,
// categoría de lista cerrada, nivel, precio 0–999 EUR (0 = gratis).
export const createCourseSchema = z.object({
  title: z.string().min(5, "El título debe tener al menos 5 caracteres").max(80),
  subtitle: z.string().max(160, "Máximo 160 caracteres").optional().nullable(),
  categoryId: z.string().uuid("Selecciona una categoría"),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  priceCents: z
    .number()
    .int()
    .min(0)
    .max(99900, "El precio máximo es 999 €"),
});
export type CreateCourseInput = z.infer<typeof createCourseSchema>;

export const updateCourseDetailsSchema = createCourseSchema.partial().extend({
  descriptionMd: z.string().max(20000).optional().nullable(),
});
export type UpdateCourseDetailsInput = z.infer<typeof updateCourseDetailsSchema>;

export const sectionSchema = z.object({
  title: z.string().min(1, "El título de la sección es obligatorio").max(120),
});

export const lessonSchema = z.object({
  title: z.string().min(1, "El título de la lección es obligatorio").max(120),
  type: z.enum(["video", "text", "resource", "quiz"]),
  contentMd: z.string().max(20000).optional().nullable(),
  isPreview: z.boolean().optional(),
});

// Requisitos de publicación: portada subida, descripción larga ≥ 200
// caracteres y al menos 1 sección. No es obligatorio tener lecciones.
export const MIN_DESCRIPTION_LENGTH = 200;
export const MIN_SECTIONS_TO_PUBLISH = 1;
export const MAX_PREVIEW_LESSONS = 3;
export const MAX_MATERIALS_PER_LESSON = 10;
export const MAX_MATERIAL_SIZE_BYTES = 50 * 1024 * 1024;
export const MAX_VIDEO_SIZE_BYTES = 2 * 1024 * 1024 * 1024;
export const ALLOWED_VIDEO_MIME_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
