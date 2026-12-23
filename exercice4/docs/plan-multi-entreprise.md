# Plan: Mission Control for many companies

Status: built on 23 Dec 2026 (steps 1–8). Choices made: platform admins never see company data; requests reviewed by hand (no self sign-up); plans have names only, no payment; one e-mail = one company; no mail service yet (the back office shows the activation link).

**Changed the same day, at the user's request:** the request form and its review are gone. Visitors sign up themselves from the prices (Essai free, Standard 149 TND, Pro 390 TND a month), pay through a test gateway (built-in sandbox, or Stripe in test mode) and land in their new company. The back office got a light/dark switch (light by default), "Nouvelle entreprise" and an Administrateurs tab. Sections below that describe `subscription_requests` are history; the current rules are in `CLAUDE.md`.

Also found and fixed while building it: `dim_date` ended on 2026-12-31, and every save writes an `activity_log` row dated today linked to it, so saving would have failed from 1 January 2027. The calendar now runs to 2030-12-31.

Differences from the plan below: `company_id` is added by a migration, not by `gen-schema.js` (it is web-only, like `author_user_id`); a suspended company can also be deleted for good from the back office.

## Goal

Today the app serves one company. Afterwards:

1. a public **landing page** with a subscription form;
2. the **Mission Control team** (platform admins) reviews each request in a back office;
3. **accepting** a request creates the company and its first admin;
4. each company sees **only its own data**, and manages its own users (admin / manager / analyst).

## Who is who

| Kind of account | Table | Signs in at | Can do |
|---|---|---|---|
| Mission Control admin | `platform_admins` | `/admin/login` | review requests, create, suspend or reactivate companies, see usage figures. **No access to company data.** |
| Company user | `users` (+ `company_id`) | `/app` (as today) | what their role allows, inside their company only |
| Visitor | none | `/` | read the landing page, send a request |

The two kinds of accounts never mix: separate tables, separate Sanctum guards, separate tokens.

## Data model

### New tables

**`companies`**
`id`, `name`, `slug`, `sector`, `size`, `currency` (default TND), `logo_path`, `plan` (Essai / Standard / Pro), `status` (`active` / `suspendue`), `created_at`, `updated_at`.

**`platform_admins`**
`id`, `name`, `email` (unique), `password`, `remember_token`, timestamps.
Created by an artisan command (`php artisan mc:platform-admin`), never by a public page.

**`subscription_requests`**
`id`, `company_name`, `sector`, `size`, `currency`, `contact_name`, `contact_email`, `phone`, `plan`, `message`,
`status` (`en_attente` / `acceptée` / `refusée`), `reason`, `reviewed_by` (→ `platform_admins`), `reviewed_at`,
`company_id` (→ `companies`, filled on acceptance), `ip`, timestamps.

**`platform_audit`** (append-only)
who (platform admin), what (`Demande acceptée`, `Entreprise suspendue`…), target, when.

### Changes to existing tables

- `users`: add `company_id` (required, foreign key → `companies`). Email stays unique across the whole app, so one person = one company (simple; several companies per user can come later).
- **Every business table** (27 of the 28 in `config/mission_control.php`): add `company_id`.
  - `dim_date` stays shared (a calendar is the same for everyone).
- **Primary keys become `(company_id, <id>)`**. The ids are business codes (`EV0001`, `C001`, `PR001`), and the frontend makes the next one with `nextId()`. Two companies will both have an `EV0001`, so the id alone can't be unique.
- **Foreign keys become composite too**: `(company_id, customer_id)` → `customers(company_id, customer_id)`. This also makes it impossible for a row to point at another company's record.
- These columns are added in `tools/gen-schema.js` (which writes `config/mission_control.php`), not by hand, as the project rules require.

### Existing data

A migration creates company #1, **"Entreprise de démonstration"**, and sets `company_id = 1` on every current row and user. Nothing is lost; the demo account keeps working.

## Backend (Laravel)

### Tenant isolation (the most important part)

The API uses `DB::table($table)` in `FeedController` and `RecordController`, not Eloquent models, so a model global scope is not enough. Instead:

1. Middleware `SetCompany`: after `auth:sanctum`, reads `$request->user()->company_id`, refuses if the company is suspended (403 "Entreprise suspendue").
2. A helper `Tenant::table($name)` = `DB::table($name)->where('company_id', <current company>)`. Every read, update and delete in the API goes through it (except `dim_date`).
3. On insert, `company_id` is set by the server, **never taken from the request**.
4. `/api/feeds`, `/api/schema`, `/api/users` filter by company. A company admin manages users of their company only.
5. A test that greps the controllers for a bare `DB::table(` call, so a missed filter fails CI.

