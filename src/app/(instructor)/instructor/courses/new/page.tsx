import type { Metadata } from "next";
import { getCategories } from "@/server/queries/courses";
import { NewCourseForm } from "./new-course-form";

export const metadata: Metadata = { title: "Crear curso" };

export default async function NewCoursePage() {
  const categories = await getCategories();

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold tracking-tight">Crear curso</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Empieza con lo esencial; podrás añadir el temario y publicar después.
      </p>
      <NewCourseForm categories={categories} />
    </div>
  );
}
