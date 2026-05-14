import { sql } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  primaryKey,
  uniqueIndex,
  index,
} from "drizzle-orm/sqlite-core";
import { createId } from "@paralleldrive/cuid2";
import type { AdapterAccountType } from "next-auth/adapters";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => createId());

const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
};

// ---------- Auth.js adapter tables ----------

export const users = sqliteTable("user", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => createId()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: integer("email_verified", { mode: "timestamp_ms" }),
  phone: text("phone").unique(),
  image: text("image"),
  defaultCurrency: text("default_currency").notNull().default("INR"),
  themePref: text("theme_pref", { enum: ["system", "light", "dark"] })
    .notNull()
    .default("system"),
  timezone: text("timezone").notNull().default("UTC"),
  emailRemindersEnabled: integer("email_reminders_enabled", { mode: "boolean" })
    .notNull()
    .default(true),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const accounts = sqliteTable(
  "account",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })]
);

export const sessions = sqliteTable("session", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: integer("expires", { mode: "timestamp_ms" }).notNull(),
});

export const verificationTokens = sqliteTable(
  "verification_token",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: integer("expires", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })]
);

// ---------- App tables ----------

export const dailyNotes = sqliteTable(
  "daily_note",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    date: text("date").notNull(), // YYYY-MM-DD in user's local timezone
    body: text("body").notNull().default(""),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("daily_note_user_date_idx").on(t.userId, t.date),
    index("daily_note_user_idx").on(t.userId),
  ]
);

export const todos = sqliteTable(
  "todo",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    dueDate: text("due_date"), // YYYY-MM-DD or null
    dueTime: text("due_time"), // HH:MM 24h or null (user-local)
    priority: text("priority", { enum: ["low", "med", "high"] })
      .notNull()
      .default("med"),
    done: integer("done", { mode: "boolean" }).notNull().default(false),
    order: integer("order").notNull().default(0),
    reminderLeadMinutes: integer("reminder_lead_minutes"), // null = no reminder
    reminderAt: integer("reminder_at", { mode: "timestamp_ms" }), // computed
    reminderSentAt: integer("reminder_sent_at", { mode: "timestamp_ms" }),
    sourceShareId: text("source_share_id"), // informational, no FK
    ...timestamps,
  },
  (t) => [
    index("todo_user_idx").on(t.userId),
    index("todo_reminder_idx").on(t.reminderAt),
  ]
);

export const pushSubscriptions = sqliteTable(
  "push_subscription",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    userAgent: text("user_agent"),
    lastSeenAt: integer("last_seen_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (t) => [index("push_subscription_user_idx").on(t.userId)]
);

export const todoShares = sqliteTable(
  "todo_share",
  {
    id: id(),
    senderUserId: text("sender_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sourceTodoId: text("source_todo_id"), // informational; nullable so todo delete doesn't break record
    recipientEmail: text("recipient_email").notNull(),
    recipientUserId: text("recipient_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    status: text("status", {
      enum: ["pending", "accepted", "declined", "revoked", "expired"],
    })
      .notNull()
      .default("pending"),
    title: text("title").notNull(),
    dueDate: text("due_date"),
    dueTime: text("due_time"),
    priority: text("priority", { enum: ["low", "med", "high"] })
      .notNull()
      .default("med"),
    note: text("note"),
    acceptToken: text("accept_token").notNull().unique(),
    acceptedTodoId: text("accepted_todo_id"),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    ...timestamps,
  },
  (t) => [
    index("todo_share_recipient_user_idx").on(t.recipientUserId, t.status),
    index("todo_share_recipient_email_idx").on(t.recipientEmail),
    index("todo_share_sender_idx").on(t.senderUserId, t.status),
  ]
);

export const expenses = sqliteTable(
  "expense",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amountCents: integer("amount_cents").notNull(), // store as integer cents
    currency: text("currency").notNull().default("INR"),
    category: text("category").notNull(),
    note: text("note"),
    date: text("date").notNull(), // YYYY-MM-DD
    ...timestamps,
  },
  (t) => [
    index("expense_user_idx").on(t.userId),
    index("expense_user_date_idx").on(t.userId, t.date),
  ]
);

export const categories = sqliteTable(
  "category",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    ...timestamps,
  },
  (t) => [uniqueIndex("category_user_name_idx").on(t.userId, t.name)]
);

export const documents = sqliteTable(
  "document",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull().default("Untitled"),
    body: text("body").notNull().default(""),
    tags: text("tags", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    ...timestamps,
  },
  (t) => [index("document_user_idx").on(t.userId)]
);

export type User = typeof users.$inferSelect;
export type DailyNote = typeof dailyNotes.$inferSelect;
export type Todo = typeof todos.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Document = typeof documents.$inferSelect;
export type PushSubscription = typeof pushSubscriptions.$inferSelect;
export type TodoShare = typeof todoShares.$inferSelect;
