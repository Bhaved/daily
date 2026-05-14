import webpush, { type PushSubscription } from "web-push";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";

let configured = false;

function configure(): boolean {
  if (configured) return true;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!pub || !priv || !subject) return false;
  webpush.setVapidDetails(subject, pub, priv);
  configured = true;
  return true;
}

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

export async function sendPush(
  sub: { id: string; endpoint: string; p256dh: string; auth: string },
  payload: PushPayload
): Promise<{ ok: boolean; gone: boolean }> {
  if (!configure()) {
    console.log("[push:noop]", sub.endpoint, "—", payload.title);
    return { ok: false, gone: false };
  }
  const subscription: PushSubscription = {
    endpoint: sub.endpoint,
    keys: { p256dh: sub.p256dh, auth: sub.auth },
  };
  try {
    await webpush.sendNotification(subscription, JSON.stringify(payload));
    await db
      .update(pushSubscriptions)
      .set({ lastSeenAt: new Date() })
      .where(eq(pushSubscriptions.id, sub.id));
    return { ok: true, gone: false };
  } catch (err: unknown) {
    const status = (err as { statusCode?: number } | null)?.statusCode;
    const gone = status === 404 || status === 410;
    if (gone) {
      await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, sub.id));
    } else {
      console.error("[push:fail]", status, err);
    }
    return { ok: false, gone };
  }
}

export function vapidPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY ?? null;
}
