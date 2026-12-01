import { readFile } from "node:fs/promises";
import path from "node:path";

export type LessonSection = {
  id: string;
  topics: string[];
  title_en: string;
  title_ar: string;
  body_en: string;
  body_ar: string;
};

export type Lesson = {
  exam: string;
  chapter: number;
  title_en: string;
  title_ar: string;
  minutes: number;
  overview_en: string;
  overview_ar: string;
  sections: LessonSection[];
  key_facts: { en: string; ar: string }[];
  exam_tips_en: string[];
  exam_tips_ar: string[];
};

const file = (exam: string, chapter: number) =>
  path.join(process.cwd(), "data", "lessons", `${exam.toLowerCase().replace("-", "")}-ch${chapter}.json`);

export async function getLesson(exam: string, chapter: number): Promise<Lesson | null> {
  try {
    return JSON.parse(await readFile(file(exam, chapter), "utf8")) as Lesson;
  } catch {
    return null;
  }
}

export async function lessonChapters(exam: string, chapters: number[]) {
  const found = await Promise.all(chapters.map(async (c) => ((await getLesson(exam, c)) ? c : null)));
  return new Set(found.filter((c): c is number => c !== null));
}
