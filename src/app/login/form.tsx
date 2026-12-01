"use client";
import { useActionState, useState } from "react";
import type { Dict } from "@/lib/i18n";
import { authAction } from "./actions";

export default function LoginForm({ t, initialMode, next }: { t: Dict; initialMode: "signin" | "signup"; next: string }) {
  const [mode, setMode] = useState(initialMode);
  const [state, action, pending] = useActionState(authAction, null as null | { error?: string; sent?: boolean });
  return (
    <div className="mx-auto max-w-sm">
      <div className="card space-y-4">
        <h1 className="text-xl font-bold">{mode === "signup" ? t.signUp : t.signIn}</h1>
        {state?.sent ? (
          <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">{t.checkEmail}</p>
        ) : (
          <form action={action} className="space-y-3">
            <input type="hidden" name="mode" value={mode} />
            <input type="hidden" name="next" value={next} />
            <div><label className="label">{t.email}</label><input className="input" name="email" type="email" required dir="ltr" autoComplete="email" /></div>
            <div><label className="label">{t.password}</label><input className="input" name="password" type="password" required minLength={8} dir="ltr" autoComplete={mode === "signup" ? "new-password" : "current-password"} /></div>
            {state?.error && <p className="text-sm text-red-600">{t.authError}</p>}
            <button className="btn-primary w-full" disabled={pending}>{mode === "signup" ? t.signUp : t.signIn}</button>
          </form>
        )}
        <button className="w-full text-sm text-brand-700" onClick={() => setMode(mode === "signup" ? "signin" : "signup")}>
          {mode === "signup" ? `${t.haveAccount} ${t.signIn}` : `${t.noAccount} ${t.signUp}`}
        </button>
      </div>
    </div>
  );
}
