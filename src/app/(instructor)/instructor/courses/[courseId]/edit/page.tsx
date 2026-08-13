import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/server/queries/auth";
import { getCourseForEdit, getCategories } from "@/server/queries/courses";
import { createClient } from "@/lib/supabase/server";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CourseDetailsForm } from "./course-details-form";
import { CurriculumEditor } from "./curriculum-editor";
import { PublishPanel } from "./publish-panel";

export const metadata: Metadata = { title: "Editar curso" };

export default async function EditCoursePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/instructor/courses/${courseId}/edit`);

  const supabase = await createClient();
  const { data: courseOwner } = await supabase
    .from("courses")
    .select("instructor_id")
    .eq("id", courseId)
    .single();
  if (!courseOwner) notFound();
  if (courseOwner.instructor_id !== user.id && user.profile.role !== "admin") notFound();

  const [data, categories] = await Promise.all([getCourseForEdit(courseId), getCategories()]);
  if (!data) notFound();

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{data.course.title}</h1>
      <PublishPanel courseId={courseId} status={data.course.status} />

      <Tabs defaultValue="curriculum" className="mt-6">
        <TabsList>
          <TabsTrigger value="curriculum">Temario</TabsTrigger>
          <TabsTrigger value="details">Detalles</TabsTrigger>
        </TabsList>
        <TabsContent value="curriculum" className="mt-4">
          <CurriculumEditor courseId={courseId} sections={data.sections} />
        </TabsContent>
        <TabsContent value="details" className="mt-4">
          <CourseDetailsForm courseId={courseId} course={data.course} categories={categories} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
