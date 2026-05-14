# Todos — Feature Spec

## Purpose
A lightweight, single-user task list embedded inside the "daily" personal-tracker app. Every todo is private to its owner. Optimized for quick capture and same-day execution.

## User stories
- As a signed-in user, I can add a todo by typing a title and pressing Enter.
- I can mark a todo complete (or uncomplete) with a single click.
- I can delete a todo I no longer want.
- I can reorder todos within the current view by drag-and-drop.
- I can filter the list by **today / upcoming / overdue / completed / all**.
- I can assign a due date (YYYY-MM-DD) and priority (low/med/high) to a todo.
- I cannot see or modify any other user's todos.

## Non-goals (v1)
- Sub-tasks / nested checklists.
- Recurring todos.
- Reminders / notifications.
- Sharing or collaboration.
- Bulk edit, multi-select, or tags.
- Rich-text in titles.

## Data model
Table: `todo` (see [db/schema.ts](db/schema.ts#L103-L120))

| Field      | Type                                | Notes                                              |
|------------|-------------------------------------|----------------------------------------------------|
| id         | text (cuid2), PK                    | generated server-side                              |
| userId     | text, FK → user.id, ON DELETE CASCADE | owner; rows are filtered by this on every query |
| title      | text, required                      | 1–500 chars                                        |
| dueDate    | text, nullable                      | `YYYY-MM-DD`, user-local                           |
| priority   | enum(low,med,high), default `med`   |                                                    |
| done       | boolean, default `false`            |                                                    |
| order      | integer, default `0`                | manual sort key within a user's list               |
| createdAt  | timestamp_ms                        |                                                    |
| updatedAt  | timestamp_ms                        | bumped on every mutation                           |

Index: `todo_user_idx` on `userId`.

## API
All routes require an authenticated session (`requireUser()`); 401 otherwise. All writes are scoped by `userId` server-side — clients never pass it.

### `GET /api/todos?filter=<filter>`
List todos for the current user.

- `filter`: one of `today | upcoming | overdue | completed | all` (default `all`).
  - `today`     → `dueDate = today AND done = false`
  - `upcoming`  → `dueDate >= today AND done = false`
  - `overdue`   → `dueDate < today AND done = false`
  - `completed` → `done = true`
  - `all`       → no extra filter
- Sort: `done ASC, order ASC, createdAt DESC`.
- 200 → `Todo[]`
- 400 → unknown filter

### `POST /api/todos`
Create a todo.
```json
{ "title": "string (1..500)", "dueDate": "YYYY-MM-DD?", "priority": "low|med|high?" }
```
- 201 → created `Todo`
- 400 → invalid body

### `PATCH /api/todos/[id]`
Partial update — any subset of `title`, `dueDate` (nullable), `priority`, `done`.
- 200 → updated `Todo`
- 400 → invalid body
- 404 → not found / not owned by caller

### `DELETE /api/todos/[id]`
- 200 → `{ ok: true }`
- 404 → not found / not owned

### `POST /api/todos/reorder`
```json
{ "ids": ["id1", "id2", ...] }
```
Sets each todo's `order` to its index in the array.
- Validates that every id belongs to the caller; otherwise 400.
- 1–500 ids per request.
- 200 → `{ ok: true }`

## UI
Page: [app/todos/page.tsx](app/todos/page.tsx) → server-side `requireUser()` gate, then renders [components/TodoList.tsx](components/TodoList.tsx).

Layout:
1. Filter pill row (`today | upcoming | overdue | completed | all`). Default tab on mount: `today`.
2. Single-line input + "Add" button. Enter submits.
3. List of todos, each row:
   - checkbox (toggles `done`)
   - title (strike-through when done)
   - due date (small, muted) — shown only if set
   - priority dot + label, colored (low=zinc, med=amber, high=red)
   - delete (✕) button, visible on row hover

Interactions:
- **Add**: optimistic; new todo prepended to local state on 2xx response.
- **Toggle done**: optimistic; if the new `done` value contradicts the current filter (e.g. completing in `today`), remove from view after the request resolves.
- **Delete**: optimistic; removed from list immediately.
- **Reorder**: drag any row onto another to move; sends the new id ordering to `/api/todos/reorder`.

Empty state: "Nothing here." Loading state: "Loading…".

## Authorization & isolation
- Every API route calls `requireUser()` and filters by `userId` in the WHERE clause.
- `PATCH`/`DELETE` use `(id, userId)` predicates — a 404 is returned for both "doesn't exist" and "exists but owned by someone else", so existence is not leaked.
- `reorder` pre-checks that every submitted id belongs to the caller before issuing updates, inside a transaction.

## Validation
Server-side via Zod ([app/api/todos/route.ts](app/api/todos/route.ts#L11-L15), [app/api/todos/[id]/route.ts](app/api/todos/[id]/route.ts#L7-L12)):
- title: trimmed, 1–500 chars
- dueDate: `^\d{4}-\d{2}-\d{2}$` or null
- priority: enum
- done: boolean
- reorder ids: 1–500 string ids

## Known gaps / future work
- `dueDate` is treated as opaque user-local text; no timezone normalization on the server.
- `order` is a dense integer set per reorder request; no fractional indexing, so every drop rewrites all rows in the current view.
- The `today` filter currently hides todos with no `dueDate`. Decide whether undated todos should also appear there.
- No way to edit title, priority, or due date from the UI (the PATCH endpoint supports it; the client doesn't surface it).
- No keyboard shortcuts beyond Enter-to-add.
- No pagination — assumes a user's open list stays small.

---

# v2 — Reminders & Sharing

Two additions on top of the v1 single-user list:
1. **Reminders** — a todo can fire a notification at a chosen lead-time before it's due. Delivery via **Web Push** (default) and/or **Email**.
2. **Sharing** — a user can send a todo to someone by email. The recipient gets an offer they can **accept** (creating an independent copy in their list) or **decline**. If they don't have an account, the email doubles as an invite.

## User stories
**Reminders**
- I can pick a time of day on a todo, not just a date.
- I can choose when the reminder fires relative to the due moment (at time, 10 min before, 1 hour before, 1 day before, custom).
- I can enable/disable Web Push for this browser; once granted, reminders show up as system notifications.
- I can toggle Email reminders independently in settings; they go to the email I signed in with.
- Reminders for a todo stop firing if I complete or delete the todo before the fire time.

**Sharing**
- From a todo row, I can click "Send…" and enter one or more recipient emails plus an optional note.
- Each recipient gets an email and (if they're a registered user) an in-app entry under **Shared with me** with **Accept** / **Decline** actions.
- If a recipient has no account, the email contains an invite link; after they sign up, the pending share lands in their **Shared with me** list.
- I can see what I've sent under **Sent** with the recipient's status (pending / accepted / declined / expired).
- Accepting copies the todo into my list as a new, independently-owned row. Edits or completions don't sync back to the sender.

## Non-goals (v2)
- Live/synced shared todos — every accept creates an **independent copy**.
- Recurring reminders — a reminder fires at most once per todo.
- SMS / native mobile push — only Web Push + Email.
- Group lists, mentions, or comments.
- Editing a share after it's sent (sender can revoke a *pending* share; that's it).
- Snooze / "remind me again later" — out of scope; user can edit `reminderLeadMinutes` if they want.

## Data model changes

### `todo` — new columns
| Field                  | Type                          | Notes                                                                                       |
|------------------------|-------------------------------|---------------------------------------------------------------------------------------------|
| dueTime                | text, nullable                | `HH:MM` 24h in the user's timezone; ignored if `dueDate` is null                            |
| reminderLeadMinutes    | integer, nullable             | `0`, `10`, `60`, `1440`, or custom (1–43200). `null` = no reminder                          |
| reminderAt             | integer (timestamp_ms), null  | Server-computed absolute fire time (UTC); recomputed on every relevant write                |
| reminderSentAt         | integer (timestamp_ms), null  | Set when the worker dispatches; gate to prevent duplicates                                  |
| sourceShareId          | text, nullable, FK → todo_share.id | Set on rows created by accepting a share; nullable for normal todos                    |

Index: `todo_reminder_idx` on `(reminderAt)` where `reminderAt IS NOT NULL AND reminderSentAt IS NULL AND done = false` — backs the worker scan.

### `user` — new columns
| Field              | Type                                | Notes                                                              |
|--------------------|-------------------------------------|--------------------------------------------------------------------|
| timezone           | text, default `UTC`                 | IANA tz (e.g. `Asia/Kolkata`); set on first sign-in from browser   |
| emailRemindersEnabled | boolean, default `true`          | Per-user toggle for the email channel                              |

### `push_subscription` — new table
One row per browser/device that has granted Web Push permission.

| Field      | Type                                | Notes                                              |
|------------|-------------------------------------|----------------------------------------------------|
| id         | text (cuid2), PK                    |                                                    |
| userId     | text, FK → user.id, ON DELETE CASCADE |                                                  |
| endpoint   | text, unique, required              | Push service URL                                   |
| p256dh     | text, required                      | Client public key (base64url)                      |
| auth       | text, required                      | Client auth secret (base64url)                     |
| userAgent  | text, nullable                      | For the "manage devices" UI                        |
| lastSeenAt | integer (timestamp_ms)              | Bumped on each successful delivery                 |
| createdAt  | timestamp_ms                        |                                                    |

Index: `push_subscription_user_idx` on `userId`.

### `todo_share` — new table
One row per offer. A share is a frozen snapshot, not a live link to the source todo.

| Field           | Type                                | Notes                                                                              |
|-----------------|-------------------------------------|------------------------------------------------------------------------------------|
| id              | text (cuid2), PK                    |                                                                                    |
| senderUserId    | text, FK → user.id, ON DELETE CASCADE | Owner of the source todo at send time                                          |
| sourceTodoId    | text, FK → todo.id, ON DELETE SET NULL | Nullable so deleting the source doesn't drop the share record               |
| recipientEmail  | text, required                      | Lowercased, validated email                                                        |
| recipientUserId | text, FK → user.id, nullable        | Resolved at send time if the email matches a user, else on signup                  |
| status          | enum(pending,accepted,declined,revoked,expired) | Default `pending`                                                     |
| title           | text, required                      | Snapshot                                                                           |
| dueDate         | text, nullable                      | Snapshot                                                                           |
| dueTime         | text, nullable                      | Snapshot                                                                           |
| priority        | enum(low,med,high)                  | Snapshot                                                                           |
| note            | text, nullable                      | Optional message from the sender (1–1000 chars)                                    |
| acceptToken     | text, unique, required              | 32-byte URL-safe random; used in the email link                                    |
| acceptedTodoId  | text, FK → todo.id, nullable        | The new todo created on accept                                                     |
| expiresAt       | integer (timestamp_ms)              | Default `now + 30 days`                                                            |
| createdAt       | timestamp_ms                        |                                                                                    |
| updatedAt       | timestamp_ms                        |                                                                                    |

Indexes:
- `todo_share_recipient_user_idx` on `(recipientUserId, status)` — backs the "Shared with me" view.
- `todo_share_recipient_email_idx` on `recipientEmail` — used at signup to bind pending shares.
- `todo_share_sender_idx` on `(senderUserId, status)` — backs the "Sent" view.
- `todo_share_token_idx` unique on `acceptToken`.

## API

### Reminders

#### `POST /api/todos` and `PATCH /api/todos/[id]` — extended
Bodies accept two new optional fields:
```json
{ "dueTime": "HH:MM | null", "reminderLeadMinutes": "0..43200 | null" }
```
- If `dueDate` is null, `dueTime` and `reminderLeadMinutes` must be null (400 otherwise).
- The server computes `reminderAt = (dueDate + dueTime||"09:00") in user.timezone − reminderLeadMinutes` and stores as UTC ms. If the computed time is in the past, the row is saved but the worker will skip it.
- On any write that changes `dueDate`, `dueTime`, `reminderLeadMinutes`, `done`, or `userId`, `reminderSentAt` is **cleared** and `reminderAt` is recomputed.

#### `GET /api/push/vapid-public-key`
Returns the VAPID public key for the browser to subscribe with. Stable, env-driven.

#### `POST /api/push/subscriptions`
Body: a standard `PushSubscriptionJSON`. Upserts on `endpoint`.
- 201 → `{ id }`
- 400 → invalid subscription

#### `DELETE /api/push/subscriptions/[id]`
Caller must own it; 404 otherwise.

#### `PATCH /api/me/preferences`
```json
{ "emailRemindersEnabled": "boolean?", "timezone": "IANA tz?" }
```
- 200 → updated user prefs.

### Sharing

#### `POST /api/todos/[id]/share`
Body:
```json
{ "recipients": ["a@x.com", "b@y.com"], "note": "string?" }
```
- 1–10 recipients per request, de-duplicated, lowercased.
- For each recipient, creates a `todo_share` row in `pending`, with `recipientUserId` set if the email matches a `user`, and queues an email (transactional). The email contains the accept link `/share/[acceptToken]`.
- 201 → `{ shares: TodoShare[] }`
- 400 → invalid email / too many / source todo not owned

#### `GET /api/shares?box=inbox|sent`
- `inbox` → shares where `recipientUserId = me AND status = pending` (plus a `?include=all` flag to include accepted/declined).
- `sent` → shares where `senderUserId = me`, all statuses.
- 200 → `TodoShare[]`, sorted by `createdAt DESC`.

#### `POST /api/shares/[id]/accept`
- Caller must be the resolved `recipientUserId` (and share must be `pending`, not expired).
- Inside a transaction: inserts a new `todo` for the recipient using the snapshot fields, sets `acceptedTodoId`, flips status to `accepted`. New todo's `sourceShareId` points back at the share for traceability.
- 200 → `{ todo: Todo, share: TodoShare }`
- 404 → not found / not yours
- 409 → already resolved or expired

#### `POST /api/shares/[id]/decline`
- Flips status to `declined`. No todo is created.
- 200 → `{ share }`

#### `POST /api/shares/[id]/revoke`
- Sender only. Only valid if status is `pending`. Sets status to `revoked`; recipient view hides it.
- 200 → `{ share }`

#### Anonymous accept landing — `GET /share/[acceptToken]` (page, not API)
- If the share is `pending` and unexpired:
  - **Not signed in**: prompt to sign in or sign up. The email is pre-filled. On account creation, all pending shares for that email get their `recipientUserId` filled in (see "Invite flow" below).
  - **Signed in as the matching account**: render the share card with Accept / Decline.
  - **Signed in as a different account**: explain the mismatch and offer to switch accounts.
- Else: render a final-state page (already accepted / declined / expired / revoked).

## Invite flow (recipient has no account)

1. `POST /api/todos/[id]/share` creates `todo_share` rows with `recipientUserId = null`.
2. Email sent: "Alice sent you a todo: <title>. Open it: <link>".
3. Recipient signs up (any auth provider). At the end of `signUp`/first sign-in, the server runs:
   ```sql
   UPDATE todo_share
   SET recipient_user_id = :newUserId, updated_at = now()
   WHERE recipient_email = :email AND recipient_user_id IS NULL AND status = 'pending';
   ```
4. They land at `/share/[token]` (if they came in via the email link) or at `/todos` where a banner says "You have N pending shares" linking to **Shared with me**.

## UI

### Todo row — additions
- Right of the due-date label: a small **clock + bell** icon. Empty if no reminder. Filled if `reminderLeadMinutes != null`.
- Hover row reveals two new buttons next to delete:
  - **🔔 Remind** — opens a popover: time-of-day picker (defaults to `09:00` if blank) + lead-time select (`At due time / 10 min before / 1 hr before / 1 day before / Custom…`). Save patches the todo.
  - **↗ Send** — opens a modal: emails chip-input, optional note, "Send" button. Calls `POST /api/todos/[id]/share`.

### New routes
- `/todos/shared` — two tabs, **Inbox** and **Sent**.
  - Inbox card: title + sender name/email + snapshot due/priority + **Accept** / **Decline**.
  - Sent card: title + recipient email + status badge + (if pending) **Revoke**.
- `/share/[token]` — accept landing described above.
- `/settings/notifications` — toggles for Web Push (with **Enable on this device** button that triggers `Notification.requestPermission()` and registers the subscription) and Email reminders. Lists registered devices with a **Remove** action.

### First-time push enablement
A small banner appears at the top of `/todos` the first time a user sets any reminder, if Web Push hasn't been enabled on this device: "Reminders won't reach this browser until you enable notifications. **Enable**." Clicking runs the subscribe flow. Dismissible.

## Reminder dispatcher (background job)

A cron-driven endpoint, `POST /api/internal/reminders/tick`, runs every **60 s** (Vercel Cron or equivalent). Auth: shared secret in `Authorization: Bearer …`.

For each `todo` where `reminderAt <= now() AND reminderSentAt IS NULL AND done = false`:
1. Load owner and their channel prefs + push subscriptions.
2. Build payload: `{ todoId, title, dueDate, dueTime, priority }`.
3. If Web Push enabled, fan-out to each subscription. On `410 Gone` / `404`, delete the subscription.
4. If `emailRemindersEnabled`, send one email.
5. Set `reminderSentAt = now()`. Done.

Failure handling: a per-todo try/catch keeps one bad row from poisoning the batch. A row that errors three ticks in a row gets `reminderSentAt` stamped anyway to stop retries — logged for investigation.

## Authorization & isolation
- `requireUser()` on every route as before.
- Share routes: `accept`/`decline` check `recipientUserId = me`; `revoke` checks `senderUserId = me`; the share is `pending`.
- Accept tokens are single-purpose: knowing one only lets a signed-in account whose email matches the share's `recipientEmail` proceed. The token alone never grants access.
- Push subscriptions are scoped to `userId`; the worker only loads subscriptions for the owning user.
- The internal cron endpoint rejects requests without the shared secret.

## Validation
- `dueTime`: `^([01]\d|2[0-3]):[0-5]\d$` or null.
- `reminderLeadMinutes`: integer, `0..43200` (30 days) or null.
- `timezone`: must parse via `Intl.DateTimeFormat` `timeZone` option (reject otherwise).
- `recipientEmail`: RFC-5322-ish via Zod `.email()`, lowercased, length ≤ 254.
- `note`: trimmed, ≤ 1000 chars.
- Email recipient count per request: 1–10.

## Migration notes
- Adding columns is backward-compatible — existing todos have `dueTime`, `reminderLeadMinutes`, `reminderAt`, `reminderSentAt`, `sourceShareId` all `NULL`.
- `users.timezone` defaults to `UTC`; the client should `PATCH /api/me/preferences` with `Intl.DateTimeFormat().resolvedOptions().timeZone` on first load after deploy.
- New env vars: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `EMAIL_FROM`, `RESEND_API_KEY` (or chosen provider), `INTERNAL_CRON_SECRET`.

## Known gaps / future work (v2)
- No reminder snooze; user has to re-edit `reminderLeadMinutes`.
- No bulk-send (one recipient list, many todos at once).
- Accepted copies don't surface "originally from <sender>" in the UI — only in the data (`sourceShareId`).
- Worker assumes a 60-second tick is good enough; a reminder set for `09:00:30` may fire up to ~60 s late.
- No de-duplication if the same email is invited by two senders before they sign up — they'll see both in Inbox after signup (this is intentional, but worth flagging).
- iOS Safari Web Push requires the site be installed to the home screen on older iOS versions; reminder UX on those clients will be email-only.
