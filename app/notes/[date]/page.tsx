import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { dailyNotes } from "@/db/schema";
import { requireUser } from "@/lib/api";
import { isValidISODate, fromISO } from "@/lib/dates";
import { format, addDays, subDays } from "date-fns";
import { NoteEditor } from "@/components/NoteEditor";

export default async function NotePage({ params }: { params: Promise<{ date: string }> }) {
  const user = await requireUser();
  const { date } = await params;
  if (!isValidISODate(date)) notFound();

  const [existing] = await db
    .select()
    .from(dailyNotes)
    .where(and(eq(dailyNotes.userId, user.id), eq(dailyNotes.date, date)))
    .limit(1);

  const d = fromISO(date);
  const prev = format(subDays(d, 1), "yyyy-MM-dd");
  const next = format(addDays(d, 1), "yyyy-MM-dd");

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <Link
            href="/notes"
            className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            ← All notes
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight mt-1">
            {format(d, "EEEE, d MMMM yyyy")}
          </h1>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Link
            href={`/notes/${prev}`}
            className="px-2 py-1 rounded border border-[var(--border)] hover:bg-[var(--muted)]"
          >
            ← Prev
          </Link>
          <Link
            href={`/notes/${next}`}
            className="px-2 py-1 rounded border border-[var(--border)] hover:bg-[var(--muted)]"
          >
            Next →
          </Link>
        </div>
      </header>
      <NoteEditor date={date} initialBody={existing?.body ?? ""} />
    </div>
  );
}
