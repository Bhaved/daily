import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { todoShares } from "@/db/schema";

/**
 * After a user signs up (or first verifies), bind any shares that were sent to
 * their email but had no resolved recipient yet. Idempotent.
 */
export async function bindPendingSharesByEmail(args: {
  email: string;
  userId: string;
}): Promise<number> {
  const email = args.email.trim().toLowerCase();
  if (!email) return 0;
  const res = await db
    .update(todoShares)
    .set({ recipientUserId: args.userId, updatedAt: new Date() })
    .where(
      and(
        eq(todoShares.recipientEmail, email),
        isNull(todoShares.recipientUserId),
        eq(todoShares.status, "pending")
      )
    )
    .returning({ id: todoShares.id });
  return res.length;
}
