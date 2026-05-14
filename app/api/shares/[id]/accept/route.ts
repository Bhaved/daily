import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { todos, todoShares, users } from "@/db/schema";
import { requireUser, json, notFound } from "@/lib/api";
import { computeReminderAt } from "@/lib/reminders";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireUser();
  const { id } = await params;

  const [share] = await db
    .select()
    .from(todoShares)
    .where(and(eq(todoShares.id, id), eq(todoShares.recipientUserId, user.id)))
    .limit(1);
  if (!share) return notFound();
  if (share.status !== "pending") {
    return NextResponse.json({ error: "already resolved" }, { status: 409 });
  }
  if (share.expiresAt.getTime() < Date.now()) {
    await db
      .update(todoShares)
      .set({ status: "expired", updatedAt: new Date() })
      .where(eq(todoShares.id, share.id));
    return NextResponse.json({ error: "expired" }, { status: 409 });
  }

  const [me] = await db
    .select({ timezone: users.timezone })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  const reminderMs = computeReminderAt({
    dueDate: share.dueDate,
    dueTime: share.dueTime,
    leadMinutes: null,
    timezone: me?.timezone ?? "UTC",
  });

  const result = await db.transaction(async (tx) => {
    const [todo] = await tx
      .insert(todos)
      .values({
        userId: user.id,
        title: share.title,
        dueDate: share.dueDate,
        dueTime: share.dueTime,
        priority: share.priority,
        reminderLeadMinutes: null,
        reminderAt: reminderMs ? new Date(reminderMs) : null,
        sourceShareId: share.id,
      })
      .returning();

    const [updated] = await tx
      .update(todoShares)
      .set({
        status: "accepted",
        acceptedTodoId: todo.id,
        updatedAt: new Date(),
      })
      .where(eq(todoShares.id, share.id))
      .returning();

    return { todo, share: updated };
  });

  return json(result);
}
