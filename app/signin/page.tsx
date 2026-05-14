import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { auth, signIn } from "@/auth";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  if (session?.user) redirect("/");
  const { error } = await searchParams;

  return (
    <div className="min-h-[70vh] flex items-center justify-center">
      <div className="w-full max-w-sm rounded-xl border border-[var(--border)] p-8 text-center space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">daily</h1>
          <p className="mt-2 text-sm text-[var(--muted-foreground)]">
            Your notes, todos, expenses, and writing — in one place.
          </p>
        </div>

        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/" });
          }}
        >
          <button
            type="submit"
            className="w-full h-10 rounded-md bg-[var(--foreground)] text-[var(--background)] text-sm font-medium hover:opacity-90"
          >
            Continue with Google
          </button>
        </form>

        <div className="flex items-center gap-3 text-xs text-[var(--muted-foreground)]">
          <div className="flex-1 border-t border-[var(--border)]" />
          <span>or</span>
          <div className="flex-1 border-t border-[var(--border)]" />
        </div>

        <form
          action={async (formData: FormData) => {
            "use server";
            const phone = String(formData.get("phone") ?? "");
            const otp = String(formData.get("otp") ?? "");
            try {
              await signIn("otp", { phone, otp, redirectTo: "/" });
            } catch (err) {
              if (err instanceof AuthError) {
                redirect("/signin?error=otp");
              }
              throw err;
            }
          }}
          className="space-y-2 text-left"
        >
          <input
            name="phone"
            type="tel"
            required
            inputMode="tel"
            pattern="\+?\d{7,15}"
            placeholder="Mobile number (e.g. +919876543210)"
            className="w-full h-10 rounded-md border border-[var(--border)] bg-transparent px-3 text-sm outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
          <input
            name="otp"
            type="text"
            required
            inputMode="numeric"
            placeholder="One-time code (try 1234)"
            className="w-full h-10 rounded-md border border-[var(--border)] bg-transparent px-3 text-sm outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
          {error === "otp" && (
            <p className="text-xs text-red-500">Invalid mobile number or code.</p>
          )}
          <button
            type="submit"
            className="w-full h-10 rounded-md border border-[var(--foreground)] text-sm font-medium hover:bg-[var(--muted)]"
          >
            Continue with OTP
          </button>
        </form>
      </div>
    </div>
  );
}
