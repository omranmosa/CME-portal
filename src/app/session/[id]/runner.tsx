"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Dict, Locale } from "@/lib/i18n";
import type { Question } from "@/lib/data";
import { createClient } from "@/lib/supabase/client";

const LABELS: Record<Locale, Record<string, string>> = {
  en: { A: "A", B: "B", C: "C", D: "D" },
  ar: { A: "أ", B: "ب", C: "ج", D: "د" },
};

type Props = {
  attemptId: string; exam: string; mode: string; questions: Question[]; startedAt: string;
  durationMin: number; mockSize: number; locale: Locale; t: Dict;
  initialBookmarks: string[]; initialAnswers: { q: string; c: string | null }[];
};

export default function Runner(p: Props) {
  const { t, locale, questions } = p;
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const isMock = p.mode === "mock";
  const storeKey = `cme-mock-${p.attemptId}`;

  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    p.initialAnswers.forEach((a) => { if (a.c) init[a.q] = a.c; });
    return init;
  });
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    if (!isMock) p.initialAnswers.forEach((a) => { init[a.q] = true; });
    return init;
  });
  const [flags, setFlags] = useState<Set<string>>(new Set());
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set(p.initialBookmarks));
  const [both, setBoth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportText, setReportText] = useState("");
  const [reported, setReported] = useState<Set<string>>(new Set());
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const shownAt = useRef(Date.now());
  const times = useRef<Record<string, number>>({});

  // timer: mock time scales with the number of questions in a short (free) mock
  const totalSec = Math.round((p.durationMin * 60 * questions.length) / p.mockSize);
  const deadline = new Date(p.startedAt).getTime() + totalSec * 1000;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!isMock) return;
    const h = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(h);
  }, [isMock]);

  // keep mock answers through a refresh
  useEffect(() => {
    if (!isMock) return;
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) || "null");
      if (saved?.answers) setAnswers(saved.answers);
      if (saved?.flags) setFlags(new Set(saved.flags));
    } catch {}
  }, [isMock, storeKey]);
  useEffect(() => {
    if (!isMock) return;
    try { localStorage.setItem(storeKey, JSON.stringify({ answers, flags: [...flags] })); } catch {}
  }, [answers, flags, isMock, storeKey]);

  const q = questions[idx];
  useEffect(() => { shownAt.current = Date.now(); setReportOpen(false); }, [idx]);
  const track = () => {
    if (!q) return;
    times.current[q.id] = (times.current[q.id] ?? 0) + (Date.now() - shownAt.current);
    shownAt.current = Date.now();
  };

  const submitMock = useCallback(async () => {
    setBusy(true);
    const payload = questions.map((x) => ({ q: x.id, c: answers[x.id] ?? "", t: Math.round(times.current[x.id] ?? 0), f: flags.has(x.id) }));
    const dur = Math.round((Date.now() - new Date(p.startedAt).getTime()) / 1000);
    const { error } = await supabase.rpc("submit_mock", { p_attempt: p.attemptId, p_answers: payload, p_duration: Math.min(dur, totalSec) });
    if (error) { setBusy(false); alert(error.message); return; }
    try { localStorage.removeItem(storeKey); } catch {}
    router.push(`/session/${p.attemptId}/review`);
  }, [answers, flags, p.attemptId, p.startedAt, questions, router, storeKey, supabase, totalSec]);

  const remaining = Math.max(0, Math.floor((deadline - now) / 1000));
  const fired = useRef(false);
  useEffect(() => {
    if (isMock && remaining === 0 && !fired.current) { fired.current = true; submitMock(); }
  }, [isMock, remaining, submitMock]);

  if (!q) return <p>{t.noQuestions}</p>;

  const choose = (k: string) => { if (!checked[q.id]) setAnswers({ ...answers, [q.id]: k }); };

  const check = async () => {
    const chosen = answers[q.id];
    if (!chosen) return;
    track();
    setBusy(true);
    setChecked({ ...checked, [q.id]: true });
    await supabase.rpc("record_answer", { p_attempt: p.attemptId, p_qid: q.id, p_chosen: chosen, p_time_ms: Math.round(times.current[q.id] ?? 0), p_flagged: false });
    setBusy(false);
  };

  const finishPractice = async () => {
    setBusy(true);
    const dur = Math.round((Date.now() - new Date(p.startedAt).getTime()) / 1000);
    await supabase.rpc("finish_attempt", { p_attempt: p.attemptId, p_duration: dur });
    router.push(`/session/${p.attemptId}/review`);
  };

  const toggleBookmark = async () => {
    const next = new Set(bookmarks);
    if (next.has(q.id)) {
      next.delete(q.id);
      await supabase.from("bookmarks").delete().eq("question_id", q.id);
    } else {
      next.add(q.id);
      const { data } = await supabase.auth.getUser();
      await supabase.from("bookmarks").insert({ question_id: q.id, user_id: data.user!.id });
    }
    setBookmarks(next);
  };

  const sendReport = async () => {
    const { data } = await supabase.auth.getUser();
    await supabase.from("flags").insert({ question_id: q.id, user_id: data.user!.id, note: reportText || null });
    setReported(new Set(reported).add(q.id));
    setReportOpen(false);
    setReportText("");
  };

  const go = (i: number) => { track(); setIdx(Math.min(Math.max(i, 0), questions.length - 1)); };
  const isChecked = !isMock && checked[q.id];
  const chosen = answers[q.id];
  const L = LABELS[locale];
  const other: Locale = locale === "ar" ? "en" : "ar";
  const answeredCount = Object.keys(answers).length;
  const lvl = ["", t.level1, t.level2, t.level3];
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_260px]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="font-semibold">{t.question} {idx + 1} {t.of} {questions.length}</span>
          <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-xs">{t.chapter} {q.chapter}</span>
          {!isMock && <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-xs">{lvl[q.difficulty]}</span>}
          {isMock && (
            <span className={`ms-auto rounded-full px-3 py-1 font-mono font-semibold ${remaining < 300 ? "bg-rose-100 text-rose-700" : "bg-brand-50 text-brand-700"}`}>
              {t.timeLeft} {mm}:{ss}
            </span>
          )}
        </div>
        <div className="h-1.5 rounded-full bg-black/5">
          <div className="h-1.5 rounded-full bg-brand-500 transition-all" style={{ width: `${((idx + 1) / questions.length) * 100}%` }} />
        </div>

        <div className="card space-y-4">
          <QuestionBody q={q} lang={locale} L={L} chosen={chosen} checked={!!isChecked} onChoose={choose} />
          {both && (
            <div className="border-t border-black/5 pt-4 opacity-80" dir={other === "ar" ? "rtl" : "ltr"} lang={other}>
              <QuestionBody q={q} lang={other} L={LABELS[other]} chosen={chosen} checked={!!isChecked} onChoose={choose} small />
            </div>
          )}

          {isChecked && (
            <div className={`rounded-xl p-4 text-sm ${chosen === q.answer ? "bg-brand-50" : "bg-rose-50"}`}>
              <div className={`mb-1 font-semibold ${chosen === q.answer ? "text-brand-700" : "text-rose-700"}`}>
                {chosen === q.answer ? t.correct : `${t.wrong}. ${t.answerIs}: ${L[q.answer]}`}
              </div>
              <p className="text-black/75">{q[locale].explanation}</p>
              {both && <p className="mt-2 text-black/60" dir={other === "ar" ? "rtl" : "ltr"}>{q[other].explanation}</p>}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-black/5 pt-3 text-xs">
            <button onClick={() => setBoth(!both)} className={`rounded-full px-3 py-1.5 ${both ? "bg-brand-600 text-white" : "bg-black/5"}`}>{t.showBoth}</button>
            {isMock && (
              <button onClick={() => { const f = new Set(flags); f.has(q.id) ? f.delete(q.id) : f.add(q.id); setFlags(f); }}
                className={`rounded-full px-3 py-1.5 ${flags.has(q.id) ? "bg-amber-400 text-black" : "bg-black/5"}`}>
                ⚑ {flags.has(q.id) ? t.flagged : t.flag}
              </button>
            )}
            <button onClick={toggleBookmark} className={`rounded-full px-3 py-1.5 ${bookmarks.has(q.id) ? "bg-brand-100 text-brand-700" : "bg-black/5"}`}>
              ★ {bookmarks.has(q.id) ? t.bookmarked : t.bookmark}
            </button>
            {reported.has(q.id) ? (
              <span className="text-black/50">{t.reportSent}</span>
            ) : (
              <button onClick={() => setReportOpen(!reportOpen)} className="ms-auto text-black/50 hover:text-black">{t.report}</button>
            )}
          </div>
          {reportOpen && (
            <div className="flex gap-2">
              <input className="input" placeholder={t.reportPrompt} value={reportText} onChange={(e) => setReportText(e.target.value)} />
              <button className="btn-ghost" onClick={sendReport}>{t.report}</button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button className="btn-ghost" onClick={() => go(idx - 1)} disabled={idx === 0}>{t.prev}</button>
          <div className="flex-1" />
          {!isMock && !isChecked && <button className="btn-primary" onClick={check} disabled={!chosen || busy}>{t.check}</button>}
          {(isMock || isChecked) && idx < questions.length - 1 && <button className="btn-primary" onClick={() => go(idx + 1)}>{t.next}</button>}
          {!isMock && isChecked && idx === questions.length - 1 && <button className="btn-primary" onClick={finishPractice} disabled={busy}>{t.finish}</button>}
        </div>
      </div>

      <aside className="space-y-3 lg:sticky lg:top-20 lg:self-start">
        <div className="card">
          <div className="grid grid-cols-8 gap-1.5 lg:grid-cols-6">
            {questions.map((x, i) => {
              const a = answers[x.id];
              const c = !isMock && checked[x.id];
              const cls = i === idx ? "ring-2 ring-brand-500" : "";
              const bg = c ? (a === x.answer ? "bg-brand-500 text-white" : "bg-rose-400 text-white") : a ? "bg-brand-100 text-brand-700" : "bg-black/5";
              return (
                <button key={x.id} onClick={() => go(i)} className={`relative h-8 rounded-md text-xs font-semibold ${bg} ${cls}`}>
                  {i + 1}
                  {flags.has(x.id) && <span className="absolute -top-1 -end-1 h-2.5 w-2.5 rounded-full bg-amber-400" />}
                </button>
              );
            })}
          </div>
          {isMock && (
            <div className="mt-4 space-y-2">
              <div className="text-xs text-black/50">{answeredCount}/{questions.length}</div>
              {confirmSubmit ? (
                <div className="space-y-2">
                  <p className="text-xs text-black/60">{t.submitConfirm}</p>
                  <div className="flex gap-2">
                    <button className="btn-primary flex-1" onClick={submitMock} disabled={busy}>{t.submit}</button>
                    <button className="btn-ghost" onClick={() => setConfirmSubmit(false)}>✕</button>
                  </div>
                </div>
              ) : (
                <button className="btn-primary w-full" onClick={() => setConfirmSubmit(true)} disabled={busy}>{t.submit}</button>
              )}
            </div>
          )}
          {!isMock && (
            <button className="btn-ghost mt-4 w-full" onClick={finishPractice} disabled={busy}>{t.finish}</button>
          )}
        </div>
      </aside>
    </div>
  );
}

function QuestionBody({ q, lang, L, chosen, checked, onChoose, small }: {
  q: Question; lang: Locale; L: Record<string, string>; chosen?: string; checked: boolean; onChoose: (k: string) => void; small?: boolean;
}) {
  const c = q[lang];
  return (
    <div className="space-y-3">
      <p className={small ? "text-sm font-medium" : "text-lg font-medium leading-relaxed"}>{c.stem}</p>
      <div className="space-y-2">
        {["A", "B", "C", "D"].map((k) => {
          const isChosen = chosen === k;
          const isRight = checked && k === q.answer;
          const isWrong = checked && isChosen && k !== q.answer;
          const style = isRight ? "border-brand-500 bg-brand-50" : isWrong ? "border-rose-400 bg-rose-50" : isChosen ? "border-brand-500 bg-brand-50/50" : "border-black/10 hover:border-black/25";
          return (
            <button key={k} onClick={() => onChoose(k)} disabled={checked}
              className={`flex w-full items-start gap-3 rounded-xl border p-3 text-start transition ${style} ${small ? "text-xs" : "text-sm"}`}>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${isChosen || isRight ? "bg-brand-600 text-white" : "bg-black/5"}`}>{L[k]}</span>
              <span className="pt-0.5">{c.options[k]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
