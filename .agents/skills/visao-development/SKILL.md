---
name: visao-development
description: Implement, maintain, and safely extend the Visao Sistemica appointment platform. Use for Next.js, Supabase, authentication, database, calendar, availability, financial reporting, and project setup work.
---

# Visao Development

Follow this project guide when changing application code or database behavior.

## Stack and structure

- Use Next.js App Router, TypeScript, Tailwind CSS v4, Supabase Auth/Postgres, Zod, React Hook Form, date-fns, and Recharts where already installed.
- Keep route entry points in `src/app`, reusable shell and UI in `src/components`, business workflows in `src/features`, and shared services/types in `src/lib` and `src/types`.
- Prefer Server Components for data reads. Use Client Components only for browser interaction, forms, local state, and interactive charts.
- Validate all untrusted action input with Zod. Return clear, localized errors to the UI; do not swallow failures.

## Security and data

- Treat browser-exposed Supabase values as public. `SUPABASE_SERVICE_ROLE_KEY` is server-only and must never be imported into a client module or rendered into HTML.
- Resolve the authenticated user on the server before privileged work. Resolve their role from the protected `profiles` table; never trust user metadata, a form field, or an email substring as authorization.
- Keep access accounts (`profiles`) separate from the client directory (`clients`). Appointments, requests and payments reference `clients.id`; optional portal access is linked through `clients.profile_id`. Never require an email or password to register a client.
- Admin-only operations must verify the current role server-side even when the page is hidden from clients.
- Keep RLS enabled and narrow policies to the minimum operation and ownership scope. Clients may access only their own profile, appointment requests, appointments, and payment rows.
- Add schema changes as new ordered SQL migrations in `supabase/migrations`. Do not silently rewrite an applied migration. Include foreign keys, indexes, constraints, grants, RLS, and updated-at behavior as appropriate.
- Never log or print `.env.local`, passwords, access tokens, or service-role credentials.

## Appointment rules

- Store appointment instants as `timestamptz`; store duration in minutes. Validate end after start and prevent collisions with existing active appointments and blocked periods.
- Appointment types supply a default duration and price, while appointment records preserve the agreed duration, price, mode, location or meeting URL at booking time.
- Allow scheduling with an existing client from autocomplete or a new client name. Use `create_appointment_with_client` to create the client and appointment atomically. Preserve client contact details and use optional client remote/on-site prices as suggestions, allowing an agreed appointment price.
- A client request remains pending until an admin approves or rejects it. Only the owning client and authorized admins may view it.
- Availability has two independent layers: recurring office-hour rules and explicit blocked ranges. A proposed time must fit an active office-hour window and must not overlap an appointment or block.
- Use timezone-aware rendering and preserve the configured clinic timezone (`America/Sao_Paulo` by default).
- Financial reports must derive totals from persisted appointment/payment data and clearly distinguish expected, paid, and outstanding amounts. Never use sample metrics in an authenticated production view.

## Required workflows

- Authentication: login, session refresh, role-aware navigation, and protected dashboard routes.
- Admin: dashboard, appointments, calendar day/week/month, the independent `/clients` directory, optional access accounts in `/users`, appointment types and prices, availability rules and blocks, and reports.
- Client: own appointment list, available slot discovery, request submission, and request status.
- Shared preferences: PT-BR default with EN-US option, persistent light/dark theme, responsive layout, loading/error/empty states.

## Change process

1. Read the route, shared component, server action, validator, and schema involved before editing.
2. Preserve working user-facing behavior unless the request explicitly changes it.
3. Keep edits scoped and feature-oriented. Avoid duplicating Supabase access or business rules across pages.
4. For interactions, implement pending, success, validation, and failure states.
5. When asked to verify, run TypeScript and production build, then inspect the affected desktop/mobile page and core interaction.
6. Report the changed workflows, checks run, and any Supabase migration or dashboard step still needed.
