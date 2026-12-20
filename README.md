# RLDJS Scholar

A search site for the **Romanian Language Database of Japanese Studies**: a bibliography of Japanese literature and Japanese studies published in Romanian.

- What the site does and how it is built: [SPEC.md](SPEC.md)
- How it should look, and what to avoid: [DESIGN.md](DESIGN.md)

## Status

The public site and the admin area both work against the real database. Publishing the site on the web comes next.

- **Public:** search with filters, work and person pages, citations, the About page.
- **Admin** (`/admin`, after signing in): add, edit and delete works and people, merge a person written two ways, rename subjects and give them other names, upload files and choose who sees them, answer the open questions, edit the site's texts (About, "How to get a copy", contact address), change your password.

The first design was reviewed as a one-page mock-up (commit `71962a2`, folder `src/specimen/`); the real pages follow it.

## Running it locally

Needs Node.js 22 or later, and a `.env.local` file with the Supabase address and keys (copy `.env.example`; see [The database](#the-database)).

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check and build into dist/
```

## Where things are

| Path | What it holds |
|---|---|
| `src/index.css` | Design tokens: every color, font and size. Tailwind's default colors are switched off. |
| `src/config.ts` | The site's name. Renaming the site is a change here. |
| `src/lib/i18n.tsx` | All interface text, in English and Romanian. |
| `src/lib/citationStyles.ts` | The citation styles on offer. Adding one is described at the top of the file. |
| `src/lib/csl/` | Citation style files from the [CSL project](https://citationstyles.org/) (CC BY-SA 3.0). |
| `src/main.tsx` | The page addresses (`/search`, `/work/RLDJS-0042`, `/person/…`, `/about`). |
| `src/pages/` | One file per page. |
| `src/components/` | Shared interface pieces: entries, filters, the citation dialog. |
| `src/lib/api.ts` | Every read the public pages make from the database. |
| `src/lib/errors.ts` | Turns any error into one of a few known problems; their wording (English and Romanian) is in `i18n.tsx` under `problems`. Technical details go to the browser console only. |
| `src/components/CrashPage.tsx` | The screens shown when a page fails, or when the site was updated while a page was open. |
| `src/admin/` | The admin area. `adminApi.ts` holds every change it makes; `strings.ts` its interface text. |
| `src/lib/database.types.ts` | Generated from the database by `npm run db:types`; run it after changing a migration. |
| `supabase/migrations/` | The database: tables, access rules, search, file storage. |
| `supabase/tests/` | Checks for the access rules, search and admin changes (`npm run test:db`). |
| `data/clean.py` | Turns the spreadsheet into clean CSV files, a list of what it changed, and open questions (see below). |
| `data/diacritics.json` | Restored Romanian spelling for text the spreadsheet writes without diacritics. |
| `data/backup.mjs`, `data/restore.mjs` | Save everything on the site to this computer, and put it back (see [Backups](#backups)). |
| `data/RLDJS.xls`, `data/out/`, `data/backups/` | The spreadsheet, the cleaned files and the backups. **Not in git**: they hold the compiler's private notes, and this repository is public. Ask the project's owner for a copy. |

## The database

The database lives in Supabase. Its tables, access rules, search and file storage are defined in `supabase/migrations/`, and nothing is set up by hand except the steps below.

```sh
npm run test:db                                   # check access rules and search in a throwaway local Postgres
npx supabase login                                # once per computer
npx supabase link --project-ref <project-ref>     # once per computer; asks for the database password
npx supabase db push                              # apply new migrations to the real project
```

Copy `.env.example` to `.env.local` and fill in the keys from the Supabase dashboard (Project Settings → API Keys).

In the Supabase dashboard, once:

1. **Authentication → Sign In / Providers**: turn off **Allow new users to sign up**. Nobody but admins needs an account.
2. **Authentication → Users → Add user**: create the teacher's account (email and password).
3. **SQL Editor**: make that account an admin. Being signed in is not enough on its own.

   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'teacher@example.com';
   ```

   To remove an admin, delete their row from `user_roles`.
4. The teacher signs in at `/admin/login` and can change the password under **Site texts**. A forgotten password is reset from **Authentication → Users** in the dashboard.

### Backups

Once the teacher edits on the site, the database is the only copy of that work. Supabase's free plan keeps no backups you can download, so make your own, **at least once a month and before any big change**:

```sh
npm run backup                                              # everything, into data/backups/<date and time>/
npm run restore -- data/backups/2027-03-01_18-30-05            # into an empty (for example, a new) project
npm run restore -- data/backups/2027-03-01_18-30-05 --replace  # swap what the site holds now for the backup
```

- A backup holds every table and every uploaded file. It is **not in git** (it includes the private notes), so copy the folder somewhere other than this computer as well.
- `--replace` first saves the current state as a new backup, so a restore can itself be undone.
- Sign-in accounts and passwords are not included. In a new project, create the admin accounts first (steps above), then restore.

### Keeping the database awake

The free plan pauses a project after 7 days without use; the site then says the database is not answering. A GitHub Action (`.github/workflows/keep-database-awake.yml`) asks the database for one record every Monday and Thursday, which is enough to keep it awake.

It needs two repository secrets, set once on GitHub under **Settings → Secrets and variables → Actions → New repository secret**:

| Name | Value |
|---|---|
| `SUPABASE_URL` | The project address, `https://<project-ref>.supabase.co` (the same as `VITE_SUPABASE_URL`) |
| `SUPABASE_PUBLISHABLE_KEY` | The publishable key (the same as `VITE_SUPABASE_PUBLISHABLE_KEY`). **Never the secret key.** |

To test it: **Actions → Keep the database awake → Run workflow**. If a run ever fails, GitHub emails the repository's owner: the project may be paused, and the Supabase dashboard has a button to restore it.

### Loading the spreadsheet

```sh
npm run data:import            # after data/clean.py; loads data/out/ into the database
```

This is meant to happen once. After that, the site is the only copy that matters: the teacher edits there, and the import refuses to run once any open question has been answered or any file uploaded, so it cannot undo their work.

## Cleaning the spreadsheet

Needs Python 3.11 or later.

```sh
pip install -r data/requirements.txt
py -3.11 data/clean.py        # (Windows; elsewhere python3) reads data/RLDJS.xls, writes data/out/
```

It can be run any number of times; the same spreadsheet always gives the same output. Every correction (restored diacritics, name order, two spellings of one person merged, contents and English titles taken from the comments) is applied and listed in **`data/out/CHANGES.md`**, so anyone can read what changed. What the spreadsheet does not say (a year or publisher marked `???`, an ISBN with a typo) becomes an open question in `data/out/review_items.csv`, which the teacher answers in the admin area. The rules are in [SPEC.md](SPEC.md), section 5.

To load the result again over an earlier import, before the teacher has started working on the site: `node data/import.mjs --replace`.
