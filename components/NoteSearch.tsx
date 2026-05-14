"use client";

import Link from "next/link";
import { useState, useEffect } from "react";

type Result = { id: string; date: string; body: string };

export function NoteSearch() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    const id = setTimeout(async () => {
      try {
        const res = await fetch(`/api/notes?q=${encodeURIComponent(term)}`);
        if (res.ok) setResults(await res.json());
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(id);
  }, [q]);

  return (
    <div className="space-y-2">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search your notes…"
        className="w-full h-10 rounded-md border border-[var(--border)] bg-transparent px-3 text-sm outline-none focus:ring-1 focus:ring-[var(--accent)]"
      />
      {q.trim().length >= 2 && (
        <div className="rounded-md border border-[var(--border)] divide-y divide-[var(--border)]">
          {loading && <div className="p-3 text-sm text-[var(--muted-foreground)]">Searching…</div>}
          {!loading && results.length === 0 && (
            <div className="p-3 text-sm text-[var(--muted-foreground)]">No matches.</div>
          )}
          {results.map((r) => {
            const idx = r.body.toLowerCase().indexOf(q.toLowerCase());
            const snippet =
              idx >= 0
                ? r.body.slice(Math.max(0, idx - 30), Math.min(r.body.length, idx + 80))
                : r.body.slice(0, 100);
            return (
              <Link
                key={r.id}
                href={`/notes/${r.date}`}
                className="block p-3 hover:bg-[var(--muted)]"
              >
                <div className="text-xs text-[var(--muted-foreground)]">{r.date}</div>
                <div className="text-sm mt-1 line-clamp-1">{snippet}</div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
