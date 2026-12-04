// Sandbox email/calendar provider — logs instead of sending, for local/dev/CI.
export async function sendEmail(to: string, subject: string, body: string) {
  console.log(`[email-sandbox] to=${to} subject="${subject}" body="${body.slice(0, 80)}"`);
  return { status: 'queued', sandbox: true };
}
