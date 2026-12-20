# RLDJS Scholar — Spec (draft v0.3)

> "RLDJS Scholar" is a placeholder name. It is set in one config constant, so renaming the site is a one-line change.

A public search site, in the spirit of Google Scholar, for the **Romanian Language Database of Japanese Studies** (RLDJS): a bibliography of Japanese literature and Japanese studies published in Romanian. Where the rights allow it, the site also offers the files themselves (PDFs, scans).

## 1. Who it is for

- **Students and researchers**: find works, read or download available files, copy a citation.
- **The teacher (admin)**: edits the bibliography and answers the open questions (missing years, unknown publishers…) directly on the site. After the first import, the Excel file is retired and the teacher never needs a spreadsheet again.
- **Future maintainers**: the project will be handed on, so the repo must be understandable without its original author (see section 6).

## 2. Features

### Phase 1

1. **Search**: one search box over title, original works, people, journal, series, publisher and subjects, **including every other name the teacher has added** (section 2.1).
   - Insensitive to case, diacritics and macrons: `kobo` finds *Kōbō*, `strain` finds *străin*.
   - Tolerates small typos.
2. **Filters**: publication type, year range, subject, translated-from language, and "has file".
3. **Sorting**: relevance (default), newest, oldest, title A–Z.
4. **Results list**: title, people with their roles, journal or publisher, year, type, a **Cite** button, and a **PDF** badge when a file is available. When a work was found by one of its other names, the result says so: "Found by its English title “The Master of Go”".
5. **Work page**: public fields (including notes such as "Translation and notes by Angela Hondru"), the Japanese original with its other titles, **other Romanian editions of the same original**, attached files (read in the browser or download), a citation box, a **"How to get a copy"** box (see section 9), and links to the people and subjects involved.
6. **Person and subject pages**: all works for that person (grouped by role) or that subject.
7. **Get citation**: a modal with tabs, a copy button and file downloads.
   - Styles: APA 7, MLA 9, Chicago 18 (notes-bibliography), Harvard (Cite Them Right).
   - Exports: BibTeX and RIS.
   - Citations are in English for now. Adding a style means adding one CSL file and one line to the style list (see section 6).
8. **Shareable URLs**: search, filters and page number live in the URL.
9. **Interface language**: English by default, Romanian one click away. The choice is remembered. Only the interface words change language (see section 2.1).
10. **Admin area**: email and password login, with sign-ups disabled.
    - Add, edit and delete works and people; merge duplicate people.
    - Add other names to original works, people and subjects (section 2.1).
    - Upload and remove files, and set who can see each one.
    - A list of **open questions** (see section 5.2).
    - **Site settings**: edit the "How to get a copy" text, the contact address and the About page without touching code.

### 2.1 Names in other languages

**Names are shown as they are written.** Titles, people's names and subjects never change with the interface language. Only the interface words ("Search", "Translated by", "Book") switch between English and Romanian.

**Other names make things findable.** The teacher can add other names in English, Japanese script or Romanian, and search covers all of them:

- **Original works**: each Japanese original (*Meijin*) is a record of its own, and every Romanian edition links to it. Adding *The Master of Go* or 名人 once makes every Romanian edition findable by it. The work page lists the other Romanian editions of the same original.
- **People**: other forms of a name, such as 川端康成 for Kawabata Yasunari.
- **Subjects**: names in other languages, so `critică literară` finds *Literary criticism*.

Anything without other names still works; they can be added at any time.

### Later

- Export a whole result list as BibTeX or RIS.
- Search inside the text of uploaded PDFs.
- Romanian citation conventions ("trad.").

### Not planned

- Student accounts.
- Citation counts.

## 3. Files

- Files are stored in **Supabase Storage** in a **private** bucket. Each file is linked to a work through the `work_files` table.
- Every file has a visibility setting:
  - `public`: anyone can read or download it. The site hands out a short-lived signed link, so files can't be found by guessing URLs.
  - `admin`: stored for the teacher's own use; visitors only see the bibliographic entry.
- **Copyright**: most entries are recent in-copyright translations (Polirom, Humanitas and so on). Those default to `admin`. Only open-access items, public-domain items or items with the author's permission (for example the teacher's own articles) should be `public`.
- Each file records a short `rights_note`, for example "author's permission" or "public domain".
- Limits on the Supabase free plan: 1 GB of storage and 50 MB per file. That is plenty for article PDFs; book scans may need the paid plan or compression.

