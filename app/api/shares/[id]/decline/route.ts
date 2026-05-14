import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { todoShares } from "@/db/schema";
import { requireUser, json, notFound } from "@/lib/api";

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

  const [updated] = await db
    .update(todoShares)
    .set({ status: "declined", updatedAt: new Date() })
    .where(eq(todoShares.id, share.id))
    .returning();
  return json({ share: updated });
}
