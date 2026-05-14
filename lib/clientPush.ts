"use client";

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const std = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(std);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function ensureServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  return navigator.serviceWorker.register("/sw.js");
}

export type SubscribeResult =
  | { ok: true; alreadyActive: boolean }
  | { ok: false; reason: "permission-denied" | "no-sw" | "no-key" | "exception" };

export async function subscribeToPush(): Promise<SubscribeResult> {
  try {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      return { ok: false, reason: "no-sw" };
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return { ok: false, reason: "permission-denied" };

    const keyRes = await fetch("/api/push/vapid-public-key");
    if (!keyRes.ok) return { ok: false, reason: "no-key" };
    const { publicKey } = (await keyRes.json()) as { publicKey: string };

    const reg = await ensureServiceWorker();
    if (!reg) return { ok: false, reason: "no-sw" };

    const existing = await reg.pushManager.getSubscription();
    const sub =
      existing ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      }));

    const json = sub.toJSON();
    await fetch("/api/push/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint: json.endpoint,
        keys: json.keys,
        userAgent: navigator.userAgent,
      }),
    });
    return { ok: true, alreadyActive: !!existing };
  } catch (err) {
    console.error("[push:subscribe]", err);
    return { ok: false, reason: "exception" };
  }
}

export async function unsubscribeFromPush(): Promise<boolean> {
  if (!("serviceWorker" in navigator)) return false;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return true;
  const endpoint = sub.endpoint;
  await sub.unsubscribe();
  await fetch(`/api/push/subscriptions?endpoint=${encodeURIComponent(endpoint)}`, {
    method: "DELETE",
  });
  return true;
}

export async function isPushActive(): Promise<boolean> {
  if (!("serviceWorker" in navigator)) return false;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return !!sub;
}
