# Visão Sistêmica

Appointment management for a psychology clinic, built with Next.js 16, TypeScript, Tailwind CSS v4, and Supabase.

## Local setup

1. Install Node.js 20.9 or newer (CI uses the version in `.nvmrc`) and run `npm install`.
2. Copy `.env.example` to `.env.local` and fill in the Supabase project URL, publishable/legacy anon key, and server-only service role key.
3. In the Supabase SQL Editor, run the files in `supabase/migrations` in numeric/filename order, including the independent-client and agenda-workflow migrations. Do not expose the service role key in browser code or commit `.env.local`.
4. Start the app with `npm run dev`, then open `http://localhost:3000`.

The app expects Supabase Auth email/password sign-in. Create the first administrator in Supabase Auth, then promote that account from a trusted SQL Editor session:

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'admin@example.com');
```

Do not allow users to set their own role. The `profiles` RLS policy intentionally protects role changes.

## Project skills

- `.agents/skills/visao-apple-interface/SKILL.md` captures the project-specific visual and interaction principles, adapted from [Apple Design](https://github.com/emilkowalski/skills/blob/main/skills/apple-design/SKILL.md).
- `.agents/skills/visao-development/SKILL.md` records architecture, security, database, and workflow conventions for future development.

## Structure

- `src/app` contains App Router pages and layouts.
- `src/components` contains shared UI, navigation, and calendar components.
- `src/features` contains feature-specific forms, actions, and reporting charts.
- `src/lib` contains Supabase clients, authorization, validation, and utilities.
- `src/types` contains shared database/domain types.
- `supabase/migrations` contains the database schema, RLS, availability, and booking safeguards.

## Main workflows

- Admin: dashboard, calendar, appointment decisions, client records and optional access accounts, appointment types/prices, office hours, blocked periods, and reports.
- Clients: name-only records in `clients`, with optional CPF, phone, email, birth date, address, emergency contact, notes, and remote/on-site prices. Create them in `/clients` or directly while scheduling with autocomplete. No login account is required.
- Existing client access accounts remain optional; their `clients.profile_id` link preserves access to their own appointments and requests.
- Appointment creation uses the `create_appointment_with_client` database function so a new client and their appointment are saved in one transaction.
- Calendar: day/week/month views, type/status/client filters, event details, and blocked-time display.
- Appointments: the title is optional; without one the calendar shows "client - service". Click an appointment to edit or cancel it. Overlaps are refused with a message naming the conflicting client, service and time.
- Services: created, edited and removed in Settings. The default service prefills duration, format and price of new appointments. Removing a service keeps its appointments.
- Continuous calendar: choose "Contínua" or open `/calendar?view=continuous`. Initially loads two Monday-aligned weeks, then fetches two more per scroll/bottom-button interaction. Empty weeks do not end pagination. Supabase queries are bounded to each interval and use the authenticated session/RLS; no schema migration is needed. Loaded pages stay available on network errors, with explicit retry. Drag/resize or other appointment changes refresh the cached weeks. "Hoje" returns to the initial two-week window. Off-screen week sections use CSS content visibility to reduce rendering work.
- Shared: PT-BR default, EN-US toggle, persistent light/dark preference, responsive navigation, and accessible dialog/form states.


## Testing

```sh
npm run lint
npm run typecheck
npm test                # Vitest: unit tests in tests/unit, component tests in tests/components
npm run test:coverage   # same, with an HTML report in coverage/
npm run build
```

Pure logic (validation, status, formatting, calendar ranges, dashboard/report/billing aggregation) runs in Node. Component tests use Testing Library with jsdom, enabled per file with a `@vitest-environment jsdom` comment. Tests run in the `America/Sao_Paulo` time zone, matching the clinic.

`supabase/tests/independent_clients.sql` verifies atomic scheduling, name reuse, conflict rollback and RLS in a database-owner transaction. All test records and role changes are rolled back.

## Deployment

GitHub Actions runs lint, type-check, tests and a production build on every push and pull request, then deploys to Vercel (previews for pull requests, production for `main`). Deploys stay off until the Vercel token and project IDs are configured. Database migrations have a separate manual workflow. See [docs/deployment.md](docs/deployment.md) for the one-time setup.

## Interface

- Design tokens live in `src/app/globals.css` (palette drawn from the logo: ink, petrol teal and sea-glass green). Tailwind utilities such as `bg-surface`, `text-muted`, `border-line` and `bg-primary` map to them, so light and dark themes switch by changing variables only.
- Lexend is used for headings and figures, Source Sans 3 for interface text, both loaded with `next/font`.
- Shared building blocks are in `src/components/ui`: `PageHeader`, `Card`, `StatStrip`, `StatusBadge`, `Field`, `Notice`, `EmptyState`, `Segmented`, `Dialog` and `Toast`. Prefer them over one-off markup so pages stay consistent.
- The theme follows the operating system until the person picks one; the choice is stored in a cookie and `localStorage` and applied before first paint.

## Patient intake form integration

The patient form (repository `psychologist-form`, deployed as `sulamita-form`) sends each submitted "Termo de Compromisso" to `POST /api/intake` before it e-mails the PDF to the clinic.

- The endpoint creates the client in `/clients`, or updates the existing one. It matches on CPF, or, without a valid CPF, only on the exact same name and birth date. Resubmitting the form never creates a duplicate.
- Name, CPF, birth date, phone, e-mail, address and emergency contact go to their columns. RG, profession, financial responsible and medications go to a delimited block in the client notes (`[Ficha do formulário]`). A new submission replaces that block, and the clinic's own notes are kept.
- Clients created this way show a "Ficha recebida" tag in the directory.
- Requests must carry `Authorization: Bearer <INTAKE_WEBHOOK_SECRET>`. Without the variable the endpoint answers 503, and a wrong secret gets 401. The form never needs the Supabase service key.
- The form's e-mail says whether the client was created, updated or needs to be added by hand. If this system is unavailable, the patient still sees success and the e-mail is still sent.

Configuration: set `INTAKE_WEBHOOK_SECRET` here, and in the form's Vercel project set `APPOINTMENTS_INTAKE_URL` (`https://<this app>/api/intake`) and `APPOINTMENTS_INTAKE_SECRET` to the same secret.

