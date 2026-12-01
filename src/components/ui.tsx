export function Bar({ value, tone }: { value: number | null; tone?: "auto" }) {
  const v = value ?? 0;
  const color = value === null ? "bg-black/10" : v >= 0.75 ? "bg-brand-500" : v >= 0.55 ? "bg-amber-400" : "bg-rose-400";
  return (
    <div className="h-2 w-full rounded-full bg-black/5" data-tone={tone}>
      <div className={`h-2 rounded-full ${color}`} style={{ width: `${Math.max(v * 100, value === null ? 0 : 3)}%` }} />
    </div>
  );
}

export function Ring({ value, max, pass }: { value: number; max: number; pass: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const pct = Math.min(value / max, 1);
  const ok = value >= pass;
  return (
    <svg viewBox="0 0 120 120" className="h-32 w-32">
      <circle cx="60" cy="60" r={r} fill="none" stroke="#0000000d" strokeWidth="10" />
      <circle cx="60" cy="60" r={r} fill="none" stroke={ok ? "#12805c" : "#f59e0b"} strokeWidth="10" strokeLinecap="round"
        strokeDasharray={`${pct * c} ${c}`} transform="rotate(-90 60 60)" />
      <text x="60" y="58" textAnchor="middle" className="fill-current text-[26px] font-bold">{value}</text>
      <text x="60" y="80" textAnchor="middle" className="fill-black/40 text-[12px]">/ {max}</text>
    </svg>
  );
}

export function fmtDate(d: string, locale: string) {
  return new Date(d).toLocaleDateString(locale === "ar" ? "ar-SA-u-ca-gregory" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
}
