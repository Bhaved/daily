"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type InboxRow = {
  id: string;
  status: "pending" | "accepted" | "declined" | "revoked" | "expired";
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  priority: "low" | "med" | "high";
  note: string | null;
  createdAt: string | number | Date;
  expiresAt: string | number | Date;
  senderName: string | null;
  senderEmail: string | null;
};

type SentRow = {
  id: string;
  status: InboxRow["status"];
  title: string;
  recipientEmail: string;
  recipientUserId: string | null;
  note: string | null;
  createdAt: string | number | Date;
  expiresAt: string | number | Date;
};

const STATUS_COLOR: Record<InboxRow["status"], string> = {
  pending: "text-amber-500",
  accepted: "text-emerald-500",
  declined: "text-zinc-400",
  revoked: "text-zinc-400",
  expired: "text-zinc-400",
};

export function SharedTodos() {
  const [tab, setTab] = useState<"inbox" | "sent">("inbox");
  const [inbox, setInbox] = useState<InboxRow[]>([]);
  const [sent, setSent] = useState<SentRow[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = async () => {
    setLoading(true);
    try {
      const url = tab === "inbox" ? "/api/shares?box=inbox&include=all" : "/api/shares?box=sent";
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (tab === "inbox") setInbox(data);
      else setSent(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const accept = async (id: string) => {
    const res = await fetch(`/api/shares/${id}/accept`, { method: "POST" });
    if (res.ok) reload();
  };
  const decline = async (id: string) => {
    const res = await fetch(`/api/shares/${id}/decline`, { method: "POST" });
    if (res.ok) reload();
  };
  const revoke = async (id: string) => {
    const res = await fetch(`/api/shares/${id}/revoke`, { method: "POST" });
    if (res.ok) reload();
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-1">
        {(["inbox", "sent"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "text-xs px-3 py-1.5 rounded-md border capitalize",
              tab === t
                ? "border-[var(--foreground)] bg-[var(--foreground)] text-[var(--background)]"
                : "border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            )}
          >
            {t === "inbox" ? "Shared with me" : "Sent"}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-sm text-[var(--muted-foreground)]">Loading…</div>
      ) : tab === "inbox" ? (
        <InboxList items={inbox} onAccept={accept} onDecline={decline} />
      ) : (
        <SentList items={sent} onRevoke={revoke} />
      )}
    </div>
  );
}

function InboxList({
  items,
  onAccept,
  onDecline,
}: {
  items: InboxRow[];
  onAccept: (id: string) => void;
  onDecline: (id: string) => void;
}) {
  if (items.length === 0) {
    return (
      <div className="text-sm text-[var(--muted-foreground)] py-6 text-center">
        Nothing here.
      </div>
    );
  }
  return (
    <ul className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-lg">
      {items.map((r) => (
        <li key={r.id} className="p-3 space-y-1">
          <div className="flex items-center gap-3">
            <span className="text-sm flex-1">{r.title}</span>
            <span className={cn("text-xs", STATUS_COLOR[r.status])}>{r.status}</span>
          </div>
          <div className="text-xs text-[var(--muted-foreground)]">
            From {r.senderName ?? r.senderEmail ?? "someone"}
            {r.dueDate && (
              <>
                {" "}
                · Due {r.dueDate}
                {r.dueTime ? ` ${r.dueTime}` : ""}
              </>
            )}
            {" · "}priority {r.priority}
          </div>
          {r.note && (
            <div className="text-xs text-[var(--muted-foreground)] italic">
              &quot;{r.note}&quot;
            </div>
          )}
          {r.status === "pending" && (
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => onAccept(r.id)}
                className="h-7 px-3 rounded-md bg-[var(--foreground)] text-[var(--background)] text-xs"
              >
                Accept
              </button>
              <button
                onClick={() => onDecline(r.id)}
                className="h-7 px-3 rounded-md border border-[var(--border)] text-xs"
              >
                Decline
              </button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function SentList({
  items,
  onRevoke,
}: {
  items: SentRow[];
  onRevoke: (id: string) => void;
}) {
  if (items.length === 0) {
    return (
      <div className="text-sm text-[var(--muted-foreground)] py-6 text-center">
        Nothing sent yet.
      </div>
    );
  }
  return (
    <ul className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-lg">
      {items.map((r) => (
        <li key={r.id} className="p-3 space-y-1">
          <div className="flex items-center gap-3">
            <span className="text-sm flex-1">{r.title}</span>
            <span className={cn("text-xs", STATUS_COLOR[r.status])}>{r.status}</span>
          </div>
          <div className="text-xs text-[var(--muted-foreground)]">
            To {r.recipientEmail}
            {r.recipientUserId ? "" : " · invited"}
          </div>
          {r.note && (
            <div className="text-xs text-[var(--muted-foreground)] italic">
              &quot;{r.note}&quot;
            </div>
          )}
          {r.status === "pending" && (
            <div className="pt-1">
              <button
                onClick={() => onRevoke(r.id)}
                className="h-7 px-3 rounded-md border border-[var(--border)] text-xs text-red-500"
              >
                Revoke
              </button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
