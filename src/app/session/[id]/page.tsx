import { notFound, redirect } from "next/navigation";
import { getDict } from "@/lib/i18n";
import { getUser } from "@/lib/supabase/server";
import type { Question } from "@/lib/data";
import Runner from "./runner";

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t, locale } = await getDict();
  const { supabase, user } = await getUser();
  const { data: attempt } = await supabase.from("attempts").select("*").eq("id", id).maybeSingle();
  if (!attempt) notFound();
  if (attempt.submitted_at) redirect(`/session/${id}/review`);
  const { data: exam } = await supabase.from("exams").select("*").eq("code", attempt.exam).single();
  const { data: rows } = await supabase.from("questions").select("id, exam, chapter, topic, difficulty, answer, en, ar").in("id", attempt.question_ids);
  const byId = new Map((rows ?? []).map((q) => [q.id, q as Question]));
  const questions = (attempt.question_ids as string[]).map((q) => byId.get(q)).filter(Boolean) as Question[];
  const { data: bm } = await supabase.from("bookmarks").select("question_id").eq("user_id", user!.id).in("question_id", attempt.question_ids);
  const { data: done } = await supabase.from("answers").select("question_id, chosen, correct").eq("attempt_id", id);

  return (
    <Runner
      attemptId={id}
      exam={attempt.exam}
      mode={attempt.mode}
      questions={questions}
      startedAt={attempt.started_at}
      durationMin={exam?.duration_min ?? 60}
      mockSize={exam?.question_count ?? 50}
      locale={locale}
      t={t}
      initialBookmarks={(bm ?? []).map((b) => b.question_id)}
      initialAnswers={(done ?? []).map((d) => ({ q: d.question_id, c: d.chosen }))}
    />
  );
}
