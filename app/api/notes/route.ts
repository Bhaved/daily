import { and, between, eq, like, or } from "drizzle-orm";
import { db } from "@/db";
import { dailyNotes } from "@/db/schema";
import { requireUser, json, badRequest } from "@/lib/api";
import { isValidISODate } from "@/lib/dates";

export async function GET(req: Request) {
  const user = await requireUser();
  const url = new URL(req.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const q = url.searchParams.get("q");

  if (q) {
    const rows = await db
      .select({ id: dailyNotes.id, date: dailyNotes.date, body: dailyNotes.body })
      .from(dailyNotes)
      .where(and(eq(dailyNotes.userId, user.id), like(dailyNotes.body, `%${q}%`)))
      .orderBy(dailyNotes.date)
      .limit(50);
    return json(rows);
  }

  if (!from || !to || !isValidISODate(from) || !isValidISODate(to)) {
    return badRequest("from and to (YYYY-MM-DD) required");
  }

  const rows = await db
    .select({ id: dailyNotes.id, date: dailyNotes.date, body: dailyNotes.body })
    .from(dailyNotes)
    .where(and(eq(dailyNotes.userId, user.id), between(dailyNotes.date, from, to)))
    .orderBy(dailyNotes.date);
  return json(rows);
}
