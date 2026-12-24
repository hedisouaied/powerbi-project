# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Primary (confirmed):** directors and managers of small and mid-size companies in Tunisia and the Maghreb. They steer sales, projects, risks and teams today with spreadsheets, e-mail and WhatsApp, and want one shared place to see the state of the company and act on it.
- **Inside a client company:** analysts (operations), managers (customers, products, projects, money), administrators (the team and its accounts).
- **Mission Control team:** platform admins in the back office (`/admin`): sign-ups, companies, content of the public site.

## Product Purpose
Mission Control is a web "poste de pilotage" (control room) for a whole company: figures (revenue, margin, orders, company health), operations (missions, tasks, projects, calendar, approvals, decisions, collaboration, audit log), intelligence (assistant, root cause, forecasts, risk radar, network graph), simulation (what-if scenarios, crisis simulator, sandbox, time machine, comparison), a 2D/3D digital twin and geographic view, and data management. Success: a company signs up, pays, enters its data and runs its weekly steering in it.

## Positioning
- 35 pages in seven spaces (Pilotage, Opérations, Intelligence, Simulation, Monde, Données, Système) in one product, with the same calculations as the original Power BI dashboard.
- Each company has its own isolated space (database-enforced: no row can point at another company); three roles with server-checked rights; every change logged.
- In French, amounts in TND by default (also EUR, USD, MAD, DZD).

## Operating Context
- Self-service: visitors pick one of three paid plans, create their company space (company, name, e-mail, password) and pay by card; the space opens at once, empty, with a "Démarrer" guide.
- Payment is in **test mode** today (built-in sandbox with test cards; Stripe test mode ready but no key yet). Say so on the site; never claim real payments.
- A live demonstration space exists (demo account, invented company data).

## Capabilities and Constraints
- Stack: Laravel 13 API + MySQL (WSL locally, Railway live) and a React/TypeScript/Vite SPA. The public site, sign-up, app (`/app`) and back office (`/admin`) are one build.
- Plans (confirmed 23 Dec 2026, monthly, no free trial): **Essentiel 79 TND (5 accounts)**, **Standard 149 TND (15 accounts)**, **Pro 390 TND (unlimited accounts)**. All modules in every plan.
- Public content managed from the back office: blog articles, partners, clients/references, contact messages.
- Uploaded images are stored in the database (Railway's disk is not persistent).
- Undecided: real e-mail service (mail goes to the log; the back office shows links), real payment provider.

## Brand Commitments
- Name: Mission Control. Logo: the orbit mark (`Mark` in `frontend/src/AuthPage.tsx`).
- Font: Archivo Variable. Brand gold accent (#8C6100 light / #D09A38 dark) on ink/teal neutrals, as in the app.
- All copy in French. Plain words; no Power BI mentions on the public site.

## Evidence on Hand
- Real product: the app itself and screenshots of every module (`tools/` screenshot scripts; `frontend/public/landing/apercu.webp`).
- Real figures about the product: 35 pages, 7 spaces, 3 roles, 31 tables, 61 relationships, 2 themes, 5 currencies.
- **No real clients, partners, testimonials, press or usage numbers.** Clients and partners at launch are **sample entries, clearly marked as examples** (confirmed), replaced from the back office. Never invent testimonials with real-sounding quotes, client counts, ratings or ROI figures.

## Product Principles
1. Show the real product: screenshots and true facts, never invented proof.
2. One company, one space: isolation and rights are a promise, stated plainly.
3. Clarity for busy managers: what it does, what it costs, how to start, in a few seconds per page.
4. Self-service first: every page leads to the prices and sign-up, or to a demo.

## Accessibility & Inclusion
WCAG 2.1 AA contrast; keyboard navigation (mega menu included); reduced-motion respected; works on phone.
