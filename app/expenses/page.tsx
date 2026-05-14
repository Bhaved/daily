import { requireUser } from "@/lib/api";

export default async function ExpensesPage() {
  await requireUser();
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Expenses</h1>
      <p className="text-sm text-[var(--muted-foreground)]">
        Coming in M3. We&apos;ll wire up entry, categories, monthly chart, and CSV export here.
      </p>
    </div>
  );
}
