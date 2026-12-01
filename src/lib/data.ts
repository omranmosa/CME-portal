export type Lang = { stem: string; options: Record<string, string>; explanation: string };

export type Question = {
  id: string;
  exam: string;
  chapter: number;
  topic: string;
  difficulty: number;
  answer: string;
  en: Lang;
  ar: Lang;
  free_sample?: boolean;
};

export type ChapterStat = {
  chapter: number;
  title_en: string;
  title_ar: string;
  mock_count: number;
  bank_count: number;
  seen: number;
  answered: number;
  correct: number;
  recent_acc: number | null;
};

export type Exam = {
  code: string;
  name_en: string;
  name_ar: string;
  duration_min: number;
  question_count: number;
  pass_mark: number;
};

/** Smoothed accuracy so a chapter with 1 answer does not read as 0% or 100%. */
export function chapterAccuracy(s: ChapterStat) {
  if (s.answered === 0) return null;
  const recent = s.recent_acc ?? s.correct / s.answered;
  const n = Math.min(s.answered, 30);
  return (recent * n + 0.5 * 2) / (n + 2);
}

/** Predicted exam score from chapter accuracy weighted by the exam blueprint. */
export function readiness(stats: ChapterStat[], exam: Exam) {
  const total = stats.reduce((a, s) => a + s.mock_count, 0) || exam.question_count;
  let predicted = 0;
  let covered = 0;
  for (const s of stats) {
    const acc = chapterAccuracy(s);
    predicted += (acc ?? 0.25) * s.mock_count; // unseen chapter = guessing
    if (s.answered >= 10) covered += s.mock_count;
  }
  const scaled = (predicted / total) * exam.question_count;
  return {
    predicted: Math.round(scaled),
    coverage: covered / total,
    answered: stats.reduce((a, s) => a + s.answered, 0),
    correct: stats.reduce((a, s) => a + s.correct, 0),
  };
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

type Lite = { id: string; chapter: number; difficulty: number };

/** Draw a mock in the real blueprint: mock_count questions per chapter, realistic difficulty mix. */
export function buildMock(pool: Lite[], stats: ChapterStat[], seen: Set<string>) {
  const out: string[] = [];
  for (const s of stats) {
    const inCh = shuffle(pool.filter((q) => q.chapter === s.chapter));
    // prefer unseen questions, keep roughly 30/50/20 difficulty
    inCh.sort((a, b) => Number(seen.has(a.id)) - Number(seen.has(b.id)));
    const want = { 1: Math.round(s.mock_count * 0.3), 3: Math.round(s.mock_count * 0.2) } as Record<number, number>;
    want[2] = s.mock_count - want[1] - want[3];
    const picked: string[] = [];
    for (const d of [1, 2, 3]) {
      picked.push(...inCh.filter((q) => q.difficulty === d).slice(0, want[d]).map((q) => q.id));
    }
    for (const q of inCh) {
      if (picked.length >= s.mock_count) break;
      if (!picked.includes(q.id)) picked.push(q.id);
    }
    out.push(...picked.slice(0, s.mock_count));
  }
  return shuffle(out);
}

/** Pick questions from weak chapters at a difficulty that matches current accuracy. */
export function buildAdaptive(pool: Lite[], stats: ChapterStat[], history: Map<string, boolean>, n = 20) {
  const weights = stats.map((s) => {
    const acc = chapterAccuracy(s);
    return { s, acc, w: s.mock_count * (1.1 - (acc ?? 0.5)) };
  });
  const totalW = weights.reduce((a, x) => a + x.w, 0);
  const out: string[] = [];
  for (const { s, acc, w } of weights) {
    const k = Math.round((w / totalW) * n);
    if (k === 0) continue;
    const target = acc === null ? 1 : acc < 0.55 ? 1 : acc < 0.8 ? 2 : 3;
    const cands = shuffle(pool.filter((q) => q.chapter === s.chapter));
    const score = (q: Lite) => {
      const h = history.get(q.id);
      const fresh = h === undefined ? 0 : h === false ? 0.5 : 2; // unseen or missed first
      return Math.abs(q.difficulty - target) + fresh;
    };
    cands.sort((a, b) => score(a) - score(b));
    out.push(...cands.slice(0, k).map((q) => q.id));
  }
  return shuffle(out).slice(0, n);
}
