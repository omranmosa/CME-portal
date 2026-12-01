import { moyasar } from "./moyasar";

export type CheckoutInput = {
  paymentId: string;
  amountSar: number;
  description: string;
  email?: string;
};

export type WebhookResult = { paymentId: string; providerRef: string; paid: boolean } | null;

/** Every payment provider implements this. Add Tap or others the same way. */
export interface PaymentProvider {
  name: string;
  /** Returns a hosted checkout URL to redirect the learner to. */
  createCheckout(input: CheckoutInput): Promise<string>;
  /** Verifies a webhook request and returns which payment it refers to. */
  parseWebhook(req: Request): Promise<WebhookResult>;
}

/** Returns null while PAYMENT_PROVIDER is "none" (no merchant account yet). */
export function getPaymentProvider(): PaymentProvider | null {
  switch (process.env.PAYMENT_PROVIDER) {
    case "moyasar":
      return moyasar;
    default:
      return null;
  }
}
