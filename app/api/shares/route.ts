import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { todoShares, users } from "@/db/schema";
import { requireUser, json, badRequest } from "@/lib/api";

export async function GET(req: Request) {
  const user = await requireUser();
  const url = new URL(req.url);
  const box = url.searchParams.get("box") ?? "inbox";
  const includeAll = url.searchParams.get("include") === "all";

  if (box === "inbox") {
    const where = includeAll
      ? eq(todoShares.recipientUserId, user.id)
      : and(
          eq(todoShares.recipientUserId, user.id),
          eq(todoShares.status, "pending")
        );
    const rows = await db
      .select({
        id: todoShares.id,
        status: todoShares.status,
        title: todoShares.title,
        dueDate: todoShares.dueDate,
        dueTime: todoShares.dueTime,
        priority: todoShares.priority,
        note: todoShares.note,
        createdAt: todoShares.createdAt,
        expiresAt: todoShares.expiresAt,
        senderName: users.name,
        senderEmail: users.email,
      })
      .from(todoShares)
      .leftJoin(users, eq(users.id, todoShares.senderUserId))
      .where(where)
      .orderBy(desc(todoShares.createdAt));
    return json(rows);
  }

  if (box === "sent") {
    const rows = await db
      .select({
        id: todoShares.id,
        status: todoShares.status,
        title: todoShares.title,
        recipientEmail: todoShares.recipientEmail,
        recipientUserId: todoShares.recipientUserId,
        note: todoShares.note,
        createdAt: todoShares.createdAt,
        expiresAt: todoShares.expiresAt,
      })
      .from(todoShares)
      .where(eq(todoShares.senderUserId, user.id))
      .orderBy(desc(todoShares.createdAt));
    return json(rows);
  }

  return badRequest("unknown box");
}
