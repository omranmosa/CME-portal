import { NextResponse } from "next/server";
import { getPaymentProvider } from "@/lib/payments";
import { createServiceClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const provider = getPaymentProvider();
  if (!provider) return NextResponse.json({ ok: false }, { status: 404 });
  const result = await provider.parseWebhook(req);
  if (!result) return NextResponse.json({ ok: false }, { status: 400 });
  if (result.paid) {
    const db = createServiceClient();
    await db.rpc("mark_payment_paid", { p_payment: result.paymentId, p_ref: result.providerRef });
  }
  return NextResponse.json({ ok: true });
}
