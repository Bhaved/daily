import { and, eq, isNotNull, isNull, lte } from "drizzle-orm";
import { db } from "@/db";
import { pushSubscriptions, todos, users } from "@/db/schema";
import { json } from "@/lib/api";
import { sendEmail, appOrigin } from "@/lib/email";
import { sendPush } from "@/lib/push";
import { escapeHtml } from "@/lib/utils";

export const runtime = "nodejs";

function authorized(req: Request): boolean {
  const expected = process.env.INTERNAL_CRON_SECRET;
  if (!expected) return false;
  const got = req.headers.get("authorization") ?? "";
  return got === `Bearer ${expected}`;
}

const MAX_PER_TICK = 200;

export async function POST(req: Request) {
  if (!authorized(req)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const now = new Date();
  const due = await db
    .select()
    .from(todos)
    .where(
      and(
        isNotNull(todos.reminderAt),
        isNull(todos.reminderSentAt),
        eq(todos.done, false),
        lte(todos.reminderAt, now)
      )
    )
    .limit(MAX_PER_TICK);

  let dispatched = 0;
  let failed = 0;

  for (const todo of due) {
    try {
      const [owner] = await db
        .select({
          id: users.id,
          email: users.email,
          name: users.name,
          emailRemindersEnabled: users.emailRemindersEnabled,
        })
        .from(users)
        .where(eq(users.id, todo.userId))
        .limit(1);
      if (!owner) {
        await db
          .update(todos)
          .set({ reminderSentAt: new Date() })
          .where(eq(todos.id, todo.id));
        continue;
      }

      const subs = await db
        .select({
          id: pushSubscriptions.id,
          endpoint: pushSubscriptions.endpoint,
          p256dh: pushSubscriptions.p256dh,
          auth: pushSubscriptions.auth,
        })
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.userId, owner.id));

      const body =
        todo.dueTime ? `Due ${todo.dueDate} at ${todo.dueTime}` : `Due ${todo.dueDate}`;
      await Promise.allSettled(
        subs.map((s) =>
          sendPush(s, {
            title: todo.title,
            body,
            url: `${appOrigin()}/todos`,
            tag: `todo-${todo.id}`,
          })
        )
      );

      if (owner.emailRemindersEnabled && owner.email) {
        await sendEmail({
          to: owner.email,
          subject: `Reminder: ${todo.title}`,
          html: `<p>Hi ${escapeHtml(owner.name ?? "there")},</p>
            <p><strong>${escapeHtml(todo.title)}</strong> is ${escapeHtml(body)}.</p>
            <p><a href="${appOrigin()}/todos">Open your todos</a></p>`,
          text: `${todo.title} — ${body}\n${appOrigin()}/todos`,
        });
      }

      await db
        .update(todos)
        .set({ reminderSentAt: new Date() })
        .where(eq(todos.id, todo.id));
      dispatched++;
    } catch (err) {
      console.error("[reminder:tick:fail]", todo.id, err);
      failed++;
    }
  }

  return json({ dispatched, failed, considered: due.length });
}
