"use client";

import { useState } from "react";
import { todayISO } from "@/lib/dates";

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

type Props = {
  todo: Todo;
  onClose: () => void;
  onSaved: (updated: Todo) => void;
};

const LEADS: Array<{ label: string; minutes: number | null }> = [
  { label: "No reminder", minutes: null },
  { label: "At due time", minutes: 0 },
  { label: "10 min before", minutes: 10 },
  { label: "1 hour before", minutes: 60 },
  { label: "1 day before", minutes: 1440 },
];

export function ReminderPopover({ todo, onClose, onSaved }: Props) {
  const [dueDate, setDueDate] = useState(todo.dueDate ?? todayISO());
  const [dueTime, setDueTime] = useState(todo.dueTime ?? "09:00");
  const [leadMinutes, setLeadMinutes] = useState<number | null>(
    todo.reminderLeadMinutes
  );
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        dueDate: dueDate || null,
        dueTime: dueDate ? dueTime || null : null,
        reminderLeadMinutes: dueDate ? leadMinutes : null,
      };
      const res = await fetch(`/api/todos/${todo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) onSaved(await res.json());
    } finally {
      setSaving(false);
    }
  };

  const clearReminder = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/todos/${todo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reminderLeadMinutes: null }),
      });
      if (res.ok) onSaved(await res.json());
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <form
        onSubmit={save}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-lg border border-[var(--border)] bg-[var(--background)] p-4 space-y-3"
      >
        <div className="text-sm font-medium">
          Reminder for &quot;{todo.title}&quot;
        </div>

        <label className="block text-xs space-y-1">
          <span className="text-[var(--muted-foreground)]">Due date</span>
          <input
            type="date"
            value={dueDate ?? ""}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full h-9 rounded-md border border-[var(--border)] bg-transparent px-2 text-sm"
          />
        </label>

        <label className="block text-xs space-y-1">
          <span className="text-[var(--muted-foreground)]">Due time</span>
          <input
            type="time"
            value={dueTime}
            onChange={(e) => setDueTime(e.target.value)}
            disabled={!dueDate}
            className="w-full h-9 rounded-md border border-[var(--border)] bg-transparent px-2 text-sm disabled:opacity-50"
          />
        </label>

        <label className="block text-xs space-y-1">
          <span className="text-[var(--muted-foreground)]">Remind me</span>
          <select
            value={leadMinutes ?? ""}
            onChange={(e) =>
              setLeadMinutes(e.target.value === "" ? null : Number(e.target.value))
            }
            disabled={!dueDate}
            className="w-full h-9 rounded-md border border-[var(--border)] bg-transparent px-2 text-sm disabled:opacity-50"
          >
            {LEADS.map((l) => (
              <option key={String(l.minutes)} value={l.minutes ?? ""}>
                {l.label}
              </option>
            ))}
          </select>
        </label>

        <div className="flex justify-between items-center pt-2">
          {todo.reminderLeadMinutes != null ? (
            <button
              type="button"
              onClick={clearReminder}
              disabled={saving}
              className="text-xs text-red-500 hover:underline"
            >
              Clear reminder
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded-md border border-[var(--border)] text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-8 px-3 rounded-md bg-[var(--foreground)] text-[var(--background)] text-xs hover:opacity-90 disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </div>

        <p className="text-[10px] text-[var(--muted-foreground)]">
          Reminders use your account&apos;s timezone. Enable notifications in{" "}
          <a href="/settings/notifications" className="underline">
            Settings
          </a>
          .
        </p>
      </form>
    </div>
  );
}
