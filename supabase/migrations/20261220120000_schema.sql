-- The bibliography: works, people, subjects, the Japanese originals, files and the review queue.
-- Access rules are in the next migration.

create schema if not exists extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ── Types ────────────────────────────────────────────────────────────────────

create type public.work_type as enum (
  'book', 'edited_book', 'book_chapter', 'journal_article', 'journal',
  'dictionary', 'textbook', 'dissertation', 'cd_rom'
);
create type public.person_role as enum (
  'author', 'translator', 'editor', 'container_editor', 'series_editor', 'subject'
);
create type public.name_order as enum ('family_first', 'given_first');
create type public.file_visibility as enum ('public', 'admin');
create type public.name_lang as enum ('en', 'ja', 'ro');
create type public.review_kind as enum (
  'diacritics', 'unknown_value', 'name_merge', 'translated_from', 'name_order', 'other_name', 'other'
);
create type public.review_status as enum ('open', 'accepted', 'edited', 'rejected');
create type public.app_role as enum ('admin');

-- ── Works ────────────────────────────────────────────────────────────────────

-- Public ids (RLDJS-0001) come from a sequence, so a deleted work's id is never given out again.
create sequence public.work_public_id_seq;

create table public.works (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique
    default ('RLDJS-' || lpad(nextval('public.work_public_id_seq')::text, 4, '0'))
    check (public_id ~ '^RLDJS-[0-9]{4,}$'),
  type public.work_type not null,
  title text not null check (btrim(title) <> ''),
  year int check (year between 600 and 2200),
  year_note text,
  edition text,
  volumes int check (volumes > 0),
  place text,
  publisher text,
  series text,
  series_number text,
  pages text,
  container_title text,
  issue text,
  page_range text,
  isbn text,
  issn text,
  translated_from text,
  url text check (url ~* '^https?://'),
  notes text,
  contents text,
  needs_review boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The compiler's working remarks. Admin only.
create table public.works_internal (
  work_id uuid primary key references public.works on delete cascade,
  comments text not null default ''
);

create table public.work_files (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 52428800),
  visibility public.file_visibility not null default 'admin',
  rights_note text,
  created_at timestamptz not null default now()
);
create index on public.work_files (work_id);

-- ── People, institutions, subjects ───────────────────────────────────────────

create table public.people (
  id uuid primary key default gen_random_uuid(),
  family_name text not null check (btrim(family_name) <> ''),
  given_name text not null default '',
  name_order public.name_order not null default 'given_first',
  birth_year int,
  death_year int,
  dates_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.work_people (
  work_id uuid not null references public.works on delete cascade,
  person_id uuid not null references public.people on delete cascade,
  role public.person_role not null,
  position int not null default 0,
  primary key (work_id, person_id, role)
);
create index on public.work_people (person_id);

create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table public.work_institutions (
  work_id uuid not null references public.works on delete cascade,
  institution_id uuid not null references public.institutions on delete cascade,
  role text not null default 'editor',
  primary key (work_id, institution_id, role)
);
create index on public.work_institutions (institution_id);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table public.work_subjects (
  work_id uuid not null references public.works on delete cascade,
  subject_id uuid not null references public.subjects on delete cascade,
  primary key (work_id, subject_id)
);
create index on public.work_subjects (subject_id);

-- ── Japanese originals and names in other languages ──────────────────────────

create table public.original_works (
  id uuid primary key default gen_random_uuid(),
  title text not null check (btrim(title) <> '')
);

create table public.work_originals (
  work_id uuid not null references public.works on delete cascade,
  original_work_id uuid not null references public.original_works on delete cascade,
  position int not null default 0,
  primary key (work_id, original_work_id)
);
create index on public.work_originals (original_work_id);

-- Other titles and names (English, Japanese script, Romanian), each attached to exactly one thing.
create table public.other_names (
  id uuid primary key default gen_random_uuid(),
  work_id uuid references public.works on delete cascade,
  original_work_id uuid references public.original_works on delete cascade,
  person_id uuid references public.people on delete cascade,
  subject_id uuid references public.subjects on delete cascade,
  name text not null check (btrim(name) <> ''),
  lang public.name_lang not null,
  check (num_nonnulls(work_id, original_work_id, person_id, subject_id) = 1)
);
create index on public.other_names (work_id);
create index on public.other_names (original_work_id);
create index on public.other_names (person_id);
create index on public.other_names (subject_id);

-- ── Review queue, roles, settings ────────────────────────────────────────────

create table public.review_items (
  id uuid primary key default gen_random_uuid(),
  work_id uuid references public.works on delete cascade,
  person_id uuid references public.people on delete cascade,
  kind public.review_kind not null,
  field text not null,
  current_value text not null default '',
  suggested_value text not null default '',
  explanation text not null default '',
  status public.review_status not null default 'open',
  resolved_at timestamptz,
  resolved_by uuid references auth.users on delete set null
);
create index on public.review_items (status, kind);
create index on public.review_items (work_id);
create index on public.review_items (person_id);

create table public.user_roles (
  user_id uuid not null references auth.users on delete cascade,
  role public.app_role not null,
  primary key (user_id, role)
);

-- Texts the teacher edits in the admin area, in both interface languages.
create table public.site_settings (
  key text primary key,
  value_en text not null default '',
  value_ro text not null default ''
);

insert into public.site_settings (key) values ('how_to_get_a_copy'), ('contact_email'), ('about');

-- ── Keep updated_at current ──────────────────────────────────────────────────

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger works_touch before update on public.works
  for each row execute function public.touch_updated_at();
create trigger people_touch before update on public.people
  for each row execute function public.touch_updated_at();
