import { requireUser } from "@/lib/api";

export default async function WritingPage() {
  await requireUser();
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Writing</h1>
      <p className="text-sm text-[var(--muted-foreground)]">
        Coming in M4. Long-form documents, tags, and a distraction-free editor will live here.
      </p>
    </div>
  );
}
