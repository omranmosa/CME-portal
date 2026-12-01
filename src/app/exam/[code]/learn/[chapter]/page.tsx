import Link from "next/link";
import { notFound } from "next/navigation";
import { getDict, type Locale } from "@/lib/i18n";
import { getLesson } from "@/lib/lessons";
import { getUser } from "@/lib/supabase/server";
import { startSession } from "@/lib/actions";
import { Md } from "@/components/md";

export default async function LessonPage({ params, searchParams }: { params: Promise<{ code: string; chapter: string }>; searchParams: Promise<{ both?: string }> }) {
  const { code, chapter } = await params;
  const sp = await searchParams;
  const { t, locale } = await getDict();
  const lesson = await getLesson(code, Number(chapter));
  if (!lesson) notFound();
  const { supabase } = await getUser();
  const { data: access } = await supabase.rpc("has_access", { p_exam: code });
  const locked = !access;
  const other: Locale = locale === "ar" ? "en" : "ar";
  const both = sp.both === "1";
  const L = <T extends object>(o: T, k: string, lang: Locale = locale) => (o as Record<string, string>)[`${k}_${lang}`];
  const base = `/exam/${code}/learn/${chapter}`;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3 text-sm">
        <Link href={`/exam/${code}`} className="text-brand-700">← {t.backToExam}</Link>
        <Link href={both ? base : `${base}?both=1`} className={`ms-auto rounded-full px-3 py-1 text-xs ${both ? "bg-brand-600 text-white" : "bg-black/5"}`}>{t.showBoth}</Link>
      </div>
      <header className="space-y-2">
        <div className="text-xs font-semibold text-brand-700">{code} · {t.chapter} {lesson.chapter} · {lesson.minutes} {t.minutes}</div>
        <h1 className="text-3xl font-bold">{L(lesson, "title")}</h1>
        <p className="text-lg text-black/60">{L(lesson, "overview")}</p>
        {both && <p className="text-black/50" dir={other === "ar" ? "rtl" : "ltr"}>{L(lesson, "overview", other)}</p>}
      </header>

      <nav className="card flex flex-wrap gap-2 text-sm">
        {lesson.sections.map((s, i) => (
          <a key={s.id} href={locked ? "/pricing" : `#${s.id}`} className="rounded-full bg-black/5 px-3 py-1 hover:bg-brand-50">{i + 1}. {L(s, "title")}</a>
        ))}
      </nav>

      {locked && (
        <div className="card space-y-3 text-center">
          <p className="text-black/70">{t.lessonLocked}</p>
          <Link href="/pricing" className="btn-primary">{t.unlock}</Link>
        </div>
      )}

      {!locked && lesson.sections.map((s, i) => (
        <section key={s.id} id={s.id} className="card scroll-mt-20 space-y-4">
          <h2 className="text-xl font-bold">{i + 1}. {L(s, "title")}</h2>
          <Md text={L(s, "body")} />
          {both && (
            <div className="border-t border-black/5 pt-4" dir={other === "ar" ? "rtl" : "ltr"} lang={other}>
              <h3 className="mb-3 font-semibold text-black/60">{L(s, "title", other)}</h3>
              <Md text={L(s, "body", other)} />
            </div>
          )}
          <form action={startSession} className="pt-1">
            <input type="hidden" name="exam" value={code} />
            <input type="hidden" name="mode" value="practice" />
            <input type="hidden" name="chapter" value={lesson.chapter} />
            <input type="hidden" name="topics" value={s.topics.join("||")} />
            <input type="hidden" name="count" value="10" />
            <button className="btn-ghost">{t.practiceSection}</button>
          </form>
        </section>
      ))}

      {!locked && <>
      <section className="card space-y-3 border-brand-500/30 bg-brand-50/40">
        <h2 className="text-lg font-bold">{t.keyFacts}</h2>
        <ul className="list-disc space-y-1.5 ps-5 marker:text-brand-500">
          {lesson.key_facts.map((f, i) => <li key={i}>{f[locale]}{both && <span className="block text-sm text-black/50" dir={other === "ar" ? "rtl" : "ltr"}>{f[other]}</span>}</li>)}
        </ul>
      </section>

      <section className="card space-y-3 border-amber-300/50 bg-amber-50/50">
        <h2 className="text-lg font-bold">{t.examTips}</h2>
        <ul className="list-disc space-y-1.5 ps-5 marker:text-amber-500">
          {(locale === "ar" ? lesson.exam_tips_ar : lesson.exam_tips_en).map((x, i) => <li key={i}>{x}</li>)}
        </ul>
      </section>

      <form action={startSession} className="flex justify-center">
        <input type="hidden" name="exam" value={code} /><input type="hidden" name="mode" value="practice" />
        <input type="hidden" name="chapter" value={lesson.chapter} /><input type="hidden" name="count" value="20" />
        <button className="btn-primary px-6 py-3 text-base">{t.practiceChapter}</button>
      </form>
      </>}
    </div>
  );
}