## 4. Data model (Postgres / Supabase)

- **`works`**
  - Identity: `id` (UUID, internal), `public_id` (`RLDJS-0001`, permanent, used in URLs and citations, never reused after a delete).
  - Core fields: `type`, `title`, `year`, `year_note`, `edition`, `volumes`.
  - Publication fields: `place`, `publisher`, `series`, `series_number`, `pages`.
  - Chapter and article fields: `container_title`, `issue`, `page_range`.
  - Identifiers and extras: `isbn`, `issn`, `translated_from`, `url`, `notes` (public), `contents` (public and searchable: the stories or poems a volume holds), `needs_review`.
  - `type` is one of: `book`, `edited_book`, `book_chapter`, `journal_article`, `journal`, `dictionary`, `textbook`, `dissertation`, `cd_rom`. A translated article is a `journal_article` with a translator.
- **`works_internal`**: `work_id`, `comments`. Admin only. Holds the compiler's working remarks ("Unclear as to whether the translation is from English…").
- **`work_files`**: `id`, `work_id`, `storage_path`, `file_name`, `mime_type`, `size_bytes`, `visibility`, `rights_note`, `created_at`.
- **`original_works`**: `id`, `title` (romanized, as the bibliography writes it: *Meijin*).
- **`work_originals`**: `work_id`, `original_work_id`, `position`. A volume can hold several originals ("Yukiguni. Koto").
- **`other_names`**: `id`, one of `work_id`, `original_work_id`, `person_id` or `subject_id`, `name`, `lang` (`en` | `ja` | `ro`). The other titles and names from section 2.1. Searched, and shown next to what they name. A `work_id` name is for works with no Japanese original, such as a Romanian study whose English title the compiler noted.
- **`people`**: `id`, `family_name`, `given_name`, `name_order` (`family_first` for Japanese names, `given_first` otherwise), `birth_year`, `death_year`, `dates_note` (for uncertain dates like `966?`).
- **`work_people`**: `work_id`, `person_id`, `role` (`author` | `translator` | `editor` | `container_editor` | `series_editor` | `subject`), `position`. `subject` means the work is about that person (Catanoy's *Kōbō Abe*), so person pages can list "Works about".
- **`institutions`** and **`work_institutions`** (`work_id`, `institution_id`, `role`): institutional editors.
- **`subjects`** and **`work_subjects`**.
- **`review_items`**: `id`, `work_id` or `person_id`, `kind` (`diacritics` | `unknown_value` | `name_merge` | `translated_from` | `name_order` | `other`), `field`, `current_value`, `suggested_value`, `explanation`, `status` (`open` | `accepted` | `edited` | `rejected`), `resolved_at`. Admin only.
- **`user_roles`**: `user_id`, `role`. Phase 1 has one role, `admin`. More roles can be added later (section 9).
- **`site_settings`**: `key`, `value_ro`, `value_en`. Texts the teacher edits in the admin area (the "How to get a copy" text, contact address, About page).

**Access rules (RLS)**:
- Visitors can read `works`, `original_works`, `other_names`, `people`, `institutions`, `subjects`, the link tables, `site_settings`, and only the `public` rows of `work_files`.
- Admins can write everything and read `works_internal`, `review_items` and every file.
- Only users with the `admin` role in `user_roles` are admins. Being logged in is not enough.
- Every policy checks roles through one function, `has_role(role)`, and every file check goes through one function, `can_read_file(file_id)`. Changing who may see what means changing these two functions, not every policy.

## 5. Importing the Excel

### 5.1 Cleaning script

A re-runnable script (`data/clean.py`, Python 3.11) reads `data/RLDJS.xls` and produces **clean CSVs**, one per table, including `review_items.csv` (open questions), and **`CHANGES.md`**, a readable list of every correction it made. A second step loads the CSVs into Supabase.

Every correction is applied directly and listed in `CHANGES.md` (decided 2026-12-20: the student maintainer judges the corrections, rather than the teacher accepting each one). Only information the spreadsheet does not have becomes a review item. The script is run as often as needed until the first import; after that the database is the only source of truth and the script is kept only as a record.

Rules:

1. **Unknown values**: `???` and `XXX` become empty, the work is flagged `needs_review`, and a review item (an open question) is created.
2. **Years**: plain numbers go to `year`. Values like `[19--]`, `[s.a]`, `1999/2000` and `2000-` go to `year_note`. A work with no year at all (`???`, `[19--]`, `[s.a]`) gets an open question. The year stays empty, never a placeholder like 1001, and is shown as "n.d." (no date), so a made-up year can never reach a citation, the year filter or the sort order.
3. **Names**: `Murakami, Haruki (1949-` becomes family *Murakami*, given *Haruki*, birth year 1949. Uncertain dates (`966?-1025?`) go to `dates_note`. Cells holding several people are split on `/`. Names written given-name first (for example "Roger Lecureux" in the chapter editor column) are flipped and listed.
4. **Name order**: guessed per person (Japanese names family-first). Japanese-born writers who publish in English (Kazuo Ishiguro, Haruo Shirane, Etsu Inagaki Sugimoto) are given name first.
5. **Name variants** are merged into one person ("Abe, Kōbō" and "Abe Kōbō"; `MERGES` in the script for "Georgescu, C." and "Georgescu, Constant"). Matches that only the teacher can settle (Ion and Ioan Timuș) become open questions.
6. **Keywords 1–4**:
   - A person already on the record is dropped, but adds any dates the role columns lack ("Sion, Andreea (1975-").
   - A spelling variant of someone on the record is treated as that person. Where the right spelling is known it is used ("Funtelata" → "Frunțelată"); otherwise it is an open question ("Aida" or "Aiba").
   - Any other person is linked with the role `subject`: the work is about them.
   - The rest become subjects, a few renamed to sentence case ("Literary Criticism" → "Literary criticism", "No" → "Nō").
7. **Comments**:
   - "Translation from …" moves to `translated_from`, including the compiler's guesses ("English?"). "??" leaves it empty.
   - URLs ("Full text online at: …") are left out: the only one is a full copy on a file-sharing site, and a public link must point to a legal copy.
   - Contents lists ("Contains: …") go to the public `contents` field, with diacritics restored.
   - A comment that is only an English title (`"Traditional Japanese Civilization"`) becomes an English other name of the work.
   - The whole comment always stays in `works_internal.comments` as well.
8. **Notes** stay as public `notes`.
9. **Original titles** become `original_works`, one per author and title, so every edition of *Yukiguni* links to the same one. For Japanese authors, a cell naming several originals ("Tanin no kao. Moetsukita chizu") is split, and a trailing "?" (the compiler's doubt) is removed. Titles by Western authors are left whole, since "Le réveil du samouraï. Culture et stratégie…" is one title with a subtitle. `???` means no original is linked.
10. **Diacritics**: almost no Romanian text in the file has diacritics (1 title in 301). Restored forms are listed by hand in `data/diacritics.json` ("Chip strain" → "Chip străin"), for titles, publishers, series, journals, contents, institutions and people's names, and applied. Obvious typos found on the way are fixed too ("Adeverul" → "Adevărul"). Books printed before 1993 may spell â as î ("cuvîntul"); today's spelling is used unless the spreadsheet shows the old one. Romanian place names (Iași, Brașov, Târgu Mureș…) are corrected from a fixed list without review.
11. **Text cleanup**: whitespace is trimmed, publication types are normalized, subject names are put in sentence case ("Literary Criticism" → "Literary criticism"), issue numbers are standardized, and ISBNs/ISSNs are validated.
12. **The stray row 200** (it holds only the database's name) is removed.

### 5.2 Open questions

What the spreadsheet does not say (about 60 items: missing years, publishers, translators and page counts marked `???`, ISBNs that fail their check digit, three name questions) is listed in the admin area, not in a spreadsheet.

- Each item shows the work, the field, what the spreadsheet had and the question.
- Actions: **fill in** the value (written straight into the work), **fixed in the record** (when the answer needed a fuller edit, such as merging two people), or **leave empty** (nobody knows).
- Only simple fields (year, publisher, place, pages, page range, ISBN, ISSN, translated-from, edition, series) can be filled in from the list; the rest open the editor.
- When a work has no open items left, `needs_review` is cleared.

## 6. Tech

- **App**: React + Vite + TypeScript, styled with Tailwind, deployed on **Vercel**.
- **Database and files**: **Supabase** (Postgres and Storage), in a Supabase project of its own (not shared with other projects). Search uses Postgres full-text search with `unaccent` and `pg_trgm`, behind one `search_works` function.
- **Citations**: `citation-js` with standard CSL styles. All styles are listed in one file, `src/lib/citationStyles.ts`. Adding a style means downloading its `.csl` file from the official CSL style repository and adding one line to that list.
- **In the repo**: `supabase/migrations`, `data/`, `README.md`, `.env.example`, and generated database types.
- **README for the next maintainer**: how to run the site locally, set up Supabase from the migrations, deploy to Vercel, add an admin, add a citation style, and rename the site.
- **Code style**: small shared components and clear names. Comments only where logic is genuinely complicated.

## 7. Quality rules

### Design

- **Look and feel**: follows **[DESIGN.md](DESIGN.md)**: a reference-book feel, the ban list of AI-made patterns, and the design tokens. Colors and fonts are defined only as Tailwind theme tokens; no hard-coded colors in components.
- **Responsive**: works from 360 px phones up to desktop. Filters collapse into a drawer on mobile.
- **Accessibility (WCAG 2.2 AA)**:
  - Text contrast of at least 4.5:1.
  - Everything works with the keyboard, with visible focus.
  - Every input has a label; icon-only buttons have `aria-label`.
  - The `lang` attribute follows the interface language.
- **States**: every list and page has loading, empty and error states. No layout jumps while loading.

### Security

- **Database rules**:
  - RLS is on for every table.
  - Rules live in `supabase/migrations` and are tested (`npm run test:db`, which runs every migration in PGlite, an in-memory Postgres): an anonymous user cannot read `works_internal`, `review_items` or admin-only files, and cannot write anything; a signed-in user who is not an admin cannot write either.
- **Auth**: sign-ups are disabled. Admins have the `admin` role in `user_roles`.
- **Keys**: the browser only ever gets the anon key; the service-role key never goes to the browser or into git. `.env*` files are in `.gitignore`.
- **Files**: the bucket is private and visitors get short-lived signed URLs. Uploads accept PDF and image types only, with a size limit.
- **Headers**: `vercel.json` sets security headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`).
- **Input**: user input never builds raw PostgREST filter strings; search goes through the `search_works` function.
- **Dependencies**: run `npm audit` before each release.

### Checks before each release

1. Review the code changes and do a security review.
2. Run a full security scan before the first public launch.
3. Do an accessibility pass on the main pages.

## 8. Open questions

1. Final name and domain.
2. Which works can be public files? The teacher decides this per file.
3. Create the new Supabase and Vercel projects (before the first import).
4. Will there be borrowing, reader accounts or subscriptions? Not decided by the teacher yet (section 9).
5. Works with a translator and no note on the source language (most of them) are left blank; entries already show "Translated by …". Revisit only if the teacher asks for the source language.

## 9. Room to grow: accounts, borrowing, subscriptions

Phase 1 is free and has no reader accounts. The teacher may later want borrowing or paid access, so Phase 1 is built to make those additions small, without building them now.

**Built in Phase 1 so later changes are cheap:**
- **"How to get a copy"**: every work page shows a short text the teacher writes in Site settings, for example "Ask at the department library" or "Write to …". Changing the policy means changing this text, not the code.
- **Roles** in `user_roles` rather than a fixed admins list. A `member` or `subscriber` role is one new value.
- **File visibility** is a list that can grow. Today it is `public` or `admin`; adding `members` means one new value and one line in `can_read_file`.
- Auth already runs on Supabase Auth, which also handles reader accounts. Turning them on means enabling sign-ups; no new login system is needed.

**What each later step would add:**
- **Reader accounts**: enable sign-ups, add a `profiles` table, add a login page for readers, and publish a privacy policy. Accounts mean storing personal data, so GDPR applies.
- **Borrowing physical books**: a `copies` table (which works the teacher owns and where), a `loans` table, and an admin screen to record loans. This stays separate from csea-library, which is the club's own catalogue and a different project.
- **Subscriptions**: a payment provider (for example Stripe), a `subscriptions` table kept up to date by the provider's webhooks, and a `subscriber` role.

**Copyright warning for the teacher**: selling or lending access to scans of in-copyright books (most of this bibliography) needs the publishers' permission. A subscription can safely cover the site's own work (the bibliography, search, citations, open-access files), not the scanned books themselves.
