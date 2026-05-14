import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { todos, users } from "@/db/schema";
import { requireUser, json, badRequest, notFound } from "@/lib/api";
import { computeReminderAt } from "@/lib/reminders";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const patchSchema = z.object({
  title: z.string().trim().min(1).max(500).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  dueTime: z.string().regex(TIME_RE).nullable().optional(),
  priority: z.enum(["low", "med", "high"]).optional(),
  done: z.boolean().optional(),
  reminderLeadMinutes: z.number().int().min(0).max(43200).nullable().optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return badRequest("invalid body");

  const patch = parsed.data;
  const reminderFieldsTouched =
    "dueDate" in patch || "dueTime" in patch || "reminderLeadMinutes" in patch;
  const fireResetTouched = reminderFieldsTouched || "done" in patch;

  const update: Record<string, unknown> = { ...patch, updatedAt: new Date() };

  if (reminderFieldsTouched || fireResetTouched) {
    const [current] = await db
      .select()
      .from(todos)
      .where(and(eq(todos.id, id), eq(todos.userId, user.id)))
      .limit(1);
    if (!current) return notFound();

    const nextDueDate =
      "dueDate" in patch ? patch.dueDate ?? null : current.dueDate;
    const nextDueTime =
      "dueTime" in patch ? patch.dueTime ?? null : current.dueTime;
    const nextLead =
      "reminderLeadMinutes" in patch
        ? patch.reminderLeadMinutes ?? null
        : current.reminderLeadMinutes;

    if (!nextDueDate && (nextDueTime || nextLead != null)) {
      return badRequest("dueTime/reminderLeadMinutes require dueDate");
    }

    const [u] = await db
      .select({ timezone: users.timezone })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);
    const ms = computeReminderAt({
      dueDate: nextDueDate,
      dueTime: nextDueTime,
      leadMinutes: nextLead,
      timezone: u?.timezone ?? "UTC",
    });
    update.reminderAt = ms != null ? new Date(ms) : null;
    update.reminderSentAt = null;
  }

  const [row] = await db
    .update(todos)
    .set(update)
    .where(and(eq(todos.id, id), eq(todos.userId, user.id)))
    .returning();
  if (!row) return notFound();
  return json(row);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const res = await db
    .delete(todos)
    .where(and(eq(todos.id, id), eq(todos.userId, user.id)))
    .returning({ id: todos.id });
  if (res.length === 0) return notFound();
  return json({ ok: true });
}
