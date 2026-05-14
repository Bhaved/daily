import { requireUser } from "@/lib/api";
import { SharedTodos } from "@/components/SharedTodos";

export default async function SharedTodosPage() {
  await requireUser();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Shared</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">
          Todos others sent you, and ones you&apos;ve sent.
        </p>
      </header>
      <SharedTodos />
    </div>
  );
}
