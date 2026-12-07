import { notFound } from "next/navigation";
import { BpsLessonPlayer } from "@/components/akademi-risiko/bps-lesson-player";
import { LessonPlayer } from "@/components/akademi-risiko/lesson-player";
import { RiskQuestPlayer } from "@/components/akademi-risiko/risk-quest-player";
import { academyLessonById } from "@/lib/akademi-risiko/curriculum";

export default async function LessonPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const { lessonId } = await params;
  if (lessonId === "risk-quest-pengajar") return <RiskQuestPlayer />;
  if (lessonId === "bagaimana-risiko-terjadi") return <LessonPlayer />;
  const lesson = academyLessonById(lessonId);
  if (!lesson) notFound();
  return <BpsLessonPlayer lesson={lesson} />;
}
