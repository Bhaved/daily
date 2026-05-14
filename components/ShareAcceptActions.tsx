"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ShareAcceptActions({ shareId }: { shareId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const accept = async () => {
    setBusy(true);
    setErr(null);
    const res = await fetch(`/api/shares/${shareId}/accept`, { method: "POST" });
    setBusy(false);
    if (res.ok) {
      router.push("/todos");
    } else {
      const body = await res.json().catch(() => ({}));
      setErr(body.error ?? `Failed (${res.status})`);
    }
  };

  const decline = async () => {
    setBusy(true);
    setErr(null);
    const res = await fetch(`/api/shares/${shareId}/decline`, { method: "POST" });
    setBusy(false);
    if (res.ok) {
      router.push("/todos");
    } else {
      const body = await res.json().catch(() => ({}));
      setErr(body.error ?? `Failed (${res.status})`);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <button
          onClick={accept}
          disabled={busy}
          className="h-9 px-4 rounded-md bg-[var(--foreground)] text-[var(--background)] text-sm disabled:opacity-60"
        >
          Accept
        </button>
        <button
          onClick={decline}
          disabled={busy}
          className="h-9 px-4 rounded-md border border-[var(--border)] text-sm disabled:opacity-60"
        >
          Decline
        </button>
      </div>
      {err && <p className="text-xs text-red-500">{err}</p>}
    </div>
  );
}
