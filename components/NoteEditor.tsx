"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Status = "idle" | "saving" | "saved" | "error";

export function NoteEditor({ date, initialBody }: { date: string; initialBody: string }) {
  const [body, setBody] = useState(initialBody);
  const [status, setStatus] = useState<Status>("idle");
  const [preview, setPreview] = useState(false);
  const savedRef = useRef(initialBody);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const save = async (next: string) => {
    if (next === savedRef.current) return;
    setStatus("saving");
    try {
      const res = await fetch(`/api/notes/${date}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: next }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      savedRef.current = next;
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  };

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => save(body), 5000);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [body]);

  // Save on tab close
  useEffect(() => {
    const handler = () => {
      if (body !== savedRef.current) {
        navigator.sendBeacon?.(
          `/api/notes/${date}`,
          new Blob([JSON.stringify({ body })], { type: "application/json" })
        );
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [body, date]);

  const statusLabel = {
    idle: " ",
    saving: "Saving…",
    saved: "Saved",
    error: "Save failed — retrying",
  }[status];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <button
          onClick={() => setPreview((p) => !p)}
          className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
        >
          {preview ? "Edit" : "Preview"}
        </button>
        <span className="text-xs text-[var(--muted-foreground)]">{statusLabel}</span>
      </div>
      {preview ? (
        <article className="prose dark:prose-invert max-w-none min-h-[60vh] border border-[var(--border)] rounded-lg p-4">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{body || "_Empty note_"}</ReactMarkdown>
        </article>
      ) : (
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onBlur={() => save(body)}
          placeholder="What happened today?"
          className="w-full min-h-[60vh] resize-y rounded-lg border border-[var(--border)] bg-transparent p-4 font-mono text-sm leading-6 outline-none focus:ring-1 focus:ring-[var(--accent)]"
        />
      )}
    </div>
  );
}
