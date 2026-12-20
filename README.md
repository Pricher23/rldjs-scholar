# RLDJS Scholar

A search site for the **Romanian Language Database of Japanese Studies**: a bibliography of Japanese literature and Japanese studies published in Romanian.

- What the site does and how it is built: [SPEC.md](SPEC.md)
- How it should look, and what to avoid: [DESIGN.md](DESIGN.md)

## Status

Design specimen stage. The app currently shows one page with every part of the design (homepage, search results, work page, person page, citation dialog, colors and type) filled with real records, for review on phone and desktop. The spreadsheet cleaning script, the database (tables, access rules, search) and the import are done. The real pages and the admin area come next.

## Running it locally

Needs Node.js 22 or later.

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
| `src/components/` | Shared interface pieces. |
| `src/specimen/` | The design specimen and its sample records. |
| `supabase/migrations/` | The database: tables, access rules, search, file storage. |
| `supabase/tests/` | Checks for the access rules and search (`npm run test:db`). |
| `data/clean.py` | Turns the spreadsheet into clean CSV files and review items (see below). |
| `data/diacritics.json` | Restored Romanian spelling for text the spreadsheet writes without diacritics. |
| `data/RLDJS.xls`, `data/out/` | The spreadsheet and the cleaned files. **Not in git**: they hold the compiler's private notes, and this repository is public. Ask the project's owner for a copy. |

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

### Loading the spreadsheet

```sh
npm run data:import            # after data/clean.py; loads data/out/ into the database
```

This is meant to happen once. After that, the site is the only copy that matters: the teacher edits there, and the import refuses to run once any review item has been resolved, so it cannot undo their work.

## Cleaning the spreadsheet

Needs Python 3.11 or later.

```sh
pip install -r data/requirements.txt
python data/clean.py          # reads data/RLDJS.xls, writes data/out/
```

It can be run any number of times; the same spreadsheet always gives the same output. Certain fixes are applied directly. Anything that needs a person to decide (restored diacritics, merging two spellings of a name, a link or a contents list that would become public) becomes a row in `data/out/review_items.csv`, which the teacher works through in the admin area. The rules are in [SPEC.md](SPEC.md), section 5.