## Spreadsheet workflows

- `/imports` contains the original agenda text, reviewed sessions, conflicts, and preserved notes. All non-empty source cells (including formulas and comments) are archived in an admin-only audit download. The original workbook is never modified.
- `scripts/prepare-agenda.py WORKBOOK --output PRIVATE_JSON` prepares the import with openpyxl. Use a private directory, not the Git repository, for generated patient-data payloads. `agenda_imports.source_hash` and entry cell uniqueness make replay idempotent. Call `import_agenda_entries` in an administrator transaction; do not disable booking safeguards to import conflicting records.
- Import uses each cell's explicit time and column date in `America/Sao_Paulo`, a disclosed 60-minute default duration, and pending status until reviewed. Missing prices and formats are flagged as unconfirmed, never treated as free or paid sessions. Abbreviated names are not fuzzy-merged with other patients.
- `/birthdays` manages annual day/month reminders. Dashboard reminders cover Monday through Sunday in the clinic timezone and include client birth dates. Source reminder years are not inferred as birth years; contacts need not be clients.
- `/availability` also manages explicit on-site dates, hours and locations. These are organizational preferences, not automatic blocked time. Client records can retain preferred on-site weekdays, invoice requirements, and a billing day.
- `/billing` closes a client's approved/completed sessions for a selected month. Prices must be confirmed. The snapshot is preserved if the original appointment later changes. Payments, bank, notes and previously issued invoice numbers are editable; this app does not issue legal tax invoices or send messages automatically.
- Receipts: "Gerar recibo" in Reports opens a printable page (print or save as PDF) with the client, the recorded payment and the sessions in the chosen range. Payments come only from monthly closings; without one the document is a statement, not a receipt. Issuer details live in `src/lib/clinic-issuer.ts`.
- Reports distinguish expected appointment value from receipts and outstanding balances in monthly closings. Session date filters use exact São Paulo boundaries; closing amounts cover the included months without inventing per-day payment allocations.
- `supabase/tests/clinic_workflows.sql` checks billing totals, replay, partial payments, snapshot immutability, unknown-price blocking and admin-only RLS. Everything is rolled back.

## Libraries

The current calendar is implemented in project components with date-fns. If a later calendar expansion needs richer drag/resize and resource views, evaluate FullCalendar (`@fullcalendar/react`, `@fullcalendar/daygrid`, `@fullcalendar/timegrid`, `@fullcalendar/interaction`). Recharts is used for report visualizations.
