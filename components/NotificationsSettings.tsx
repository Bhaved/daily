"use client";

import { useEffect, useState } from "react";
import { isPushActive, subscribeToPush, unsubscribeFromPush } from "@/lib/clientPush";

type Prefs = {
  timezone: string;
  emailRemindersEnabled: boolean;
  email: string | null;
};

type DeviceRow = {
  id: string;
  endpoint: string;
  userAgent: string | null;
  lastSeenAt: string | number | Date | null;
};

export function NotificationsSettings() {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [pushOn, setPushOn] = useState<boolean | null>(null);
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const reload = async () => {
    const [p, d, on] = await Promise.all([
      fetch("/api/me/preferences").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/push/subscriptions").then((r) => (r.ok ? r.json() : [])),
      isPushActive(),
    ]);
    setPrefs(p);
    setDevices(d);
    setPushOn(on);
  };

  useEffect(() => {
    reload();
  }, []);

  const enablePush = async () => {
    setBusy(true);
    setMsg(null);
    const res = await subscribeToPush();
    setBusy(false);
    if (res.ok) {
      setMsg("Notifications enabled on this browser.");
    } else if (res.reason === "permission-denied") {
      setMsg("You denied notification permission for this site.");
    } else if (res.reason === "no-key") {
      setMsg("Push isn't configured on the server yet (missing VAPID keys).");
    } else if (res.reason === "no-sw") {
      setMsg("This browser doesn't support web push.");
    } else {
      setMsg("Couldn't enable notifications.");
    }
    reload();
  };

  const disablePush = async () => {
    setBusy(true);
    await unsubscribeFromPush();
    setBusy(false);
    setMsg("Notifications disabled on this browser.");
    reload();
  };

  const toggleEmail = async (v: boolean) => {
    setBusy(true);
    const res = await fetch("/api/me/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailRemindersEnabled: v }),
    });
    setBusy(false);
    if (res.ok) {
      setPrefs((p) => (p ? { ...p, emailRemindersEnabled: v } : p));
    }
  };

  const removeDevice = async (id: string) => {
    const res = await fetch(`/api/push/subscriptions/${id}`, { method: "DELETE" });
    if (res.ok) reload();
  };

  const setBrowserTimezone = async () => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const res = await fetch("/api/me/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timezone: tz }),
    });
    if (res.ok) {
      setPrefs((p) => (p ? { ...p, timezone: tz } : p));
      setMsg(`Timezone set to ${tz}.`);
    }
  };

  if (!prefs) {
    return <div className="text-sm text-[var(--muted-foreground)]">Loading…</div>;
  }

  return (
    <div className="space-y-6 text-sm">
      <section className="space-y-2">
        <h2 className="font-medium">Web Push</h2>
        <p className="text-xs text-[var(--muted-foreground)]">
          Get a system notification when a reminder fires. Enable per browser.
        </p>
        {pushOn === null ? null : pushOn ? (
          <button
            onClick={disablePush}
            disabled={busy}
            className="h-8 px-3 rounded-md border border-[var(--border)] text-xs"
          >
            Disable on this browser
          </button>
        ) : (
          <button
            onClick={enablePush}
            disabled={busy}
            className="h-8 px-3 rounded-md bg-[var(--foreground)] text-[var(--background)] text-xs"
          >
            Enable on this browser
          </button>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Email reminders</h2>
        <p className="text-xs text-[var(--muted-foreground)]">
          Sent to {prefs.email ?? "your email"}.
        </p>
        <label className="inline-flex items-center gap-2">
          <input
            type="checkbox"
            checked={prefs.emailRemindersEnabled}
            onChange={(e) => toggleEmail(e.target.checked)}
            disabled={busy}
            className="accent-[var(--accent)]"
          />
          <span className="text-xs">Send me email reminders</span>
        </label>
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Timezone</h2>
        <p className="text-xs text-[var(--muted-foreground)]">
          Reminders fire in <code>{prefs.timezone}</code>.
        </p>
        <button
          onClick={setBrowserTimezone}
          className="h-8 px-3 rounded-md border border-[var(--border)] text-xs"
        >
          Set to this browser&apos;s timezone
        </button>
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Registered devices</h2>
        {devices.length === 0 ? (
          <p className="text-xs text-[var(--muted-foreground)]">No devices.</p>
        ) : (
          <ul className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-lg">
            {devices.map((d) => (
              <li key={d.id} className="p-3 flex items-center gap-3">
                <span className="text-xs flex-1 truncate" title={d.userAgent ?? ""}>
                  {d.userAgent ?? "Unknown device"}
                </span>
                <button
                  onClick={() => removeDevice(d.id)}
                  className="text-xs text-red-500 hover:underline"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {msg && <p className="text-xs text-[var(--muted-foreground)]">{msg}</p>}
    </div>
  );
}
