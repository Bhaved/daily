import { requireUser } from "@/lib/api";
import { TodoList } from "@/components/TodoList";

export default async function TodosPage() {
  await requireUser();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">To-dos</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">
          Quick capture; everything is private to you.
        </p>
      </header>
      <TodoList />
    </div>
  );
}
