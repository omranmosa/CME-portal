import type { PaymentProvider } from "./index";

// Moyasar hosted invoices: https://docs.moyasar.com/
// Amounts are in halalas (1 SAR = 100). Supports mada, Visa, Mastercard, Apple Pay, STC Pay.
const API = "https://api.moyasar.com/v1";

function auth() {
  const key = process.env.MOYASAR_SECRET_KEY;
  if (!key) throw new Error("MOYASAR_SECRET_KEY is not set");
  return "Basic " + Buffer.from(key + ":").toString("base64");
}

export const moyasar: PaymentProvider = {
  name: "moyasar",

  async createCheckout({ paymentId, amountSar, description }) {
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
    const res = await fetch(`${API}/invoices`, {
      method: "POST",
      headers: { Authorization: auth(), "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: Math.round(amountSar * 100),
        currency: "SAR",
        description,
        callback_url: `${site}/api/payments/webhook`,
        success_url: `${site}/dashboard?paid=1`,
        back_url: `${site}/pricing`,
        metadata: { payment_id: paymentId },
      }),
    });
    if (!res.ok) throw new Error(`Moyasar error ${res.status}`);
    const invoice = (await res.json()) as { url: string };
    return invoice.url;
  },

  async parseWebhook(req) {
    const body = (await req.json()) as {
      secret_token?: string;
      type?: string;
      data?: { id: string; status: string; invoice_id?: string; metadata?: { payment_id?: string } };
    };
    if (!process.env.MOYASAR_WEBHOOK_SECRET || body.secret_token !== process.env.MOYASAR_WEBHOOK_SECRET) return null;
    const d = body.data;
    if (!d) return null;
    let paymentId = d.metadata?.payment_id;
    if (!paymentId && d.invoice_id) {
      const inv = await fetch(`${API}/invoices/${d.invoice_id}`, { headers: { Authorization: auth() } });
      paymentId = ((await inv.json()) as { metadata?: { payment_id?: string } }).metadata?.payment_id;
    }
    if (!paymentId) return null;
    // Never trust the webhook body alone: re-fetch the payment from Moyasar.
    const check = await fetch(`${API}/payments/${d.id}`, { headers: { Authorization: auth() } });
    const p = (await check.json()) as { status: string };
    return { paymentId, providerRef: d.id, paid: p.status === "paid" };
  },
};
