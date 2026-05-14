# Setup

This guide walks you from zero to a running local dev server, then to a deployed production app on Vercel + Turso.

---

## 1. Local development

### 1.1 Install deps
```bash
npm install
```

### 1.2 Create `.env`
Copy the example and fill it in.
```bash
cp .env.example .env
```

You need three things filled in for full functionality. To skip auth and just see the UI shell, you can leave Google blank — but sign-in will not work.

#### a) `AUTH_SECRET`
```bash
openssl rand -base64 32
```
Paste the output into `.env`.

#### b) Google OAuth (for sign-in)
1. Open [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials).
2. Create an OAuth 2.0 Client ID, application type **Web**.
3. Under **Authorized redirect URIs**, add:
   - `http://localhost:3000/api/auth/callback/google` (dev)
   - `https://YOUR-VERCEL-DOMAIN/api/auth/callback/google` (prod, add later)
4. Copy the Client ID and Client Secret into `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

#### c) Turso (database) — optional for local dev
For local dev you can leave the Turso vars blank. The app falls back to a local SQLite file at `./local.db`.

For production, set up Turso in section 2.

### 1.3 Create the database tables
```bash
npm run db:push
```
This creates `local.db` and applies the schema. Use `npm run db:studio` to browse the DB.

### 1.4 Run the dev server
```bash
npm run dev
```
Open http://localhost:3000.

---

## 2. Deploy to production (Vercel + Turso)

### 2.1 Create the Turso database
1. Install the Turso CLI: `brew install tursodatabase/tap/turso` (or see [docs](https://docs.turso.tech)).
2. Sign up / log in: `turso auth signup`.
3. Create a DB: `turso db create daily-prod`.
4. Get the URL: `turso db show daily-prod --url`.
5. Create an auth token: `turso db tokens create daily-prod`.
6. Apply the schema to it:
   ```bash
   TURSO_DATABASE_URL=<url> TURSO_AUTH_TOKEN=<token> npm run db:push
   ```

### 2.2 Deploy to Vercel
1. Push this directory to a GitHub repo (your call when to do this).
2. Go to [vercel.com/new](https://vercel.com/new) and import the repo.
3. Add the following **Environment Variables** to the Vercel project:
   - `AUTH_SECRET`
   - `AUTH_GOOGLE_ID`
   - `AUTH_GOOGLE_SECRET`
   - `TURSO_DATABASE_URL`
   - `TURSO_AUTH_TOKEN`
   - `AUTH_TRUST_HOST=true` (required so Auth.js trusts the Vercel domain)
4. Click **Deploy**.

### 2.3 Update Google OAuth with the Vercel URL
After the first deploy, copy the production URL and add it as an authorized redirect URI in Google Cloud Console:
```
https://YOUR-VERCEL-DOMAIN/api/auth/callback/google
```

That's it. Sign in with Google on the deployed site — it should work end-to-end.

---

## 3. Useful commands

```bash
npm run dev          # dev server
npm run build        # production build
npm run start        # serve production build locally
npm run lint         # ESLint
npm run db:generate  # generate Drizzle migration files from schema
npm run db:push      # push schema directly to DB (skip migration files)
npm run db:studio    # open Drizzle Studio in browser
```
