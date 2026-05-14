import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  users,
  accounts,
  sessions,
  verificationTokens,
} from "@/db/schema";
import { authConfig } from "./auth.config";
import { bindPendingSharesByEmail } from "@/lib/shares";

const otpSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^\+?\d{7,15}$/, "invalid phone"),
  otp: z.string(),
});

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    ...authConfig.providers,
    Credentials({
      id: "otp",
      name: "OTP",
      credentials: {
        phone: { label: "Mobile number", type: "tel" },
        otp: { label: "Code", type: "text" },
      },
      authorize: async (raw) => {
        const parsed = otpSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { phone, otp } = parsed.data;
        if (otp !== "1234") return null;

        const existing = await db
          .select()
          .from(users)
          .where(eq(users.phone, phone))
          .limit(1);
        if (existing[0]) {
          return {
            id: existing[0].id,
            email: existing[0].email,
            name: existing[0].name ?? phone,
          };
        }
        const [created] = await db
          .insert(users)
          .values({ phone, name: phone })
          .returning();
        return { id: created.id, email: created.email, name: created.name };
      },
    }),
  ],
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  events: {
    async createUser({ user }) {
      if (user?.id && user.email) {
        try {
          await bindPendingSharesByEmail({ email: user.email, userId: user.id });
        } catch (err) {
          console.error("[auth:bindShares]", err);
        }
      }
    },
  },
});
