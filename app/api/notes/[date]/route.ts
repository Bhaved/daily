import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { dailyNotes } from "@/db/schema";
import { requireUser, json, badRequest } from "@/lib/api";
import { isValidISODate } from "@/lib/dates";

const bodySchema = z.object({ body: z.string().max(200_000) });

export async function GET(_req: Request, { params }: { params: Promise<{ date: string }> }) {
  const user = await requireUser();
  const { date } = await params;
  if (!isValidISODate(date)) return badRequest("invalid date");

  const [row] = await db
    .select()
    .from(dailyNotes)
    .where(and(eq(dailyNotes.userId, user.id), eq(dailyNotes.date, date)))
    .limit(1);

  return json(row ?? { id: null, date, body: "" });
}

export async function PUT(req: Request, { params }: { params: Promise<{ date: string }> }) {
  const user = await requireUser();
  const { date } = await params;
  if (!isValidISODate(date)) return badRequest("invalid date");

  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) return badRequest("invalid body");

  const now = new Date();
  await db
    .insert(dailyNotes)
    .values({ userId: user.id, date, body: parsed.data.body })
    .onConflictDoUpdate({
      target: [dailyNotes.userId, dailyNotes.date],
      set: { body: parsed.data.body, updatedAt: now },
    });

  return json({ ok: true });
}
