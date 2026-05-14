import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { todos } from "@/db/schema";
import { requireUser, json, badRequest } from "@/lib/api";

const schema = z.object({
  ids: z.array(z.string()).min(1).max(500),
});

export async function POST(req: Request) {
  const user = await requireUser();
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return badRequest("invalid body");
  const { ids } = parsed.data;

  // Confirm ownership of all ids
  const owned = await db
    .select({ id: todos.id })
    .from(todos)
    .where(and(eq(todos.userId, user.id), inArray(todos.id, ids)));
  if (owned.length !== ids.length) return badRequest("unknown ids");

  await db.transaction(async (tx) => {
    for (let i = 0; i < ids.length; i++) {
      await tx
        .update(todos)
        .set({ order: i, updatedAt: new Date() })
        .where(and(eq(todos.id, ids[i]), eq(todos.userId, user.id)));
    }
  });

  return json({ ok: true });
}
