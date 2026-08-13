import "server-only";
import Stripe from "stripe";
import { isStripeConfigured, appUrl, platformFeePercent } from "@/config/env";

// Adaptador de pagos. Mientras STRIPE_SECRET_KEY no esté configurada, todas
// las operaciones caen en un modo simulado que permite probar el flujo de
// compra en local (SPEC #3 Módulo 5) sin cuenta de Stripe real.

let _stripe: Stripe | null = null;
function stripeClient(): Stripe {
  if (!_stripe) {
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  }
  return _stripe;
}

export interface CreateCheckoutSessionInput {
  courseId: string;
  courseTitle: string;
  priceCents: number;
  currency: string;
  studentId: string;
  studentEmail: string;
  couponPercentOff?: number;
}

export interface CheckoutSessionResult {
  url: string;
  sessionId: string;
  simulated: boolean;
}

export async function createCheckoutSession(
  input: CreateCheckoutSessionInput
): Promise<CheckoutSessionResult> {
  const finalPriceCents = input.couponPercentOff
    ? Math.round(input.priceCents * (1 - input.couponPercentOff / 100))
    : input.priceCents;

  if (!isStripeConfigured) {
    // Modo simulado: no se llama a Stripe. La página /checkout/simulate
    // completa la matrícula igual que lo haría el webhook real.
    const sessionId = `sim_${crypto.randomUUID()}`;
    const url = new URL("/checkout/simulate", appUrl);
    url.searchParams.set("session_id", sessionId);
    url.searchParams.set("course_id", input.courseId);
    url.searchParams.set("amount_cents", String(finalPriceCents));
    return { url: url.toString(), sessionId, simulated: true };
  }

  const stripe = stripeClient();
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: input.studentEmail,
    line_items: [
      {
        price_data: {
          currency: input.currency.toLowerCase(),
          product_data: { name: input.courseTitle },
          unit_amount: finalPriceCents,
        },
        quantity: 1,
      },
    ],
    metadata: {
      course_id: input.courseId,
      student_id: input.studentId,
    },
    success_url: `${appUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl}/courses/${input.courseId}?checkout=cancelled`,
  });

  return { url: session.url!, sessionId: session.id, simulated: false };
}

export function constructWebhookEvent(rawBody: string, signature: string): Stripe.Event {
  if (!isStripeConfigured || !process.env.STRIPE_WEBHOOK_SECRET) {
    throw new Error("Stripe no está configurado: no se pueden validar webhooks reales.");
  }
  return stripeClient().webhooks.constructEvent(
    rawBody,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET
  );
}

export interface RefundResult {
  status: "refunded" | "refund_pending";
  simulated: boolean;
}

export async function refundPayment(stripeSessionId: string): Promise<RefundResult> {
  if (!isStripeConfigured || stripeSessionId.startsWith("sim_")) {
    return { status: "refunded", simulated: true };
  }

  const stripe = stripeClient();
  try {
    const session = await stripe.checkout.sessions.retrieve(stripeSessionId);
    if (!session.payment_intent) {
      return { status: "refund_pending", simulated: false };
    }
    await stripe.refunds.create({
      payment_intent: session.payment_intent as string,
    });
    return { status: "refunded", simulated: false };
  } catch {
    return { status: "refund_pending", simulated: false };
  }
}

export async function createConnectOnboardingLink(
  instructorId: string,
  existingAccountId: string | null
): Promise<{ url: string; accountId: string } | { pendingConfiguration: true }> {
  if (!isStripeConfigured) {
    return { pendingConfiguration: true };
  }

  const stripe = stripeClient();
  const accountId =
    existingAccountId ??
    (
      await stripe.accounts.create({
        type: "express",
        metadata: { instructor_id: instructorId },
      })
    ).id;

  const link = await stripe.accountLinks.create({
    account: accountId,
    refresh_url: `${appUrl}/instructor/payouts?refresh=1`,
    return_url: `${appUrl}/instructor/payouts?connected=1`,
    type: "account_onboarding",
  });

  return { url: link.url, accountId };
}

export function calculateNetCents(grossCents: number): {
  platformFeeCents: number;
  netCents: number;
} {
  const platformFeeCents = Math.round((grossCents * platformFeePercent) / 100);
  return { platformFeeCents, netCents: grossCents - platformFeeCents };
}
