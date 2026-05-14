import { requireUser, json, badRequest } from "@/lib/api";
import { vapidPublicKey } from "@/lib/push";

export async function GET() {
  await requireUser();
  const key = vapidPublicKey();
  if (!key) return badRequest("push not configured");
  return json({ publicKey: key });
}
