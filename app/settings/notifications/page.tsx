import { requireUser } from "@/lib/api";
import { NotificationsSettings } from "@/components/NotificationsSettings";

export default async function NotificationsSettingsPage() {
  await requireUser();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">
          How reminders reach you.
        </p>
      </header>
      <NotificationsSettings />
    </div>
  );
}
