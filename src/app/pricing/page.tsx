import { getDict } from "@/lib/i18n";
import { getUser } from "@/lib/supabase/server";
import { checkout } from "@/lib/actions";
import { getPaymentProvider } from "@/lib/payments";
import RedeemForm from "./redeem";

export default async function Pricing({ searchParams }: { searchParams: Promise<{ soon?: string }> }) {
  const sp = await searchParams;
  const { t, locale } = await getDict();
  const { supabase, user } = await getUser();
  const { data: plans } = await supabase.from("plans").select("*").eq("active", true).order("sort");
  const live = Boolean(getPaymentProvider());
  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold">{t.plansTitle}</h1>
        <p className="mt-2 text-black/60">{t.plansSub}</p>
      </div>
      {(!live || sp.soon) && <p className="mx-auto max-w-xl rounded-xl bg-amber-50 p-3 text-center text-sm text-amber-800">{t.paymentsSoon}</p>}
      <div className="grid gap-4 md:grid-cols-3">
        {(plans ?? []).map((p, i) => (
          <form key={p.code} action={checkout} className={`card flex flex-col gap-3 ${i === 2 ? "border-brand-500/40 ring-1 ring-brand-500/30" : ""}`}>
            <input type="hidden" name="plan" value={p.code} />
            <h2 className="font-semibold">{locale === "ar" ? p.name_ar : p.name_en}</h2>
            <div className="text-4xl font-bold">{Number(p.price_sar)} <span className="text-base font-medium text-black/50">{t.sar}</span></div>
            <p className="text-sm text-black/50">{p.days} {t.days}</p>
            <p className="flex-1 text-sm text-black/70">✓ {t.allIncludes}</p>
            <button className="btn-primary" disabled={!live}>{t.buy}</button>
          </form>
        ))}
      </div>
      <p className="text-center text-sm text-black/50">{t.freeIncludes}</p>
      <div className="mx-auto max-w-md">
        <RedeemForm t={t} signedIn={Boolean(user)} />
      </div>
    </div>
  );
}
