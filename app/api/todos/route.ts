import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { todos, users } from "@/db/schema";
import { requireUser, json, badRequest } from "@/lib/api";
import { todayISO } from "@/lib/dates";
import { computeReminderAt } from "@/lib/reminders";

const FILTERS = ["today", "upcoming", "overdue", "completed", "all"] as const;
type Filter = (typeof FILTERS)[number];

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const createSchema = z
  .object({
    title: z.string().trim().min(1).max(500),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
    dueTime: z.string().regex(TIME_RE).optional().nullable(),
    priority: z.enum(["low", "med", "high"]).optional(),
    reminderLeadMinutes: z.number().int().min(0).max(43200).optional().nullable(),
  })
  .refine((v) => v.dueDate || (!v.dueTime && v.reminderLeadMinutes == null), {
    message: "dueTime/reminderLeadMinutes require dueDate",
  });

export async function GET(req: Request) {
  const user = await requireUser();
  const url = new URL(req.url);
  const f = (url.searchParams.get("filter") ?? "all") as Filter;
  if (!FILTERS.includes(f)) return badRequest("invalid filter");

  const today = todayISO();
  const where = (() => {
    const base = eq(todos.userId, user.id);
    switch (f) {
      case "today":
        return and(base, eq(todos.dueDate, today), eq(todos.done, false));
      case "upcoming":
        return and(base, gte(todos.dueDate, today), eq(todos.done, false));
      case "overdue":
        return and(base, lt(todos.dueDate, today), eq(todos.done, false));
      case "completed":
        return and(base, eq(todos.done, true));
      default:
        return base;
    }
  })();

  const rows = await db
    .select()
    .from(todos)
    .where(where)
    .orderBy(asc(todos.done), asc(todos.order), desc(todos.createdAt));
  return json(rows);
}

export async function POST(req: Request) {
  const user = await requireUser();
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return badRequest("invalid body");

  const dueDate = parsed.data.dueDate ?? null;
  const dueTime = parsed.data.dueTime ?? null;
  const leadMinutes = parsed.data.reminderLeadMinutes ?? null;

  let reminderAt: Date | null = null;
  if (dueDate && leadMinutes != null) {
    const [u] = await db
      .select({ timezone: users.timezone })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);
    const ms = computeReminderAt({
      dueDate,
      dueTime,
      leadMinutes,
      timezone: u?.timezone ?? "UTC",
    });
    reminderAt = ms != null ? new Date(ms) : null;
  }

  const [row] = await db
    .insert(todos)
    .values({
      userId: user.id,
      title: parsed.data.title,
      dueDate,
      dueTime,
      priority: parsed.data.priority ?? "med",
      reminderLeadMinutes: leadMinutes,
      reminderAt,
    })
    .returning();
  return json(row, { status: 201 });
}
