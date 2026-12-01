import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { createAccessCode, resolveFlag } from "@/lib/actions";

export default async function Admin() {
  const { supabase, user } = await getUser();
  const { data: me } = await supabase.from("profiles").select("is_admin").eq("id", user!.id).single();
  if (!me?.is_admin) notFound();

  const count = async (table: string, f?: (q: any) => any) => {
    let q = supabase.from(table).select("*", { count: "exact", head: true });
    if (f) q = f(q);
    const { count } = await q;
    return count ?? 0;
  };
  const [users, activeEnts, attempts, paid, qs1b, qs1a] = await Promise.all([
    count("profiles"),
    count("entitlements", (q) => q.gt("expires_at", new Date().toISOString())),
    count("attempts"),
    count("payments", (q) => q.eq("status", "paid")),
    count("questions", (q) => q.eq("exam", "CME-1B")),
    count("questions", (q) => q.eq("exam", "CME-1A")),
  ]);
  const { data: flags } = await supabase.from("flags").select("id, question_id, note, created_at").eq("resolved", false).order("created_at", { ascending: false }).limit(50);
  const { data: codes } = await supabase.from("access_codes").select("*").order("created_at", { ascending: false }).limit(50);

  const stats = [["Learners", users], ["Active passes", activeEnts], ["Sessions", attempts], ["Paid orders", paid], ["CME-1B questions", qs1b], ["CME-1A questions", qs1a]];

  return (
    <div className="space-y-6" dir="ltr">
      <h1 className="text-2xl font-bold">Admin</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {stats.map(([k, v]) => (
          <div key={String(k)} className="card"><div className="text-xs text-black/50">{k}</div><div className="text-2xl font-bold">{v}</div></div>
        ))}
      </div>

      <section className="card space-y-4">
        <h2 className="font-semibold">Access codes</h2>
        <p className="text-sm text-black/60">Give beta testers or partners free access. Each code grants the chosen exams for the number of days, up to the max uses.</p>
        <form action={createAccessCode} className="grid gap-3 md:grid-cols-6 md:items-end">
          <div><label className="label">Code (blank = random)</label><input name="code" className="input uppercase" /></div>
          <div className="flex gap-3 text-sm md:col-span-1">
            <label className="flex items-center gap-1"><input type="checkbox" name="exams" value="CME-1B" defaultChecked /> 1B</label>
            <label className="flex items-center gap-1"><input type="checkbox" name="exams" value="CME-1A" /> 1A</label>
          </div>
          <div><label className="label">Days</label><input name="days" type="number" defaultValue={60} className="input" /></div>
          <div><label className="label">Max uses</label><input name="max_uses" type="number" defaultValue={10} className="input" /></div>
          <div><label className="label">Note</label><input name="note" className="input" /></div>
          <button className="btn-primary">Create code</button>
        </form>
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-black/50"><tr><th className="py-2">Code</th><th>Exams</th><th>Days</th><th>Used</th><th>Note</th></tr></thead>
          <tbody className="divide-y divide-black/5">
            {(codes ?? []).map((c) => (
              <tr key={c.code}><td className="py-2 font-mono">{c.code}</td><td>{c.exams.join(", ")}</td><td>{c.days}</td><td>{c.uses}/{c.max_uses}</td><td className="text-black/60">{c.note}</td></tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Reported questions ({flags?.length ?? 0})</h2>
        {(flags ?? []).length === 0 && <p className="text-sm text-black/50">No open reports.</p>}
        {(flags ?? []).map((f) => (
          <form key={f.id} action={resolveFlag} className="flex items-center gap-3 border-t border-black/5 pt-3 text-sm">
            <input type="hidden" name="id" value={f.id} />
            <span className="font-mono">{f.question_id}</span>
            <span className="flex-1 text-black/70">{f.note ?? "(no note)"}</span>
            <button className="btn-ghost">Resolve</button>
          </form>
        ))}
      </section>
    </div>
  );
}
