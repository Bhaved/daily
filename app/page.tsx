import Link from "next/link";
import { auth } from "@/auth";
import { todayISO } from "@/lib/dates";

export default async function Home() {
  const session = await auth();
  const name = session?.user?.name?.split(" ")[0] ?? "there";
  const today = todayISO();

  const tiles: Array<{ href: string; title: string; sub: string }> = [
    { href: `/notes/${today}`, title: "Today's note", sub: today },
    { href: "/todos", title: "To-dos", sub: "What's next" },
    { href: "/expenses", title: "Expenses", sub: "Track spend" },
    { href: "/writing", title: "Writing", sub: "Long-form" },
  ];

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Hi {name}.</h1>
        <p className="text-[var(--muted-foreground)] mt-1">{today}</p>
      </header>
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {tiles.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="block rounded-xl border border-[var(--border)] p-5 hover:bg-[var(--muted)] transition-colors"
          >
            <div className="text-base font-medium">{t.title}</div>
            <div className="text-sm text-[var(--muted-foreground)] mt-1">{t.sub}</div>
          </Link>
        ))}
      </section>
    </div>
  );
}
