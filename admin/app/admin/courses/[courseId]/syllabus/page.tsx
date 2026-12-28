import SyllabusBuilderClient from "./SyllabusBuilderClient";

export const dynamic = "force-dynamic";

export default async function CourseSyllabusPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  return <SyllabusBuilderClient courseId={Number(courseId)} />;
}
