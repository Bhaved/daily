"use client";

import { useState } from "react";

type Todo = { id: string; title: string };

type Props = {
  todo: Todo;
  onClose: () => void;
};

export function ShareModal({ todo, onClose }: Props) {
  const [emails, setEmails] = useState("");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const list = emails
      .split(/[,;\s\n]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (list.length === 0) {
      setResult("Enter at least one email.");
      return;
    }
    setSending(true);
    setResult(null);
    try {
      const res = await fetch(`/api/todos/${todo.id}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipients: list,
          note: note.trim() || undefined,
        }),
      });
      if (res.ok) {
        const { shares } = (await res.json()) as { shares: unknown[] };
        setResult(`Sent to ${shares.length} recipient${shares.length === 1 ? "" : "s"}.`);
        setEmails("");
        setNote("");
        setTimeout(onClose, 1200);
      } else {
        const err = await res.json().catch(() => ({}));
        setResult(`Failed: ${err.error ?? res.status}`);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <form
        onSubmit={send}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-lg border border-[var(--border)] bg-[var(--background)] p-4 space-y-3"
      >
        <div className="text-sm font-medium">
          Send &quot;{todo.title}&quot;
        </div>

        <label className="block text-xs space-y-1">
          <span className="text-[var(--muted-foreground)]">
            Recipients (comma- or space-separated)
          </span>
          <textarea
            value={emails}
            onChange={(e) => setEmails(e.target.value)}
            placeholder="alice@example.com, bob@example.com"
            rows={2}
            className="w-full rounded-md border border-[var(--border)] bg-transparent px-2 py-1.5 text-sm"
            autoFocus
          />
        </label>

        <label className="block text-xs space-y-1">
          <span className="text-[var(--muted-foreground)]">Optional note</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Anything you want them to see"
            className="w-full rounded-md border border-[var(--border)] bg-transparent px-2 py-1.5 text-sm"
          />
        </label>

        {result && (
          <p className="text-xs text-[var(--muted-foreground)]">{result}</p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rounded-md border border-[var(--border)] text-xs"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={sending}
            className="h-8 px-3 rounded-md bg-[var(--foreground)] text-[var(--background)] text-xs hover:opacity-90 disabled:opacity-60"
          >
            {sending ? "Sending…" : "Send"}
          </button>
        </div>

        <p className="text-[10px] text-[var(--muted-foreground)]">
          Recipients who don&apos;t have an account will get an email invite. The
          recipient receives an independent copy on accept.
        </p>
      </form>
    </div>
  );
}
