import Link from "next/link";
import { notFound } from "next/navigation";
import { getDict } from "@/lib/i18n";
import { getUser } from "@/lib/supabase/server";
import { chapterAccuracy, readiness, type ChapterStat, type Exam } from "@/lib/data";
import { startSession } from "@/lib/actions";
import { Bar, Ring } from "@/components/ui";
import { lessonChapters } from "@/lib/lessons";

export default async function ExamPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ empty?: string }> }) {
  const { code } = await params;
  const sp = await searchParams;
  const { t, locale } = await getDict();
  const { supabase, user } = await getUser();
  const { data: exam } = await supabase.from("exams").select("*").eq("code", code).maybeSingle();
  if (!exam) notFound();
  const e = exam as Exam;
  const { data } = await supabase.rpc("chapter_stats", { p_exam: code });
  const stats = (data ?? []) as ChapterStat[];
  const r = readiness(stats, e);
  const { data: access } = await supabase.rpc("has_access", { p_exam: code });
  const { count: dueCount } = await supabase.from("review_queue").select("question_id, questions!inner(exam)", { count: "exact", head: true })
    .eq("user_id", user!.id).eq("questions.exam", code).lte("due_at", new Date().toISOString());
  const { count: bmCount } = await supabase.from("bookmarks").select("question_id, questions!inner(exam)", { count: "exact", head: true })
    .eq("user_id", user!.id).eq("questions.exam", code);

  const lessons = await lessonChapters(code, stats.map((s) => s.chapter));
  const weakest = [...stats].filter((s) => s.answered > 0).sort((a, b) => (chapterAccuracy(a) ?? 1) - (chapterAccuracy(b) ?? 1))[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-5">
        <Ring value={r.predicted} max={e.question_count} pass={e.pass_mark} />
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">{locale === "ar" ? e.name_ar : e.name_en}</h1>
          <p className="text-sm text-black/60">{t.predicted}: {r.predicted}/{e.question_count} · {t.passMark}: {e.pass_mark} · {e.duration_min} {t.minutes}</p>
          {!access && <Link href="/pricing" className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">{t.freeTier} · {t.unlock}</Link>}
        </div>
      </div>

      {sp.empty && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{t.noQuestions}</p>}

      <div className="grid gap-4 md:grid-cols-3">
        <form action={startSession} className="card flex flex-col gap-2">
          <input type="hidden" name="exam" value={code} /><input type="hidden" name="mode" value="mock" />
          <h2 className="font-semibold">{t.mock}</h2>
          <p className="flex-1 text-sm text-black/60">{t.mockDesc}</p>
          <button className="btn-primary">{t.startMock}</button>
        </form>
        <form action={startSession} className="card flex flex-col gap-2">
          <input type="hidden" name="exam" value={code} /><input type="hidden" name="mode" value="adaptive" />
          <h2 className="font-semibold">{t.adaptive}</h2>
          <p className="flex-1 text-sm text-black/60">{t.adaptiveDesc}{weakest ? ` (${t.chapter} ${weakest.chapter})` : ""}</p>
          <button className="btn-primary">{t.startAdaptive}</button>
        </form>
        <div className="card flex flex-col gap-2">
          <h2 className="font-semibold">{t.review}</h2>
          <p className="flex-1 text-sm text-black/60">{t.reviewDesc}</p>
          <div className="flex gap-2">
            <form action={startSession} className="flex-1">
              <input type="hidden" name="exam" value={code} /><input type="hidden" name="mode" value="review" />
              <button className="btn-primary w-full" disabled={!dueCount}>{t.startReview} ({dueCount ?? 0})</button>
            </form>
            <form action={startSession}>
              <input type="hidden" name="exam" value={code} /><input type="hidden" name="mode" value="bookmarks" />
              <button className="btn-ghost" disabled={!bmCount}>{t.bookmarks} ({bmCount ?? 0})</button>
            </form>
          </div>
        </div>
      </div>

      <section className="card">
        <h2 className="mb-4 font-semibold">{t.chapters}</h2>
        <div className="divide-y divide-black/5">
          {stats.map((s) => {
            const acc = chapterAccuracy(s);
            return (
              <div key={s.chapter} className="grid gap-3 py-4 md:grid-cols-[1fr_auto] md:items-center">
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="font-medium">{s.chapter}. {locale === "ar" ? s.title_ar : s.title_en}</div>
                    <div className="shrink-0 text-xs text-black/50">{acc === null ? t.notStarted : `${t.mastery} ${Math.round(acc * 100)}%`}</div>
                  </div>
                  <Bar value={acc} />
                  <div className="text-xs text-black/40">{s.seen}/{s.bank_count} {t.seen} · {s.mock_count}/{e.question_count} {t.mock}</div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {lessons.has(s.chapter) && <Link href={`/exam/${code}/learn/${s.chapter}`} className="btn-primary">{t.lesson}</Link>}
                  <Link href={`/exam/${code}/study?chapter=${s.chapter}`} className="btn-ghost">{t.study}</Link>
                  <form action={startSession} className="flex items-center gap-2">
                    <input type="hidden" name="exam" value={code} /><input type="hidden" name="mode" value="practice" />
                    <input type="hidden" name="chapter" value={s.chapter} />
                    <select name="difficulty" className="input w-auto py-2" aria-label={t.difficulty}>
                      <option value="0">{t.any}</option><option value="1">{t.level1}</option><option value="2">{t.level2}</option><option value="3">{t.level3}</option>
                    </select>
                    <select name="count" className="input w-auto py-2" aria-label={t.count} defaultValue="10">
                      <option>10</option><option>20</option><option>30</option>
                    </select>
                    <button className="btn-primary">{t.practice}</button>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
