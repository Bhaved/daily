import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { requireUser, json, badRequest } from "@/lib/api";

const subSchema = z.object({
  endpoint: z.string().url().max(2048),
  keys: z.object({
    p256dh: z.string().min(1).max(512),
    auth: z.string().min(1).max(256),
  }),
  userAgent: z.string().max(512).optional(),
});

export async function GET() {
  const user = await requireUser();
  const rows = await db
    .select({
      id: pushSubscriptions.id,
      endpoint: pushSubscriptions.endpoint,
      userAgent: pushSubscriptions.userAgent,
      lastSeenAt: pushSubscriptions.lastSeenAt,
      createdAt: pushSubscriptions.createdAt,
    })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, user.id));
  return json(rows);
}

export async function POST(req: Request) {
  const user = await requireUser();
  const parsed = subSchema.safeParse(await req.json());
  if (!parsed.success) return badRequest("invalid subscription");
  const { endpoint, keys, userAgent } = parsed.data;

  const existing = await db
    .select({ id: pushSubscriptions.id })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.endpoint, endpoint))
    .limit(1);

  if (existing[0]) {
    const [row] = await db
      .update(pushSubscriptions)
      .set({
        userId: user.id,
        p256dh: keys.p256dh,
        auth: keys.auth,
        userAgent: userAgent ?? null,
        lastSeenAt: new Date(),
      })
      .where(eq(pushSubscriptions.id, existing[0].id))
      .returning({ id: pushSubscriptions.id });
    return json({ id: row.id }, { status: 200 });
  }

  const [row] = await db
    .insert(pushSubscriptions)
    .values({
      userId: user.id,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      userAgent: userAgent ?? null,
      lastSeenAt: new Date(),
    })
    .returning({ id: pushSubscriptions.id });
  return json({ id: row.id }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await requireUser();
  const url = new URL(req.url);
  const endpoint = url.searchParams.get("endpoint");
  if (!endpoint) return badRequest("endpoint required");
  await db
    .delete(pushSubscriptions)
    .where(
      and(
        eq(pushSubscriptions.userId, user.id),
        eq(pushSubscriptions.endpoint, endpoint)
      )
    );
  return json({ ok: true });
}
