import Link from "next/link";
import { getDict, OPTION_LABELS } from "@/lib/i18n";
import { getUser } from "@/lib/supabase/server";
import type { Question } from "@/lib/data";

const PAGE = 20;

export default async function Study({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ chapter?: string; page?: string; d?: string }> }) {
  const { code } = await params;
  const sp = await searchParams;
  const chapter = Number(sp.chapter ?? 1);
  const page = Math.max(Number(sp.page ?? 1), 1);
  const d = Number(sp.d ?? 0);
  const { t, locale } = await getDict();
  const { supabase } = await getUser();
  const { data: ch } = await supabase.from("chapters").select("*").eq("exam", code).eq("number", chapter).maybeSingle();
  let q = supabase.from("questions").select("*", { count: "exact" }).eq("exam", code).eq("chapter", chapter);
  if (d) q = q.eq("difficulty", d);
  const { data, count } = await q.order("id").range((page - 1) * PAGE, page * PAGE - 1);
  const qs = (data ?? []) as Question[];
  const pages = Math.ceil((count ?? 0) / PAGE);
  const L = OPTION_LABELS[locale];
  const lvl = ["", t.level1, t.level2, t.level3];
  const link = (p: number, dd = d) => `/exam/${code}/study?chapter=${chapter}&page=${p}${dd ? `&d=${dd}` : ""}`;

  return (
    <div className="space-y-5">
      <Link href={`/exam/${code}`} className="text-sm text-brand-700">← {t.backToExam}</Link>
      <h1 className="text-2xl font-bold">{t.study}: {chapter}. {ch ? (locale === "ar" ? ch.title_ar : ch.title_en) : ""}</h1>
      <div className="flex flex-wrap gap-2 text-sm">
        {[0, 1, 2, 3].map((x) => (
          <Link key={x} href={link(1, x)} className={`rounded-full px-3 py-1 ${d === x ? "bg-brand-600 text-white" : "bg-black/5"}`}>{x ? lvl[x] : t.any}</Link>
        ))}
      </div>
      {qs.length === 0 && <p className="text-sm text-black/50">{t.noQuestions}</p>}
      {qs.map((q, i) => {
        const c = q[locale];
        return (
          <details key={q.id} className="card group">
            <summary className="cursor-pointer list-none">
              <div className="mb-2 flex gap-2 text-xs text-black/40"><span>#{(page - 1) * PAGE + i + 1}</span><span>{lvl[q.difficulty]}</span></div>
              <p className="font-medium">{c.stem}</p>
              <ul className="mt-3 space-y-1 text-sm text-black/70">
                {Object.entries(c.options).map(([k, v]) => <li key={k}><b>{L[k]}.</b> {v}</li>)}
              </ul>
              <span className="mt-3 inline-block text-sm text-brand-700 group-open:hidden">{t.showAnswer}</span>
            </summary>
            <div className="mt-3 rounded-xl bg-brand-50 p-3 text-sm">
              <div className="mb-1 font-semibold text-brand-700">{t.answerIs}: {L[q.answer]}. {c.options[q.answer]}</div>
              <p className="text-black/70">{c.explanation}</p>
            </div>
          </details>
        );
      })}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          {page > 1 && <Link className="btn-ghost" href={link(page - 1)}>{t.prev}</Link>}
          <span>{page} / {pages}</span>
          {page < pages && <Link className="btn-ghost" href={link(page + 1)}>{t.next}</Link>}
        </div>
      )}
    </div>
  );
}
