"use client";
import { useActionState } from "react";
import Link from "next/link";
import type { Dict } from "@/lib/i18n";
import { redeemCode } from "@/lib/actions";

export default function RedeemForm({ t, signedIn }: { t: Dict; signedIn: boolean }) {
  const [state, action, pending] = useActionState(redeemCode, null as null | { ok: boolean; done: boolean });
  return (
    <div className="card space-y-3">
      <h2 className="font-semibold">{t.haveCode}</h2>
      {!signedIn ? (
        <Link href="/login?next=/pricing" className="btn-primary w-full">{t.signIn}</Link>
      ) : (
        <form action={action} className="flex gap-2">
          <input name="code" className="input uppercase" dir="ltr" required />
          <button className="btn-primary" disabled={pending}>{t.redeem}</button>
        </form>
      )}
      {state?.done && <p className={`text-sm ${state.ok ? "text-brand-700" : "text-rose-600"}`}>{state.ok ? t.codeOk : t.codeBad}</p>}
    </div>
  );
}
