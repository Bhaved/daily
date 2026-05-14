import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireUser, json, badRequest } from "@/lib/api";
import { isValidTimezone } from "@/lib/reminders";

const patchSchema = z.object({
  emailRemindersEnabled: z.boolean().optional(),
  timezone: z.string().min(1).max(64).optional(),
});

export async function GET() {
  const user = await requireUser();
  const [row] = await db
    .select({
      timezone: users.timezone,
      emailRemindersEnabled: users.emailRemindersEnabled,
      email: users.email,
    })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);
  return json(row ?? null);
}

export async function PATCH(req: Request) {
  const user = await requireUser();
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return badRequest("invalid body");
  const update: Record<string, unknown> = {};
  if (parsed.data.timezone != null) {
    if (!isValidTimezone(parsed.data.timezone)) return badRequest("invalid timezone");
    update.timezone = parsed.data.timezone;
  }
  if (parsed.data.emailRemindersEnabled != null) {
    update.emailRemindersEnabled = parsed.data.emailRemindersEnabled;
  }
  if (Object.keys(update).length === 0) return badRequest("nothing to update");
  const [row] = await db
    .update(users)
    .set(update)
    .where(eq(users.id, user.id))
    .returning({
      timezone: users.timezone,
      emailRemindersEnabled: users.emailRemindersEnabled,
    });
  return json(row);
}
