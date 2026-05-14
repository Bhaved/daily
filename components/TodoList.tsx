"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { ReminderPopover } from "./ReminderPopover";
import { ShareModal } from "./ShareModal";

type Todo = {
  id: string;
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  priority: "low" | "med" | "high";
  done: boolean;
  order: number;
  reminderLeadMinutes: number | null;
};

const FILTERS = ["today", "upcoming", "overdue", "completed", "all"] as const;
type Filter = (typeof FILTERS)[number];

const PRIORITY_COLOR: Record<Todo["priority"], string> = {
  low: "text-zinc-400",
  med: "text-amber-500",
  high: "text-red-500",
};

export function TodoList() {
  const [filter, setFilter] = useState<Filter>("today");
  const [items, setItems] = useState<Todo[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [reminderFor, setReminderFor] = useState<Todo | null>(null);
  const [shareFor, setShareFor] = useState<Todo | null>(null);

  const load = async (f: Filter) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/todos?filter=${f}`);
      if (res.ok) setItems(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(filter);
  }, [filter]);

  // One-time per session: sync the user's browser timezone server-side so
  // reminders compute correctly.
  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!tz || localStorage.getItem("daily:tz") === tz) return;
      fetch("/api/me/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timezone: tz }),
      })
        .then((r) => {
          if (r.ok) localStorage.setItem("daily:tz", tz);
        })
        .catch(() => {});
    } catch {
      /* no-op */
    }
  }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    setTitle("");
    const res = await fetch("/api/todos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: t }),
    });
    if (res.ok) {
      const created: Todo = await res.json();
      setItems((prev) => [created, ...prev]);
    }
  };

  const toggle = async (todo: Todo) => {
    const nextDone = !todo.done;
    setItems((prev) => prev.map((t) => (t.id === todo.id ? { ...t, done: nextDone } : t)));
    await fetch(`/api/todos/${todo.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ done: nextDone }),
    });
    const removeFromView =
      (filter !== "all" && filter !== "completed" && nextDone) ||
      (filter === "completed" && !nextDone);
    if (removeFromView) {
      setItems((prev) => prev.filter((t) => t.id !== todo.id));
    }
  };

  const remove = async (id: string) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
    await fetch(`/api/todos/${id}`, { method: "DELETE" });
  };

  const onDrop = async (overIdx: number) => {
    if (dragIdx === null || dragIdx === overIdx) return;
    const next = items.slice();
    const [moved] = next.splice(dragIdx, 1);
    next.splice(overIdx, 0, moved);
    setItems(next);
    setDragIdx(null);
    await fetch("/api/todos/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: next.map((t) => t.id) }),
    });
  };

  const onReminderSaved = (updated: Todo) => {
    setItems((prev) => prev.map((t) => (t.id === updated.id ? { ...t, ...updated } : t)));
    setReminderFor(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "text-xs px-3 py-1.5 rounded-md border capitalize",
              filter === f
                ? "border-[var(--foreground)] bg-[var(--foreground)] text-[var(--background)]"
                : "border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            )}
          >
            {f}
          </button>
        ))}
      </div>

      <form onSubmit={add} className="flex gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a todo and hit Enter"
          className="flex-1 h-10 rounded-md border border-[var(--border)] bg-transparent px-3 text-sm outline-none focus:ring-1 focus:ring-[var(--accent)]"
        />
        <button
          type="submit"
          className="h-10 px-4 rounded-md bg-[var(--foreground)] text-[var(--background)] text-sm hover:opacity-90"
        >
          Add
        </button>
      </form>

      {loading ? (
        <div className="text-sm text-[var(--muted-foreground)]">Loading…</div>
      ) : items.length === 0 ? (
        <div className="text-sm text-[var(--muted-foreground)] py-6 text-center">
          Nothing here.
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-lg">
          {items.map((t, idx) => (
            <li
              key={t.id}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => onDrop(idx)}
              className="flex items-center gap-3 p-3 group hover:bg-[var(--muted)]"
            >
              <input
                type="checkbox"
                checked={t.done}
                onChange={() => toggle(t)}
                className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
              />
              <span
                className={cn(
                  "text-sm flex-1",
                  t.done && "line-through text-[var(--muted-foreground)]"
                )}
              >
                {t.title}
              </span>
              {t.dueDate && (
                <span className="text-xs text-[var(--muted-foreground)]">
                  {t.dueDate}
                  {t.dueTime ? ` ${t.dueTime}` : ""}
                </span>
              )}
              <span className={cn("text-xs", PRIORITY_COLOR[t.priority])}>
                ● {t.priority}
              </span>
              <button
                onClick={() => setReminderFor(t)}
                className={cn(
                  "text-xs px-1.5 hover:text-[var(--foreground)]",
                  t.reminderLeadMinutes != null
                    ? "text-amber-500"
                    : "text-[var(--muted-foreground)] opacity-0 group-hover:opacity-100"
                )}
                aria-label="Set reminder"
                title={
                  t.reminderLeadMinutes != null
                    ? "Reminder set"
                    : "Set reminder"
                }
              >
                🔔
              </button>
              <button
                onClick={() => setShareFor(t)}
                className="text-xs px-1.5 text-[var(--muted-foreground)] opacity-0 group-hover:opacity-100 hover:text-[var(--foreground)]"
                aria-label="Send to someone"
                title="Send to someone"
              >
                ↗
              </button>
              <button
                onClick={() => remove(t.id)}
                className="text-xs text-[var(--muted-foreground)] opacity-0 group-hover:opacity-100 hover:text-red-500"
                aria-label="Delete todo"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      {reminderFor && (
        <ReminderPopover
          todo={reminderFor}
          onClose={() => setReminderFor(null)}
          onSaved={onReminderSaved}
        />
      )}
      {shareFor && (
        <ShareModal todo={shareFor} onClose={() => setShareFor(null)} />
      )}
    </div>
  );
}
