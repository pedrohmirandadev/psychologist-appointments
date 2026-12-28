# Deployment

The app deploys to [Vercel](https://vercel.com) through GitHub Actions. The database runs on Supabase.

| Workflow | File | When it runs | What it does |
| --- | --- | --- | --- |
| CI/CD | `.github/workflows/deploy.yml` | Every push to `main`, every pull request, or manually | Runs the checks, then deploys `main` to production. Pull requests are only checked |
| Checks | `.github/workflows/ci.yml` | Called by CI/CD, or manually | Lint, type-check, unit tests with coverage, production build |
| Supabase migrations | `.github/workflows/supabase-migrations.yml` | Manually only | Lists or applies `supabase/migrations` on the linked project (dry run by default) |

Until the variables and token below exist, CI/CD still runs the checks on every push. The deploy job is skipped, or passes with a notice, instead of failing.

`vercel.json` turns off Vercel's own Git deployments, so a commit is deployed only after the checks pass. To let Vercel also build on every push, remove the `git` entry.

## 1. Create the Vercel project

1. Push this repository to GitHub.
2. In Vercel, choose **Add New → Project** and import the repository. The framework is detected as Next.js.
3. Vercel's own Git builds are already off through `vercel.json`, so GitHub Actions is the only path to production.
4. In **Settings → Environment Variables**, add these for **Production** and **Preview**:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable (anon) key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret (service role) key. Server-only: never prefix it with `NEXT_PUBLIC_` |
   | `NEXT_PUBLIC_APP_URL` | The production URL, for example `https://agenda.example.com` |
   | `INTAKE_WEBHOOK_SECRET` | Shared secret for the patient form integration (`openssl rand -hex 32`). The form project needs the same value as `APPOINTMENTS_INTAKE_SECRET` |

   Use a separate Supabase project for previews if you don't want preview deployments to read production data.

5. Find the IDs the workflow needs. Run `npx vercel login` and then `npx vercel link` locally, then open `.vercel/project.json` (the folder is git-ignored). It holds `orgId` and `projectId`.
6. Create a token in Vercel → **Account Settings → Tokens**, scoped to the team that owns the project.

## 2. Configure GitHub

In the repository: **Settings → Secrets and variables → Actions**.

| Type | Name | Value |
| --- | --- | --- |
| Secret | `VERCEL_TOKEN` | The token from step 6 |
| Variable | `VERCEL_ORG_ID` | `orgId` from `.vercel/project.json` |
| Variable | `VERCEL_PROJECT_ID` | `projectId` from `.vercel/project.json` |

Then, in **Settings → Environments**, open (or create) `production` and add **Required reviewers** if every production deploy and migration should wait for approval. The workflows create the `production` environment on their first run if it doesn't exist.

The next push to `main` deploys to production. Pull requests are checked but not deployed, because previews would read and write the production database. Set up a separate Supabase project for the Vercel **Preview** environment before adding preview deployments.

## 3. Database migrations (optional)

The migrations workflow is manual and runs as a dry run unless you untick **dry_run**.

| Type | Name | Value |
| --- | --- | --- |
| Secret | `SUPABASE_ACCESS_TOKEN` | Supabase → Account → Access Tokens |
| Secret | `SUPABASE_DB_PASSWORD` | The database password of the project |
| Variable | `SUPABASE_PROJECT_REF` | The project reference (the `xxxx` in `https://xxxx.supabase.co`) |

> **If you already ran the migrations in the SQL Editor**, the Supabase migration history is empty, so a real push would try to run every file again and fail on existing tables. Before your first non-dry run, mark the applied files as done from your machine:
>
> ```bash
> npx supabase link --project-ref <project-ref>
> npx supabase migration repair --status applied 0001 0002 0003 0004 20261010193144 20261013012707
> ```
>
> Run the workflow with **dry_run** ticked and confirm that it lists only the migrations you expect.

## Running the checks locally

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

`npm run test:coverage` writes an HTML report to `coverage/`.
