import Link from "next/link";
import { and, between, eq } from "drizzle-orm";
import { db } from "@/db";
import { dailyNotes } from "@/db/schema";
import { requireUser } from "@/lib/api";
import { NoteCalendar } from "@/components/NoteCalendar";
import { NoteSearch } from "@/components/NoteSearch";
import { format } from "date-fns";
import { monthBounds, shiftMonth, todayISO } from "@/lib/dates";

export default async function NotesPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = todayISO();
  const month = sp.month && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : today.slice(0, 7);

  const { from, to } = monthBounds(month);
  const rows = await db
    .select({ date: dailyNotes.date })
    .from(dailyNotes)
    .where(and(eq(dailyNotes.userId, user.id), between(dailyNotes.date, from, to)));
  const noted = new Set(rows.map((r) => r.date));

  const prev = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const monthLabel = format(new Date(month + "-01"), "MMMM yyyy");

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Notes</h1>
        <Link
          href={`/notes/${today}`}
          className="text-sm px-3 py-1.5 rounded-md bg-[var(--foreground)] text-[var(--background)] hover:opacity-90"
        >
          Open today
        </Link>
      </header>

      <NoteSearch />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium">{monthLabel}</h2>
          <div className="flex items-center gap-2 text-sm">
            <Link
              href={`/notes?month=${prev}`}
              className="px-2 py-1 rounded border border-[var(--border)] hover:bg-[var(--muted)]"
            >
              ←
            </Link>
            <Link
              href={`/notes?month=${next}`}
              className="px-2 py-1 rounded border border-[var(--border)] hover:bg-[var(--muted)]"
            >
              →
            </Link>
          </div>
        </div>
        <NoteCalendar month={month} notedDates={noted} />
      </section>
    </div>
  );
}
