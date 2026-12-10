# 5 Across Judge Scoring App

Web app for Awesome Inc’s **5 Across** pitch competitions. Judges score companies during the event; admins configure the round, message judges, save results, and archive history.

Built for a live event night: fast scoring, draft saves, per-company submissions, weighted totals, live rankings, and past competition look-up.

Website will be configured for judges by Awesome Inc prior to event. Ask Kyle for login info.

---

## Day-one setup (new intern)

1. Get access to the GitHub repo (`ainc/5across-judges-app`), the Supabase project, and Netlify (ask Kyle).
2. Copy env values into a local `.env` (see [Environment variables](#environment-variables)).
3. Install and run:

```bash
npm install
npm run db:deploy    # apply Prisma migrations to Supabase
npm run db:seed      # WARNING: wipes competition data; creates users + sample rounds
npm run dev          # http://localhost:3000 → redirects to /login
```

4. Sign in (defaults after seed):
   - Admin: `admin` + `ADMIN_PASSWORD`
   - Judges: `judge1` / `judge2` / `judge3` + `JUDGE_PASSWORD`
5. Walk the product once: score as a judge on `/` → submit one company → check `/results` → explore `/admin` and `/admin/archived`.

**Do not run `db:seed` against production** unless you intend to wipe all competitions (and their judges, companies, scores, and notes). Seed upserts the admin and judge1/2/3 logins; it does not delete other user accounts or the previous-judges list.

---

## Who uses what

| Role | Routes | What they do |
|------|--------|--------------|
| **JUDGE** | `/`, `/results` | Score companies for the active competition; view rankings |
| **ADMIN** | `/`, `/results`, `/admin`, `/admin/archived` | Everything judges can do, plus pick any judge’s score sheet, edit config, message judges, snapshot/archive rounds, end the round, and download archived scores as CSV |

Judges will be signed in by Awesome Inc prior to the event. Admins run the competition from `/admin`. The header links are Scoring, Current Results, and (for admins) Admin Dashboard, plus dark mode and sign out.

---

## Tech stack

| Layer | Choice |
|-------|--------|
| App | Next.js 16 (App Router), React 19, TypeScript |
| UI | Tailwind CSS 4, MUI 9 icons/components, Emotion (`@mui/material-nextjs`). Dark mode is a `dark` class on `<html>`, stored in `localStorage` |
| Auth | NextAuth v5 (Credentials + JWT, 8-hour sessions) |
| DB | Supabase Postgres via Prisma 6 (`DATABASE_URL` pooler + `DIRECT_URL` for migrations) |
| Validation | Zod 4 |
| Deploy | Netlify (frontend) + Supabase (database) |

This is **not** classic Next.js 13/14 knowledge. Before changing framework APIs, skim `node_modules/next/dist/docs/` and `AGENTS.md`. Auth edge gating lives in `src/proxy.ts` (Next 16 “proxy”), not a `middleware.ts` file.

---

## How the app is organized

```
src/
  app/                      # Routes (App Router)
    page.tsx                # `/` judging UI
    login/page.tsx          # `/login`
    admin/page.tsx          # `/admin` (ADMIN only)
    admin/archived/page.tsx # `/admin/archived` (ADMIN only)
    results/page.tsx        # `/results`
    api/                    # REST route handlers (most mutations)
  auth.ts / auth.config.ts  # NextAuth setup + route authorization rules
  proxy.ts                  # Auth gate for matched routes
  components/
    JudgingPage.tsx         # Main scoring screen
    CurrentResults.tsx      # Rankings: podiums + score tables
    AppNav.tsx              # Scoring / Current Results / Admin / sign out
    admin/                  # AdminDashboard, archived page, modals
  hooks/
    useJudgingSession.ts    # Judge page data/load/save
    useAdminDashboard.ts    # Admin page state + API calls
  lib/
    prisma.ts               # Prisma client singleton
    require-auth.ts         # requireAuth / requireAdmin / requireScorer
    auth-users.ts           # Login + username → Judge.id on the active round
    judge-logins.ts         # Create, rename, and retire judge User rows
    scoring.ts              # Weights, half-point checks, rounding
    judging-format.ts       # Score and timestamp display
    competition-results.ts  # Rankings from published scores
    archived-competition-csv.ts # Archived score CSV and zip download
    competition-snapshot.ts # Archive / copy competitions
    start-competition.ts    # New active round (default judges + companies)
    admin-api.ts            # Browser helpers for admin fetches
prisma/
  schema.prisma             # Data model
  seed.ts                   # Users + sample competitions
  migrations/               # Including Supabase RLS policies
```

**Mental model:** pages/hooks are UI; business rules live in `src/lib/*`; persistence goes through Prisma in API routes. There are only a couple of server actions (`login`, plus `POST /api/sign-out`); almost everything else is `/api/...`.

---

## Product flows

### Scoring (event night)

1. Load active config: `GET /api/competitions/active` (judging page also polls ~every 5s for config changes).
2. Load that judge’s grid: `GET /api/scores?competitionId=&judgeId=` (scores, published scores, notes, which companies are submitted).
3. Save: `POST /api/scores` with `{ competitionId, judgeId, isFinal, companyId?, notesOnly?, entries[], notes[] }`.
   - **Draft:** autosaved. Incomplete grids allowed. Does not change `publishedScore`.
   - **Company submit** (`isFinal: true` plus `companyId`): every category for that company is required. Scores must be **1–5 in half-point steps** (`1`, `1.5`, … `5`). That company’s working scores are copied onto `publishedScore`. Other companies on the same request stay drafts. A company can be edited and submitted again.
   - **Notes:** optional text per company × category (`JudgeNote`). Notes can save on their own (`notesOnly`).
4. Per-company weighted total: `sum(score × weight/100)`, then rounded to **2 decimals** (`roundToHundredth`). Cell values display with **1 decimal**. Input rounding to the nearest half point is `roundScore` in `src/lib/scoring.ts`.
5. Company score on results: average of judges who have a **published** score for that company (not merely a saved draft). Highest score = highest average. Pitch order follows company creation order.

Judges are locked to their own `judgeId`. Admins can switch between judges on `/`. The scoring screen also has a scoring guide, previous/next company, Tab-down through a column, reset scores for the open company (notes stay), and a unicorn marker for companies that judge has submitted.

### Admin: configure the active round

From `/admin` (via `useAdminDashboard` → `PUT /api/admin/competition`):

- Competition name + event date (`MM/DD/YYYY`)
- Judges (display name + login username), companies, categories (name, description, weight; weights must total **100%**)
- Per-judge messages (`Judge.message`). Judges can dismiss their own message (`PUT /api/judges/message`)
- Previous judges list: removed judges can be added back onto the active round
- Submitted-scores table (which judge × company cells are published) and a highest-score panel
- Results preview (polls ~every 15s)
- **Reset Settings** puts the default judge and company names back in the form (it does not save until Manage Judges / Manage Companies is saved):
  - Judges become **Judge A**, **Judge B**, and **Judge C** (three rows; extras drop off the form). Usernames already on those rows stay; an empty row gets `judge1` / `judge2` / `judge3`. Per-judge messages clear
  - The first five companies are renamed **Company A** through **Company E**. Further companies keep their names. Companies are not added if there are fewer than five

### Admin: save results / next round / history

| Action | API | Effect |
|--------|-----|--------|
| Copy into archive | `POST /api/admin/competition/save-results` | Stores `resultsSummary` and deep-copies the competition into an archived copy (active round stays active) |
| End and start new | `POST /api/admin/competition/end` | Ending always archives the current round (`resultsSummary`, `isActive: false`) and immediately starts the next active round. Same name, date + 7 days, copied categories and `judgeMessage`. Judges and companies are replaced with the defaults: **Judge A** / `judge1`, **Judge B** / `judge2`, **Judge C** / `judge3`, and **Company A**–**Company E** |
| Start when none is live | `POST /api/admin/competition/next` | Same default judges and companies, only if nothing is active. Copies categories from the latest archive when there is one |
| List / view archived | `GET /api/admin/competitions/archived` (+ `/[id]`) | Past rounds. UI is `/admin/archived` |
| Download archived scores | `POST /api/admin/competitions/archived/export` | CSV for one selected competition, or a zip of CSVs for several. See [CSV download](#csv-download-archived-scores) |
| Create archived | `POST /api/admin/competitions/archived` | New inactive competition (prompted from the archive page; categories copied from a template) |
| Make archived live | `POST .../archived/[id]` | Swaps which competition is active |
| Delete archived | `DELETE .../archived/[id]` | Cannot delete the active competition |

Historical rankings are recomputed from **published** scores, not from a frozen number alone. `resultsSummary` is a text snapshot stored when results are copied or a round is ended.

### CSV download (archived scores)

On `/admin/archived`, check one or more archived competitions and choose **Download Selected**. The active round is not in this list and cannot be downloaded.

| Selection | File |
|-----------|------|
| One competition | One CSV, named from the competition name and event date (`5-Across-Finals-12-16-2026.csv`) |
| Two or more (up to 50) | `archived-competitions.zip`, with one CSV per competition inside an `archived-competitions/` folder |

If two selected competitions would get the same file name, the second is saved as `…-2.csv`, then `…-3.csv`. The file is UTF-8 with a BOM so Excel opens the columns correctly. Rows use Windows line endings.

Each CSV has one row per **judge × company × category**. Judges are ordered by name. Companies follow pitch order (the order they were added). Categories follow the order they were created. A judge who never submitted a company still gets rows for that company; the score cell is blank. Only **published** scores are filled in. Drafts are left blank. Notes, presenters, and the overall ranking are not columns. A weighted total is `score × weight / 100`, summed across that judge’s categories for the company.

| Column | What it contains |
|--------|------------------|
| `competition` | Competition name |
| `date` | Event date, shown the same way as on the archive page (for example `12/16/2026`) |
| `judge` | Judge display name, not the login username |
| `pitch` | Pitch number, starting at 1, in the order companies were added |
| `company` | Company name |
| `category` | Category name |
| `description` | Category description |
| `weight` | That category’s weight, as a percent. Weights for one competition total 100 |
| `score` | That judge’s published score for this company and category, from 1 to 5 in half-point steps, written with two decimals (`4.50`). Blank when this judge has no published score for the cell |

---

## Auth (how login actually works)

```
/login form
  → loginAction (server)
  → NextAuth Credentials → getUserFromDb()  [src/lib/auth-users.ts]
  → bcrypt check against User.passwordHash
  → JUDGE: resolveJudgeIdForUsername(username) against the *active* competition’s judges
  → JWT session (8 hours) with { role, judgeId }
```

Gates (all of these matter):

1. `src/proxy.ts` + `authorized` in `src/auth.config.ts` (page/API path rules). `POST /api/sign-out` is outside the proxy matcher
2. `requireAuth` / `requireAdmin` / `requireScorer` inside route handlers
3. Page-level redirects (e.g. non-admins hitting `/admin`)

**Judge linking:** a judge login is a `User` row whose `username` matches `Judge.username` on the active competition. Seeded logins are `judge1` / `judge2` / `judge3`. Adding or renaming a judge in admin creates or moves that `User` (`src/lib/judge-logins.ts`). New logins reuse the shared judge password hash (or `JUDGE_PASSWORD` if no judge user exists yet). A username already used by an admin cannot be given to a judge. Removing a judge drops the login when no remaining `Judge` row still uses that username, and stores the person on `PreviousJudge` so they can be added again.

Sign out asks for confirmation, then `POST /api/sign-out`.

This app does **not** use Supabase Auth. NextAuth + Prisma own authentication/authorization.

---

## Data model (Prisma)

Core idea: **every score row is scoped by `competitionId`**, so new rounds never overwrite old ones.

```
Competition (name, eventDate, isActive, judgeMessage?, resultsSummary?)
  ├── Judge[]                 (unique name and username per competition; optional message)
  ├── Company[]               (unique name; optional presenter)
  ├── Category[]              (description, weight %, maxScore default 5)
  ├── SubmissionSession[]     (per judge; DRAFT | FINAL — drafts stay DRAFT; publishing is per score)
  ├── Score[]                 (judge × company × category; score + optional publishedScore / publishedAt)
  └── JudgeNote[]             (judge × company × category text)

User (username, passwordHash, role ADMIN|JUDGE)
  └── not a FK to Judge — linked at login time via matching username on the active round

PreviousJudge (name, username, usernameKey, hidden)
  └── roster of past judges; not tied to one competition
```

Schema: `prisma/schema.prisma`. Deleting a competition cascades to its judges, companies, categories, sessions, scores, and notes. Rankings read `publishedScore`. The working `score` is the draft, including edits made after a company was submitted.

---

## API reference

| Method | Path | Who | Purpose |
|--------|------|-----|---------|
| * | `/api/auth/[...nextauth]` | Public | NextAuth |
| POST | `/api/sign-out` | Logged in | End the session |
| GET | `/api/competitions/active` | Logged in | Active config + `configRevision` |
| GET | `/api/competitions` | Logged in | Competitions + winners |
| GET | `/api/competitions/:id/results` | Logged in | Rankings for one competition |
| GET/POST | `/api/scores` | Judge or Admin | Load / upsert scores and notes |
| GET | `/api/results` | Logged in | Rankings for active (or `?competitionId=`) |
| PUT | `/api/judges/message` | Judge or Admin | Clear that judge’s message |
| GET/PUT | `/api/admin/competition` | Admin | Read/update active config |
| POST | `/api/admin/competition/save-results` | Admin | Snapshot + archive copy |
| POST | `/api/admin/competition/end` | Admin | Archive current and start a new active round |
| POST | `/api/admin/competition/next` | Admin | Start a round when none is active |
| GET/POST | `/api/admin/competitions/archived` | Admin | List / create inactive |
| GET/POST/DELETE | `/api/admin/competitions/archived/:id` | Admin | Details / make live / delete |
| POST | `/api/admin/competitions/archived/export` | Admin | Download selected archived competitions as CSV or zip. Body: `{ "ids": ["…"] }`. At least one id, at most 50. One id returns `text/csv`; more than one returns `archived-competitions.zip` |
| PUT | `/api/admin/judges/:id/message` | Admin | Set or clear a per-judge message |
| GET | `/api/admin/previous-judges` | Admin | Past judges available to add |
| DELETE | `/api/admin/previous-judges/:id` | Admin | Remove a previous judge (fails if that username is still on the active round) |
| GET | `/api/admin/taken-usernames` | Admin | Usernames already used |

---

## Environment variables

Create a `.env` in the repo root (see `.env.example`).

| Variable | Required | Notes |
|----------|----------|-------|
| `DATABASE_URL` | Yes | Supabase **transaction pooler** URI (port `6543`, append `?pgbouncer=true`) |
| `DIRECT_URL` | Yes | Supabase **direct** URI (port `5432`) — used by Prisma migrations |
| `AUTH_SECRET` | Yes in prod | `openssl rand -base64 32`. Dev has a hardcoded fallback in `auth.config.ts` |
| `ADMIN_PASSWORD` | Yes for seed | Password for the admin user |
| `JUDGE_PASSWORD` | Yes for seed | Shared password for judge1/2/3. Also used when the first judge login is created and no judge user exists yet |
| `ADMIN_USERNAME` | Optional | Default `admin` |
| `JUDGE1_USERNAME` / `JUDGE2_USERNAME` / `JUDGE3_USERNAME` | Optional | Defaults `judge1` / `judge2` / `judge3` (seed only; later judges get usernames in admin) |

Supabase: **Project Settings → Database** for the two connection strings.

---

## Scripts

| Script | What it does |
|--------|----------------|
| `npm run dev` | Local Next.js server |
| `npm run build` / `start` | Production build / run |
| `npm run lint` | ESLint |
| `npm run db:deploy` | `prisma migrate deploy` (use against Supabase) |
| `npm run db:migrate` | `prisma migrate dev` (create/apply migrations locally) |
| `npm run db:seed` | Seed users + sample competitions (**destructive** to competition data) |
| `npm run db:generate` | Regenerate Prisma client |

---

## Deploy (Netlify + Supabase)

1. Set the same env vars on the Netlify site (`DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, passwords/usernames as needed).
2. Run `npm run db:deploy` against Supabase whenever migrations change (including after pull), so schema + RLS stay in sync.
3. Push to the connected GitHub branch; Netlify builds with `npm run build`.

There is no `netlify.toml` in the repo today — build settings live in the Netlify UI.

### Supabase RLS (important)

Migrations turn on Row Level Security and **deny** `anon` / `authenticated` access through the Supabase Data API. That is intentional: the app talks to Postgres with Prisma’s DB URL (privileged), not with the anon key. Do **not** add `auth.uid()` policies unless you migrate this app to Supabase Auth + PostgREST. App authorization stays in Next.js (`requireAuth` / `requireAdmin` / `requireScorer`).

---

## Gotchas you’ll hit

1. **MUI icon hover overlays in production** — Filled + outline icons are stacked and toggled with CSS. Emotion styles can fight `globals.css` on Netlify. Fix already in place:
   - `AppRouterCacheProvider` with `enableCssLayer: true` in `src/app/layout.tsx`
   - `!important` overlay rules in `src/app/globals.css`
   - Prefer unique class names when two buttons share similar icon CSS (e.g. archived delete vs message delete).
2. **`db:seed` deletes all competitions** (and cascaded scores, notes, judges, and companies). Safe for a fresh local DB; dangerous on shared/prod.
3. **Score range is 1–5 in half-point steps** (`isScoreInRange` / `normalizeScore`). Some older error strings may say “0 and 5” — trust the code.
4. **Cell display is 1 decimal. Weighted totals and rankings are 2 decimals** (`formatWeightedTotal`, `roundToHundredth`). `roundScore` only snaps an entered value to the nearest 0.5.
5. **Judge login is the username on the active competition.** Renaming a username renames or creates the `User` row. Reordering judges is safe; deleting one can remove the login. Adding a judge needs a username that is not already an admin.
6. **Admin unique-name and username renames** sometimes use a two-phase `__tmp_` update to avoid Postgres unique constraint collisions — don’t “simplify” that without understanding why (`src/app/api/admin/competition/route.ts`, `src/lib/judge-logins.ts`).
7. **Local SQLite is gone.** Everything expects Supabase Postgres.
8. **Next.js 16 differs** from older docs; check `AGENTS.md` / local Next docs before inventing middleware or App Router patterns.
9. **Drafts do not affect Current Results.** Only `publishedScore` (set when that company is submitted) is averaged. `SubmissionSession.status` is not what the results page reads.
10. **Ending a round always starts the next one.** The ended round is archived, and the new live round is created in the same request with **Judge A** / `judge1`, **Judge B** / `judge2`, **Judge C** / `judge3`, and **Company A**–**Company E**. Categories, competition name, and `judgeMessage` are copied. Use **Copy into Archive** when the live round should stay live. **Reset Settings** only renames toward those same defaults in the form; it does not start a round.

---

## Suggested first debugging path

When something breaks on scoring or results:

1. Reproduce as `judge1` and as `admin`.
2. Trace UI → hook → API:
   - Judging: `JudgingPage` → `useJudgingSession` → `/api/scores` → `scoring.ts`
   - Results: `/results` or admin preview → `competition-results.ts` (`publishedScore` only)
   - Admin save/end: `useAdminDashboard` → `/api/admin/competition/*` → `competition-snapshot.ts` / `start-competition.ts`
3. Confirm which competition is `isActive: true` in Supabase (Table Editor) if the UI looks “stuck” on an old round. If a submitted company is missing from results, check `Score.publishedScore` for that judge, not only `Score.score`.

---

## Contact / ownership

Product owner: Awesome Inc staff running 5 Across.  
Repo: `https://github.com/ainc/5across-judges-app`  
When you leave, update this README with anything that surprised you — especially env access, Netlify project name, and event-night runbooks.
