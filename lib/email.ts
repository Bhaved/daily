type SendArgs = {
  to: string;
  subject: string;
  html: string;
  text?: string;
};

const RESEND_ENDPOINT = "https://api.resend.com/emails";

/**
 * Send a transactional email via Resend's HTTP API. If RESEND_API_KEY is not
 * configured, the email is logged and discarded — callers don't need to know.
 */
export async function sendEmail(args: SendArgs): Promise<{ ok: boolean; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    console.log("[email:noop]", args.to, "—", args.subject);
    return { ok: false, reason: "email-not-configured" };
  }
  try {
    const res = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: args.to,
        subject: args.subject,
        html: args.html,
        text: args.text,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error("[email:fail]", res.status, body);
      return { ok: false, reason: `provider-${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    console.error("[email:throw]", err);
    return { ok: false, reason: "exception" };
  }
}

export function appOrigin(): string {
  return (
    process.env.APP_ORIGIN ??
    process.env.NEXTAUTH_URL ??
    "http://localhost:3000"
  ).replace(/\/$/, "");
}
