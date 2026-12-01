"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/supabase/server";
import { buildAdaptive, buildMock, shuffle, type ChapterStat } from "@/lib/data";
import { getPaymentProvider } from "@/lib/payments";

export async function setLanguage(formData: FormData) {
  const lang = formData.get("lang") === "en" ? "en" : "ar";
  (await cookies()).set("lang", lang, { path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
}

export async function startSession(formData: FormData) {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");

  const exam = String(formData.get("exam"));
  const mode = String(formData.get("mode")) as "practice" | "mock" | "adaptive" | "review" | "bookmarks";
  const chapter = Number(formData.get("chapter") || 0);
  const difficulty = Number(formData.get("difficulty") || 0);
  const topics = String(formData.get("topics") || "").split("||").filter(Boolean);
  const count = Math.min(Math.max(Number(formData.get("count") || 10), 5), 50);

  // PostgREST caps a response at 1,000 rows, so page through.
  const pool: { id: string; chapter: number; difficulty: number }[] = [];
  for (let from = 0; ; from += 1000) {
    let q = supabase.from("questions").select("id, chapter, difficulty").eq("exam", exam);
    if (chapter) q = q.eq("chapter", chapter);
    if (topics.length) q = q.in("topic", topics);
    const { data } = await q.order("id").range(from, from + 999);
    pool.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const hist: { question_id: string; correct: boolean }[] = [];
  for (let from = 0; from < 20000; from += 1000) {
    const { data } = await supabase
      .from("answers")
      .select("question_id, correct, answered_at")
      .eq("user_id", user.id)
      .order("answered_at", { ascending: true })
      .range(from, from + 999);
    hist.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const history = new Map<string, boolean>();
  for (const h of hist) history.set(h.question_id, h.correct);
  const seen = new Set(history.keys());

  let ids: string[] = [];
  if (mode === "mock" || mode === "adaptive") {
    const { data: stats } = await supabase.rpc("chapter_stats", { p_exam: exam });
    const s = (stats ?? []) as ChapterStat[];
    ids = mode === "mock" ? buildMock(pool, s, seen) : buildAdaptive(pool, s, history, 20);
  } else if (mode === "review") {
    const { data: due } = await supabase
      .from("review_queue")
      .select("question_id, due_at, questions!inner(exam)")
      .eq("user_id", user.id)
      .eq("questions.exam", exam)
      .lte("due_at", new Date().toISOString())
      .order("due_at")
      .limit(30);
    ids = (due ?? []).map((d) => d.question_id);
  } else if (mode === "bookmarks") {
    const { data: bm } = await supabase
      .from("bookmarks")
      .select("question_id, questions!inner(exam)")
      .eq("user_id", user.id)
      .eq("questions.exam", exam)
      .limit(50);
    ids = shuffle((bm ?? []).map((d) => d.question_id));
  } else {
    let cands = pool.filter((x) => !difficulty || x.difficulty === difficulty);
    cands = shuffle(cands);
    cands.sort((a, b) => Number(seen.has(a.id)) - Number(seen.has(b.id)));
    ids = cands.slice(0, count).map((x) => x.id);
  }

  if (ids.length === 0) redirect(`/exam/${exam}?empty=1`);

  const { data: attempt, error } = await supabase
    .from("attempts")
    .insert({
      user_id: user.id,
      exam,
      mode: mode === "bookmarks" ? "practice" : mode,
      question_ids: ids,
      total: ids.length,
    })
    .select("id")
    .single();
  if (error || !attempt) throw new Error(error?.message ?? "Could not start session");
  redirect(`/session/${attempt.id}`);
}

export async function redeemCode(_: unknown, formData: FormData) {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login?next=/pricing");
  const { data } = await supabase.rpc("redeem_code", { p_code: String(formData.get("code") ?? "") });
  const ok = Boolean((data as { ok?: boolean } | null)?.ok);
  if (ok) revalidatePath("/", "layout");
  return { ok, done: true };
}

export async function checkout(formData: FormData) {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login?next=/pricing");
  const provider = getPaymentProvider();
  if (!provider) redirect("/pricing?soon=1");
  const { data, error } = await supabase.rpc("create_payment", {
    p_plan: String(formData.get("plan")),
    p_provider: provider.name,
  });
  if (error || !data) throw new Error(error?.message ?? "Could not create payment");
  const p = data as { id: string; amount_sar: number; name_en: string };
  const url = await provider.createCheckout({
    paymentId: p.id,
    amountSar: Number(p.amount_sar),
    description: p.name_en,
    email: user.email ?? undefined,
  });
  redirect(url);
}

export async function createAccessCode(formData: FormData) {
  const { supabase } = await getUser();
  const exams = formData.getAll("exams").map(String);
  const code = String(formData.get("code") || "").trim().toUpperCase() ||
    Math.random().toString(36).slice(2, 8).toUpperCase();
  await supabase.from("access_codes").insert({
    code,
    exams: exams.length ? exams : ["CME-1B"],
    days: Number(formData.get("days") || 60),
    max_uses: Number(formData.get("max_uses") || 1),
    note: String(formData.get("note") || "") || null,
  });
  revalidatePath("/admin");
}

export async function resolveFlag(formData: FormData) {
  const { supabase } = await getUser();
  await supabase.from("flags").update({ resolved: true }).eq("id", Number(formData.get("id")));
  revalidatePath("/admin");
}
