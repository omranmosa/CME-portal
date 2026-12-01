import Link from "next/link";
import { notFound } from "next/navigation";
import { getDict, OPTION_LABELS } from "@/lib/i18n";
import { getUser } from "@/lib/supabase/server";
import type { Question } from "@/lib/data";
import { Bar } from "@/components/ui";
import { startSession } from "@/lib/actions";

export default async function Review({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ wrong?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const wrongOnly = sp.wrong === "1";
  const { t, locale } = await getDict();
  const { supabase } = await getUser();
  const { data: a } = await supabase.from("attempts").select("*").eq("id", id).maybeSingle();
  if (!a) notFound();
  const { data: exam } = await supabase.from("exams").select("*").eq("code", a.exam).single();
  const { data: chapters } = await supabase.from("chapters").select("number, title_en, title_ar").eq("exam", a.exam).order("number");
  const { data: rows } = await supabase.from("questions").select("id, chapter, difficulty, answer, en, ar").in("id", a.question_ids);
  const { data: ans } = await supabase.from("answers").select("question_id, chosen, correct, flagged").eq("attempt_id", id);
  const byQ = new Map((ans ?? []).map((x) => [x.question_id, x]));
  const byId = new Map((rows ?? []).map((q) => [q.id, q as Question]));
  const qs = (a.question_ids as string[]).map((x) => byId.get(x)).filter(Boolean) as Question[];
  const score = a.score ?? (ans ?? []).filter((x) => x.correct).length;
  const total = a.total ?? qs.length;
  const isMock = a.mode === "mock";
  const scaled = isMock && exam ? Math.round((score / total) * exam.question_count) : null;
  const pass = scaled !== null && exam ? scaled >= exam.pass_mark : null;
  const L = OPTION_LABELS[locale];

  const perCh = (chapters ?? []).map((c) => {
    const inCh = qs.filter((q) => q.chapter === c.number);
    const ok = inCh.filter((q) => byQ.get(q.id)?.correct).length;
    return { c, n: inCh.length, ok };
  }).filter((x) => x.n > 0);

  const list = qs.filter((q) => !wrongOnly || !byQ.get(q.id)?.correct);

  return (
    <div className="space-y-6">
      <Link href={`/exam/${a.exam}`} className="text-sm text-brand-700">← {t.backToExam}</Link>
      <div className="grid gap-5 md:grid-cols-[280px_1fr]">
        <div className="card space-y-2 text-center">
          <div className="text-sm text-black/50">{t.results}</div>
          <div className="text-5xl font-bold">{score}<span className="text-2xl text-black/30">/{total}</span></div>
          <div className="text-sm text-black/60">{Math.round((score / Math.max(total, 1)) * 100)}%</div>
          {pass !== null && (
            <div className={`mx-auto inline-block rounded-full px-3 py-1 text-sm font-semibold ${pass ? "bg-brand-50 text-brand-700" : "bg-amber-100 text-amber-800"}`}>
              {pass ? t.passed : t.failed} ({t.passMark} {exam!.pass_mark})
            </div>
          )}
          {a.duration_sec && <div className="text-xs text-black/40">{Math.round(a.duration_sec / 60)} {t.minutes}</div>}
          <form action={startSession} className="pt-2">
            <input type="hidden" name="exam" value={a.exam} /><input type="hidden" name="mode" value="review" />
            <button className="btn-ghost w-full">{t.startReview}</button>
          </form>
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold">{t.byChapter}</h2>
          <div className="space-y-3">
            {perCh.map(({ c, n, ok }) => (
              <div key={c.number}>
                <div className="mb-1 flex justify-between text-sm"><span>{c.number}. {locale === "ar" ? c.title_ar : c.title_en}</span><span className="text-black/50">{ok}/{n}</span></div>
                <Bar value={ok / n} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex gap-2 text-sm">
        <Link href={`/session/${id}/review`} className={`rounded-full px-3 py-1 ${!wrongOnly ? "bg-brand-600 text-white" : "bg-black/5"}`}>{t.allQuestions}</Link>
        <Link href={`/session/${id}/review?wrong=1`} className={`rounded-full px-3 py-1 ${wrongOnly ? "bg-brand-600 text-white" : "bg-black/5"}`}>{t.wrongOnly}</Link>
      </div>

      <div className="space-y-4">
        {list.map((q) => {
          const r = byQ.get(q.id);
          const c = q[locale];
          const n = qs.indexOf(q) + 1;
          return (
            <div key={q.id} className="card space-y-3">
              <div className="flex items-center gap-2 text-xs">
                <span className={`rounded-full px-2.5 py-0.5 font-semibold ${r?.correct ? "bg-brand-50 text-brand-700" : "bg-rose-50 text-rose-700"}`}>{n}. {r?.correct ? t.correct : r?.chosen ? t.wrong : t.unanswered}</span>
                <span className="text-black/40">{t.chapter} {q.chapter}</span>
              </div>
              <p className="font-medium">{c.stem}</p>
              <ul className="space-y-1 text-sm">
                {["A", "B", "C", "D"].map((k) => (
                  <li key={k} className={`rounded-lg px-2 py-1 ${k === q.answer ? "bg-brand-50 font-medium text-brand-700" : k === r?.chosen ? "bg-rose-50 text-rose-700 line-through" : "text-black/60"}`}>
                    {L[k]}. {c.options[k]}
                  </li>
                ))}
              </ul>
              <div className="rounded-xl bg-black/[.03] p-3 text-sm">
                <span className="font-semibold">{t.explanation}: </span>{c.explanation}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
