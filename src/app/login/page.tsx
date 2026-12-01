import { getDict } from "@/lib/i18n";
import LoginForm from "./form";

export default async function Login({ searchParams }: { searchParams: Promise<{ mode?: string; next?: string }> }) {
  const sp = await searchParams;
  const { t } = await getDict();
  return <LoginForm t={t} initialMode={sp.mode === "signup" ? "signup" : "signin"} next={sp.next ?? "/dashboard"} />;
}
