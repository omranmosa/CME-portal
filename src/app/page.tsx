import Link from "next/link";
import { redirect } from "next/navigation";
import { getDict } from "@/lib/i18n";
import { getUser } from "@/lib/supabase/server";

export default async function Home() {
  const { user } = await getUser();
  if (user) redirect("/dashboard");
  const { t } = await getDict();
  const features = [
    [t.f1t, t.f1d], [t.f2t, t.f2d], [t.f3t, t.f3d],
    [t.f4t, t.f4d], [t.f5t, t.f5d], [t.f6t, t.f6d],
  ];
  return (
    <div className="space-y-14">
      <section className="grid items-center gap-8 pt-4 md:grid-cols-2">
        <div className="space-y-5">
          <span className="inline-block rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">CME-1A · CME-1B</span>
          <h1 className="text-3xl font-bold leading-tight sm:text-5xl">{t.tagline}</h1>
          <p className="text-lg text-black/60">{t.heroSub}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/login?mode=signup" className="btn-primary px-6 py-3 text-base">{t.startFree}</Link>
            <Link href="/pricing" className="btn-ghost px-6 py-3 text-base">{t.seePlans}</Link>
          </div>
        </div>
        <div className="card space-y-4">
          <div className="flex items-center justify-between text-sm text-black/50">
            <span>{t.readiness}</span><span>CME-1B</span>
          </div>
          <div className="text-5xl font-bold text-brand-600">38<span className="text-2xl text-black/30">/50</span></div>
          {[["1", 0.82], ["4", 0.64], ["6", 0.48]].map(([c, v]) => (
            <div key={String(c)}>
              <div className="mb-1 flex justify-between text-xs text-black/50"><span>{t.chapter} {c}</span><span>{Math.round(Number(v) * 100)}%</span></div>
              <div className="h-2 rounded-full bg-black/5"><div className="h-2 rounded-full bg-brand-500" style={{ width: `${Number(v) * 100}%` }} /></div>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-5 text-2xl font-bold">{t.features}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(([title, desc]) => (
            <div key={title} className="card">
              <h3 className="mb-1 font-semibold">{title}</h3>
              <p className="text-sm text-black/60">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
