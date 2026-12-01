import Link from "next/link";
import { getDict } from "@/lib/i18n";
import { getUser } from "@/lib/supabase/server";
import { readiness, type ChapterStat, type Exam } from "@/lib/data";
import { Ring, fmtDate } from "@/components/ui";

export default async function Dashboard() {
  const { t, locale } = await getDict();
  const { supabase, user } = await getUser();
  const { data: exams = [] } = await supabase.from("exams").select("*").eq("active", true).order("code", { ascending: false });
  const { data: ents = [] } = await supabase.from("entitlements").select("exam, expires_at").eq("user_id", user!.id).gt("expires_at", new Date().toISOString());
  const { data: recent = [] } = await supabase.from("attempts").select("id, exam, mode, score, total, started_at, submitted_at").eq("user_id", user!.id).order("started_at", { ascending: false }).limit(8);
  const { data: due = [] } = await supabase.from("review_queue").select("question_id, questions!inner(exam)").eq("user_id", user!.id).lte("due_at", new Date().toISOString());

  const cards = await Promise.all(
    (exams as Exam[]).map(async (e) => {
      const { data } = await supabase.rpc("chapter_stats", { p_exam: e.code });
      const stats = (data ?? []) as ChapterStat[];
      const r = readiness(stats, e);
      const ent = (ents ?? []).filter((x) => x.exam === e.code).sort((a, b) => b.expires_at.localeCompare(a.expires_at))[0];
      const dueCount = (due ?? []).filter((d) => (d.questions as unknown as { exam: string }).exam === e.code).length;
      return { e, r, ent, dueCount };
    }),
  );
  const modeName: Record<string, string> = { practice: t.practice, mock: t.mock, adaptive: t.adaptive, review: t.review };

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">{t.myExams}</h1>
      <div className="grid gap-5 md:grid-cols-2">
        {cards.map(({ e, r, ent, dueCount }) => (
          <Link key={e.code} href={`/exam/${e.code}`} className="card block transition hover:border-brand-500/40 hover:shadow-md">
            <div className="flex items-start gap-4">
              <Ring value={r.predicted} max={e.question_count} pass={e.pass_mark} />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="text-lg font-bold">{e.code}</div>
                <div className="text-sm text-black/60">{locale === "ar" ? e.name_ar.replace(/^CME-1[AB]: /, "") : e.name_en.replace(/^CME-1[AB]: /, "")}</div>
                <div className="text-xs text-black/50">{t.predicted} · {t.passMark} {e.pass_mark}</div>
                <div className="flex flex-wrap gap-2 pt-1 text-xs">
                  <span className="rounded-full bg-black/5 px-2.5 py-1">{t.questionsAnswered}: {r.answered}</span>
                  {r.answered > 0 && <span className="rounded-full bg-black/5 px-2.5 py-1">{t.accuracy}: {Math.round((r.correct / r.answered) * 100)}%</span>}
                  {dueCount > 0 && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-800">{t.dueReview}: {dueCount}</span>}
                </div>
                <div className="text-xs">
                  {ent ? <span className="text-brand-700">{t.access} {fmtDate(ent.expires_at, locale)}</span> : <span className="text-black/50">{t.freeTier}</span>}
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>

      <section className="card">
        <h2 className="mb-3 font-semibold">{t.recentSessions}</h2>
        {(recent ?? []).length === 0 ? (
          <p className="text-sm text-black/50">{t.noSessions}</p>
        ) : (
          <div className="divide-y divide-black/5">
            {(recent ?? []).map((a) => (
              <Link key={a.id} href={a.submitted_at ? `/session/${a.id}/review` : `/session/${a.id}`} className="flex items-center gap-3 py-2.5 text-sm hover:bg-black/[.02]">
                <span className="w-16 font-semibold">{a.exam}</span>
                <span className="flex-1 text-black/60">{modeName[a.mode] ?? a.mode}</span>
                <span className="text-black/50">{fmtDate(a.started_at, locale)}</span>
                <span className="w-16 text-end font-semibold">{a.submitted_at ? `${a.score}/${a.total}` : "…"}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
