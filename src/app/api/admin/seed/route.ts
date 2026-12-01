import { NextResponse } from "next/server";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

// One-time import of data/bank/*.json into the questions table.
// Calls a token-protected database function, so no service key is needed here.
export async function POST(req: Request) {
  const token = req.headers.get("x-seed-token");
  if (!token) return NextResponse.json({ error: "missing token" }, { status: 401 });
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const dir = path.join(process.cwd(), "data", "bank");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  const results: Record<string, number | string> = {};
  for (const f of files) {
    const items = JSON.parse(await readFile(path.join(dir, f), "utf8"));
    const { data, error } = await db.rpc("tmp_import_questions", { token, items });
    results[f] = error ? error.message : (data as number);
  }
  return NextResponse.json(results);
}
