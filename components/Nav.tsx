import Link from "next/link";
import Image from "next/image";
import { auth, signOut } from "@/auth";

const items = [
  { href: "/", label: "Home" },
  { href: "/notes", label: "Notes" },
  { href: "/todos", label: "Todos" },
  { href: "/todos/shared", label: "Shared" },
  { href: "/expenses", label: "Expenses" },
  { href: "/writing", label: "Writing" },
];

export async function Nav() {
  const session = await auth();
  if (!session?.user) return null;

  return (
    <nav className="border-b border-[var(--border)] bg-[var(--background)]/80 backdrop-blur sticky top-0 z-10">
      <div className="mx-auto max-w-5xl px-4 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-semibold tracking-tight">daily</Link>
          <ul className="flex items-center gap-4 text-sm">
            {items.map((it) => (
              <li key={it.href}>
                <Link href={it.href} className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
                  {it.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex items-center gap-3">
          {session.user.image && (
            <Image
              src={session.user.image}
              alt={session.user.name ?? "User"}
              width={28}
              height={28}
              className="rounded-full"
            />
          )}
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/signin" });
            }}
          >
            <button
              type="submit"
              className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>
    </nav>
  );
}
