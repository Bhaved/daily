import Link from "next/link";
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  isSameMonth,
  isToday,
} from "date-fns";
import { cn } from "@/lib/utils";

export function NoteCalendar({
  month, // yyyy-MM
  notedDates,
}: {
  month: string;
  notedDates: Set<string>;
}) {
  const monthStart = startOfMonth(new Date(month + "-01"));
  const monthEnd = endOfMonth(monthStart);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  return (
    <div className="grid grid-cols-7 gap-1 text-sm">
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
        <div key={d} className="text-xs text-[var(--muted-foreground)] text-center py-1">
          {d}
        </div>
      ))}
      {days.map((d) => {
        const iso = format(d, "yyyy-MM-dd");
        const inMonth = isSameMonth(d, monthStart);
        const hasNote = notedDates.has(iso);
        return (
          <Link
            key={iso}
            href={`/notes/${iso}`}
            className={cn(
              "aspect-square rounded-md border border-[var(--border)] flex flex-col items-center justify-center hover:bg-[var(--muted)]",
              !inMonth && "opacity-40",
              isToday(d) && "ring-1 ring-[var(--accent)]"
            )}
          >
            <span className="text-sm">{format(d, "d")}</span>
            {hasNote && <span className="mt-1 w-1 h-1 rounded-full bg-[var(--accent)]" />}
          </Link>
        );
      })}
    </div>
  );
}
