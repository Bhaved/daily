import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { todos, todoShares, users } from "@/db/schema";
import { requireUser, json, badRequest, notFound } from "@/lib/api";
import { urlSafeToken } from "@/lib/tokens";
import { sendEmail, appOrigin } from "@/lib/email";
import { escapeHtml } from "@/lib/utils";

export const runtime = "nodejs";

const SHARE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const bodySchema = z.object({
  recipients: z.array(z.string().email().max(254)).min(1).max(10),
  note: z.string().trim().max(1000).optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const sender = await requireUser();
  const { id } = await params;
  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) return badRequest("invalid body");

  const [todo] = await db
    .select()
    .from(todos)
    .where(and(eq(todos.id, id), eq(todos.userId, sender.id)))
    .limit(1);
  if (!todo) return notFound();

  const emails = Array.from(
    new Set(parsed.data.recipients.map((e) => e.trim().toLowerCase()))
  );

  const created = [] as Array<{ id: string; recipientEmail: string }>;

  for (const email of emails) {
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    const acceptToken = urlSafeToken();
    const expiresAt = new Date(Date.now() + SHARE_TTL_MS);

    const [row] = await db
      .insert(todoShares)
      .values({
        senderUserId: sender.id,
        sourceTodoId: todo.id,
        recipientEmail: email,
        recipientUserId: existing?.id ?? null,
        title: todo.title,
        dueDate: todo.dueDate,
        dueTime: todo.dueTime,
        priority: todo.priority,
        note: parsed.data.note ?? null,
        acceptToken,
        expiresAt,
      })
      .returning({ id: todoShares.id });

    created.push({ id: row.id, recipientEmail: email });

    const acceptUrl = `${appOrigin()}/share/${acceptToken}`;
    const senderLabel = sender.name || sender.email || "Someone";
    const noteHtml = parsed.data.note
      ? `<p><em>${escapeHtml(parsed.data.note)}</em></p>`
      : "";
    const dueLine = todo.dueDate
      ? `<p>Due: ${escapeHtml(todo.dueDate)}${todo.dueTime ? " at " + escapeHtml(todo.dueTime) : ""}</p>`
      : "";

    await sendEmail({
      to: email,
      subject: `${senderLabel} sent you a todo: ${todo.title}`,
      html: `<p>${escapeHtml(senderLabel)} sent you a todo:</p>
        <p><strong>${escapeHtml(todo.title)}</strong></p>
        ${dueLine}
        ${noteHtml}
        <p><a href="${acceptUrl}">Open this todo</a></p>
        <p style="color:#888;font-size:12px">If you don't have an account yet, you'll be able to create one from that link.</p>`,
      text: `${senderLabel} sent you a todo: ${todo.title}\n${acceptUrl}`,
    });
  }

  return json({ shares: created }, { status: 201 });
}
