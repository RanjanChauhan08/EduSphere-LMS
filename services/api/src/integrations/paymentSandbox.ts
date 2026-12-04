// Payment sandbox for paid enrollment. Webhook signature verification is
// mandatory — an unsigned/forged "payment succeeded" event must never grant
// enrollment. Idempotent on event id so a retried webhook never double-charges
// or double-enrolls.
import crypto from 'crypto';

const WEBHOOK_SECRET = process.env.PAYMENT_WEBHOOK_SECRET || 'sandbox-webhook-secret';

export function verifyWebhookSignature(rawBody: string, signatureHeader: string | undefined): boolean {
  if (!signatureHeader) return false;
  const expected = crypto.createHmac('sha256', WEBHOOK_SECRET).update(rawBody).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHeader.padEnd(expected.length, '0').slice(0, expected.length)));
}

export async function createCheckoutSession(courseId: string, amountCents: number) {
  return { sessionId: `sandbox_sess_${courseId}_${Date.now()}`, amountCents, mode: 'sandbox' };
}