### Public subscription

- `POST /api/subscriptions` (no sign-in): validation, `throttle:3,60` per IP, hidden honeypot field, refuse if the email already has a user or a pending request.
- Answer: 201 "Merci, votre demande est en cours d'examen."

### Back office API (`/api/admin/...`, guard `platform`)

| Route | Does |
|---|---|
| `POST /admin/login`, `POST /admin/logout` | sign-in for platform admins |
| `GET /admin/requests?status=` | list requests |
| `POST /admin/requests/{id}/accept` | one transaction: create `companies` row → create first `users` row (role `admin`, random password) → mark request `acceptée` → write `platform_audit` → send the welcome email (after commit) |
| `POST /admin/requests/{id}/reject` | status `refusée`, optional reason, polite email |
| `GET /admin/companies` | list with user count, row count, last activity |
| `PATCH /admin/companies/{id}` | suspend / reactivate, change plan |

### Emails

- Laravel Mailables, in French: request received (to the visitor), new request (to platform admins), accepted (link to set the password, valid 48 h, Laravel password broker), refused.
- Mail service on Railway: Brevo or Resend (free tiers). Until one is set, `MAIL_MAILER=log` and the link is shown to the admin to send by hand.

### New companies start empty

After acceptance the company has no data. A **"Démarrer"** guide in the app: create departments, add employees, invite colleagues, then fill the tables (forms or the data management page).
Option for later: a checkbox "Ajouter des données de démonstration" that copies the demo data set into the new company.

## Frontend

### Landing page (`/`)

Built in the same React app (new entry, no dashboard code loaded). Same design rules as the app (flat ink surfaces, Archivo, accent only on the main action).
Sections: headline + screenshot, what it does (KPIs, tasks and calendar, risks, AI assistant), plans, the **"Demander un accès"** form, footer.
Links: "Se connecter" → `/app`, small "Administration" link is **not** shown (admins type `/admin`).

### Back office (`/admin`)

Its own small app (separate sign-in page):
- **Demandes d'inscription**: tabs En attente / Acceptées / Refusées, badge with the pending count, detail panel with Accepter / Refuser.
- **Entreprises**: table (name, plan, users, status, created), Suspendre / Réactiver.
- **Journal**: `platform_audit`.

### In the company app

- Company name (and logo) in the sidebar instead of the fixed name.
- Registration page `/app` → "Créer un compte" is **removed**: users are invited by their company admin (Utilisateurs et rôles page already exists).
- "Démarrer" guide when the company has no data.

## Routes after the change

| URL | What |
|---|---|
| `/` | landing page |
| `/app/...` | company app (as today) |
| `/admin/...` | back office |
| `/api/...` | company API |
| `/api/admin/...` | back office API |

`routes/web.php` gets the two new catch-alls; the build keeps going to `public/spa` (one Vite build, three entries).

## Order of work

| # | Step | Check |
|---|---|---|
| 1 | `companies` table, `company_id` on users and all business tables, composite keys, migration of existing data to company #1 (in `gen-schema.js`) | `mc:import --check` totals unchanged; PHPUnit green |
| 2 | `SetCompany` middleware + `Tenant::table()`; feeds, schema, records, users filtered | new test: two companies, each sees only its rows; ids `EV0001` exist in both |
| 3 | `platform_admins`, guard, `mc:platform-admin` command, back office API | tests: a company token gets 401/403 on `/api/admin`, and the reverse |
| 4 | `subscription_requests`, public form API, accept / reject, emails (log mailer) | tests: accept creates company + admin in one transaction; spam limits |
| 5 | Back office pages | e2e: sign in as platform admin, accept a request |
| 6 | Landing page + form | e2e: send the form → request appears in the back office |
| 7 | Company name in the app, remove open registration, "Démarrer" guide | e2e: the new admin sets a password, signs in, sees an empty company, invites an analyst |
| 8 | Update `e2e*.js`, `CLAUDE.md`, the report if needed; deploy to Railway | full suites on the live site |

### Railway deploy of step 1

Step 1 changes primary keys on live data. Before deploying: back up every table (the `backup_<name>_*` mechanism of `docker/start.sh` already exists), deploy, then check the live totals and the demo account. Never `migrate:fresh` on Railway.

## Open choices

1. Can a platform admin look inside a company for support? Proposed: **no** for now; later a logged "voir comme le client" button.
2. Self-service sign-up with a free trial, or only requests reviewed by hand? Proposed: **reviewed by hand** first (this plan).
3. Plans and billing: names only for now, no payment.
4. One user in several companies: not now (email unique).
5. Which mail service on Railway (Brevo or Resend).
