import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { todoShares, users } from "@/db/schema";
import { auth } from "@/auth";
import { ShareAcceptActions } from "@/components/ShareAcceptActions";

type Props = { params: Promise<{ token: string }> };

export default async function ShareLandingPage({ params }: Props) {
  const { token } = await params;

  const [share] = await db
    .select({
      id: todoShares.id,
      status: todoShares.status,
      title: todoShares.title,
      dueDate: todoShares.dueDate,
      dueTime: todoShares.dueTime,
      priority: todoShares.priority,
      note: todoShares.note,
      recipientEmail: todoShares.recipientEmail,
      recipientUserId: todoShares.recipientUserId,
      expiresAt: todoShares.expiresAt,
      senderName: users.name,
      senderEmail: users.email,
    })
    .from(todoShares)
    .leftJoin(users, eq(users.id, todoShares.senderUserId))
    .where(eq(todoShares.acceptToken, token))
    .limit(1);

  if (!share) {
    return <FinalState heading="Link not found" body="This share link is invalid." />;
  }

  // eslint-disable-next-line react-hooks/purity
  const expired = share.expiresAt.getTime() < Date.now();
  if (expired && share.status === "pending") {
    return <FinalState heading="Expired" body="This share link has expired." />;
  }
  if (share.status === "accepted") {
    return (
      <FinalState
        heading="Already accepted"
        body="This todo is already in your list."
        cta={{ label: "Open todos", href: "/todos" }}
      />
    );
  }
  if (share.status === "declined") {
    return <FinalState heading="Declined" body="You declined this share." />;
  }
  if (share.status === "revoked") {
    return <FinalState heading="Revoked" body="The sender revoked this share." />;
  }
  if (share.status === "expired") {
    return <FinalState heading="Expired" body="This share link has expired." />;
  }

  const session = await auth();
  const me = session?.user;
  const senderLabel = share.senderName ?? share.senderEmail ?? "Someone";

  return (
    <div className="max-w-md mx-auto space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">
        {senderLabel} sent you a todo
      </h1>
      <div className="rounded-lg border border-[var(--border)] p-4 space-y-2">
        <div className="font-medium">{share.title}</div>
        {share.dueDate && (
          <div className="text-xs text-[var(--muted-foreground)]">
            Due {share.dueDate}
            {share.dueTime ? ` ${share.dueTime}` : ""}
          </div>
        )}
        <div className="text-xs text-[var(--muted-foreground)]">
          Priority: {share.priority}
        </div>
        {share.note && (
          <div className="text-xs italic text-[var(--muted-foreground)]">
            &quot;{share.note}&quot;
          </div>
        )}
      </div>

      {!me ? (
        <div className="space-y-2">
          <p className="text-sm text-[var(--muted-foreground)]">
            Sign in as <code>{share.recipientEmail}</code> to accept.
          </p>
          <Link
            href={`/signin?callbackUrl=/share/${encodeURIComponent(token)}`}
            className="inline-block h-9 px-4 rounded-md bg-[var(--foreground)] text-[var(--background)] text-sm leading-9"
          >
            Sign in
          </Link>
        </div>
      ) : share.recipientUserId !== me.id ? (
        <p className="text-sm text-[var(--muted-foreground)]">
          You&apos;re signed in as {me.email ?? "another account"}. Sign in as{" "}
          <code>{share.recipientEmail}</code> to accept this share.
        </p>
      ) : (
        <ShareAcceptActions shareId={share.id} />
      )}
    </div>
  );
}

function FinalState({
  heading,
  body,
  cta,
}: {
  heading: string;
  body: string;
  cta?: { label: string; href: string };
}) {
  return (
    <div className="max-w-md mx-auto space-y-3">
      <h1 className="text-2xl font-semibold tracking-tight">{heading}</h1>
      <p className="text-sm text-[var(--muted-foreground)]">{body}</p>
      {cta && (
        <Link
          href={cta.href}
          className="inline-block h-9 px-4 rounded-md bg-[var(--foreground)] text-[var(--background)] text-sm leading-9"
        >
          {cta.label}
        </Link>
      )}
    </div>
  );
}
