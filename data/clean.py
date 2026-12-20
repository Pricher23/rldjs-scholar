"""
Turns the RLDJS spreadsheet into clean CSV files, one per database table.

    py -3.11 data/clean.py            (reads data/RLDJS.xls, writes data/out/)

Safe to run again and again: ids are derived from the data, so the same spreadsheet always
gives the same output.

Every correction is applied (diacritics, name order, merging two spellings of one person,
English titles and contents taken from the comments…) and listed in data/out/CHANGES.md, so a
person can read what changed and undo anything in the admin area. Only what nobody can work out
from the spreadsheet (a year marked ???, an ISBN with a typo) becomes a review item: a question
for the teacher in the admin area.

Diacritics: data/diacritics.json maps text as the spreadsheet writes it to restored Romanian
("Chip strain" → "Chip străin"). Text not listed there was checked and is right as written.
After a run, data/out/diacritics_todo.json lists every unlisted text, to catch new ones.

The spreadsheet and data/out/ are not in git: they contain the compiler's private notes.
"""

from __future__ import annotations

import csv
import json
import re
import sys
import unicodedata
import uuid
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from difflib import SequenceMatcher
from pathlib import Path

import xlrd

HERE = Path(__file__).parent
SOURCE = HERE / "RLDJS.xls"
DIACRITICS = HERE / "diacritics.json"
OUT = HERE / "out"

DATABASE_NAME = "Romanian Language Database of Japanese Studies"
ID_NAMESPACE = uuid.UUID("6f1c2a0e-5b7d-4c1e-9a43-2d8e7f0b9c11")
UNKNOWN = {"???", "XXX", "??", "?"}

TYPES = {
    "book": "book",
    "edited book": "edited_book",
    "book chapter": "book_chapter",
    "journal article": "journal_article",
    "journal article (translation)": "journal_article",
    "journal": "journal",
    "dictionary": "dictionary",
    "college textbook": "textbook",
    "phd dissertation": "dissertation",
    "cd-rom": "cd_rom",
}

PERSON_COLUMNS = [
    ("Author", "author"),
    ("Translator", "translator"),
    ("Editor", "editor"),
    ("Book editor (if chapter)", "container_editor"),
    ("Series Editor", "series_editor"),
]
KEYWORD_COLUMNS = ["Keywords 1", "Keywords 2", "Keywords 3", "Keywords 4"]

# Japanese family names in this bibliography. Their owners are shown family name first.
JAPANESE_FAMILY_NAMES = {
    "abe", "aiba", "aida", "akasaka", "akutagawa", "arima", "arishima", "ariyoshi", "chikamatsu",
    "dazai", "deshimaru", "enchi", "endo", "fujisawa", "fujiwara", "hani", "hoshi", "ikenami",
    "inoue", "ishiguro", "iwasaki", "kamo", "kato", "kawabata", "matsui", "matsuo", "mishima",
    "miyazawa", "mori", "motoyama", "murakami", "murasaki", "nakagawa", "nakamura", "nanbara",
    "nanto", "natsuishi", "natsume", "nitobe", "onoto", "sei", "shimota", "shirane", "sugimoto",
    "suzuki", "taguchi", "tajiri", "takakura", "tanizaki", "tsuji", "ueda", "yamada",
    "yamanouchi", "yokomitsu", "yoshikawa", "yoshimoto", "yoshimura", "oe",
}
# People with a Japanese family name and a Western given name (by marriage, for example).
GIVEN_FIRST_EXCEPTIONS = {("suzuki", "elena"), ("diaconu", "kazuko")}
# Japanese-born writers who publish in English with the given name first.
NAME_ORDER_UNCERTAIN = {
    ("ishiguro", "kazuo"): "Kazuo Ishiguro is a British writer and is usually written given name first.",
    ("shirane", "haruo"): "Haruo Shirane publishes in English as Haruo Shirane, given name first.",
    ("sugimoto", "etsu inagaki"): "Etsu Inagaki Sugimoto published in English as Etsu Inagaki Sugimoto.",
}

# Two spellings of one person: the first is merged into the second.
MERGES = {
    "georgescu c": "georgescu constant",
    "simandan mihnea v": "simandan mihnea voicu",
}
# Misspelled names, corrected: as the spreadsheet writes them → (family name, given name).
NAME_CORRECTIONS = {
    "funtelata ioana ruxandra": ("Frunțelată", "Ioana-Ruxandra", "The keywords of the same record spell it Fruntelata, the scholar's real name."),
}
# Keywords that spell a name differently from the record, where both are fine: the record's is kept.
VARIANT_SPELLINGS = {
    "prelipceanu brandusa": "Brandusa (Brândușa) and Brindusa (Brîndușa) are the same name in the new and the old spelling; the site writes Brândușa.",
}

# Keyword subjects renamed to sentence case or corrected. Keywords not listed stay as written.
SUBJECT_RENAMES = {
    "Literary Criticism": "Literary criticism",
    "Comparative Literature": "Comparative literature",
    "Japan: Modern History": "Japan: Modern history",
    "PhD Dissertation": "PhD dissertation",
    "No": "Nō",
    "Theater": "Theatre",
    "Theater (classical)": "Theatre (classical)",
}

# Place names corrected without review: these are not in doubt.
PLACES = {
    "Bacau": "Bacău", "Bistrita": "Bistrița", "Brasov": "Brașov", "Chisinau": "Chișinău",
    "Constanta": "Constanța", "Iasi": "Iași", "Pitesti": "Pitești", "Targu Mures": "Târgu Mureș",
    "Timisoara": "Timișoara",
}

LANGUAGES = {"english": "English", "french": "French", "german": "German", "russian": "Russian"}


# ── Small helpers ────────────────────────────────────────────────────────────

def fold(text: str) -> str:
    """Lowercase ASCII form used for matching: 'Kōbō' and 'Kobo' and 'kobo.' compare equal."""
    text = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in text if not unicodedata.combining(c))
    text = text.replace("ı", "i").lower()
    text = re.sub(r"[^a-z0-9' ]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def clean(value) -> str:
    """Cell value as tidy text: floats that are whole numbers lose their '.0'."""
    if isinstance(value, float):
        return str(int(value)) if value.is_integer() else str(value)
    text = str(value).replace("\u00a0", " ")
    return re.sub(r"\s+", " ", text).strip()


def is_unknown(text: str) -> bool:
    return text in UNKNOWN or bool(re.fullmatch(r"[?X]+", text))


def stable_id(kind: str, key: str) -> str:
    return str(uuid.uuid5(ID_NAMESPACE, f"{kind}:{key}"))


def has_diacritics(text: str) -> bool:
    return any(ord(c) > 127 for c in text)


# ── Records ──────────────────────────────────────────────────────────────────

@dataclass
class Person:
    id: str
    family_name: str
    given_name: str
    name_order: str = "given_first"
    birth_year: str = ""
    death_year: str = ""
    dates_note: str = ""
    variants: set[str] = field(default_factory=set)

    @property
    def key(self) -> str:
        return fold(f"{self.family_name} {self.given_name}")

    def label(self) -> str:
        return f"{self.family_name}, {self.given_name}" if self.given_name else self.family_name


@dataclass
class ReviewItem:
    kind: str
    field: str
    current_value: str
    suggested_value: str
    explanation: str
    work_id: str = ""
    person_id: str = ""

    def row(self) -> dict:
        key = f"{self.kind}|{self.field}|{self.work_id}|{self.person_id}|{self.current_value}|{self.suggested_value}"
        return {
            "id": stable_id("review", key),
            "work_id": self.work_id,
            "person_id": self.person_id,
            "kind": self.kind,
            "field": self.field,
            "current_value": self.current_value,
            "suggested_value": self.suggested_value,
            "explanation": self.explanation,
            "status": "open",
        }


# ── Parsing ──────────────────────────────────────────────────────────────────

NAME_WITH_DATES = re.compile(r"^(?P<name>.*?)\s*\((?P<dates>[^)]*)\)?\s*$")


def parse_person(raw: str) -> tuple[dict, list[str]]:
    """'Murakami, Haruki (1949-' → family Murakami, given Haruki, born 1949. Returns notes on anything odd."""
    notes: list[str] = []
    name, dates = raw.strip(" ."), ""
    m = NAME_WITH_DATES.match(raw.strip())
    if m and "(" in raw:
        name, dates = m.group("name").strip(), m.group("dates").strip()

    parts = [p.strip() for p in name.split(",") if p.strip()]
    if len(parts) >= 2:
        family, given = parts[0], " ".join(parts[1:])
        if len(parts) > 2:
            notes.append("extra_comma")
    elif " no " in f" {name} ":
        family, given = name, ""  # Court names such as "Fujiwara no Teika" are one unit.
    else:
        words = name.split()
        if len(words) >= 2:
            family, given = words[-1], " ".join(words[:-1])
            notes.append("given_first_in_source")
        else:
            family, given = name, ""
    given = given.rstrip(".") + ("." if re.search(r"\b[A-Z]$", given.rstrip(".")) else "")

    birth = death = note = ""
    if dates:
        d = re.fullmatch(r"(\d{3,4})?\s*-\s*(\d{3,4})?", dates)
        if d:
            birth, death = d.group(1) or "", d.group(2) or ""
        elif dates not in {"?-?", "?"}:
            note = dates.replace("-", "–")
    return {"family_name": family, "given_name": given, "birth_year": birth, "death_year": death, "dates_note": note}, notes


def split_people(cell: str) -> list[str]:
    return [p.strip() for p in cell.split("/") if p.strip() and not is_unknown(p.strip())]


def parse_year(text: str) -> tuple[str, str]:
    if not text or is_unknown(text):
        return "", ""
    if re.fullmatch(r"\d{4}", text):
        return text, ""
    return "", text.replace("--", "–").replace("-", "–") if re.match(r"\d{4}-", text) else text


def normalize_range(text: str) -> str:
    return re.sub(r"\s*-{1,2}\s*", "-", text)


def isbn_ok(digits: str) -> bool:
    if len(digits) == 10:
        total = sum((10 - i) * (10 if c == "X" else int(c)) for i, c in enumerate(digits))
        return total % 11 == 0
    if len(digits) == 13 and digits.isdigit():
        total = sum(int(c) * (1 if i % 2 == 0 else 3) for i, c in enumerate(digits))
        return total % 10 == 0
    return False


def issn_ok(digits: str) -> bool:
    if len(digits) != 8:
        return False
    total = sum((8 - i) * (10 if c == "X" else int(c)) for i, c in enumerate(digits))
    return total % 11 == 0


def parse_translated_from(comment: str) -> tuple[str, str, bool]:
    """Returns (language, matched text, certain). Language is '' when the comment says nothing."""
    if re.search(r"Translation of the volume", comment):
        return "Japanese", "Translation of the volume", True
    m = re.search(r"Transla\w+ from\s*(?P<word>[A-Za-z]*)(?P<q>\?*)", comment)
    if not m:
        return "", "", True
    word, questions = m.group("word").lower(), m.group("q")
    if word in LANGUAGES:
        return LANGUAGES[word], m.group(0), not questions
    if word == "":
        return "", m.group(0), False  # "Translation from??": the comment admits it does not know.
    # "Translation from Donald Keene's Major Plays…": an English translation is named.
    return "English", m.group(0), False


def sentence_subject(text: str) -> str:
    return SUBJECT_RENAMES.get(text, text)


# ── The cleaning run ─────────────────────────────────────────────────────────

class Cleaner:
    def __init__(self, diacritics: dict[str, dict[str, str]]):
        self.diacritics = diacritics
        self.people: dict[str, Person] = {}
        self.works: list[dict] = []
        self.internal: list[dict] = []
        self.work_people: list[dict] = []
        self.institutions: dict[str, dict] = {}
        self.work_institutions: list[dict] = []
        self.subjects: dict[str, dict] = {}
        self.work_subjects: list[dict] = []
        self.originals: dict[str, dict] = {}
        self.work_originals: list[dict] = []
        self.reviews: list[ReviewItem] = []
        self.changes: list[dict] = []
        self.other_names: list[dict] = []
        self.flagged: set[str] = set()
        self.todo: dict[str, set[str]] = defaultdict(set)
        self.stats = Counter()

    # Review helpers

    def review(self, item: ReviewItem) -> None:
        if item.kind == "name_merge":
            pair = {item.current_value, item.suggested_value}
            if any(r.kind == "name_merge" and {r.current_value, r.suggested_value} == pair for r in self.reviews):
                return
        self.reviews.append(item)
        if item.work_id:
            self.flagged.add(item.work_id)

    def change(self, section: str, record: str, field_name: str, before: str, after: str, note: str = "") -> None:
        """Records a correction for data/out/CHANGES.md."""
        self.changes.append({"section": section, "record": record, "field": field_name, "before": before, "after": after, "note": note})

    def restore(self, category: str, text: str, record: str, field_name: str) -> str:
        """Text with its Romanian letters restored from diacritics.json (unchanged if not listed)."""
        if not text:
            return text
        restored = self.diacritics.get(category, {}).get(text)
        if restored is None:
            # Text that already has special letters (ă, ō…) was typed with care; the rest is listed to check.
            if re.search(r"[a-z]", text) and not has_diacritics(text):
                self.todo[category].add(text)
            return text
        if restored != text:
            self.change("diacritics", record, field_name, text, restored)
        return restored

    # People

    def person(self, raw: str, work_id: str, field_name: str) -> Person:
        parsed, notes = parse_person(raw)
        candidate = Person(id="", **parsed)
        key = candidate.key
        existing = self.people.get(key)
        if existing is None:
            candidate.id = stable_id("person", key)
            fam, giv = fold(candidate.family_name), fold(candidate.given_name)
            if fam.split()[0] in JAPANESE_FAMILY_NAMES and (fam, giv) not in GIVEN_FIRST_EXCEPTIONS:
                candidate.name_order = "family_first"
            if (fam, giv) in NAME_ORDER_UNCERTAIN:
                candidate.name_order = "given_first"
                self.change("names", candidate.label(), "name order", "family name first", "given name first", NAME_ORDER_UNCERTAIN[(fam, giv)])
            self.people[key] = candidate
            existing = candidate
        else:
            for attr in ("birth_year", "death_year", "dates_note"):
                if getattr(candidate, attr) and not getattr(existing, attr):
                    setattr(existing, attr, getattr(candidate, attr))
        existing.variants.add(raw)

        if "given_first_in_source" in notes:
            self.change("names", self.public_id, field_name, raw, existing.label(), "Written given name first in the spreadsheet; split with the family name last.")
        if "extra_comma" in notes:
            self.change("names", self.public_id, field_name, raw, existing.label(), "Removed an extra comma.")
        return existing

    def link_person(self, work_id: str, person: Person, role: str, position: int) -> None:
        link = {"work_id": work_id, "person_id": person.id, "role": role, "position": position}
        if not any(l["work_id"] == work_id and l["person_id"] == person.id and l["role"] == role for l in self.work_people):
            self.work_people.append(link)

    # Rows

    def run(self, rows: list[dict]) -> None:
        number = 0
        for index, row in enumerate(rows, start=2):
            values = {k: clean(v) for k, v in row.items()}
            filled = {k: v for k, v in values.items() if v}
            if set(filled) == {"Author"} and filled["Author"] == DATABASE_NAME:
                self.stats["stray rows removed"] += 1
                continue
            number += 1
            self.row(values, f"RLDJS-{number:04d}", index)

        self.find_similar_people()
        self.stats["works"] = len(self.works)

    def row(self, v: dict, public_id: str, sheet_row: int) -> None:
        work_id = stable_id("work", public_id)
        self.public_id = public_id
        work = {
            "id": work_id, "public_id": public_id, "type": "", "title": v["Title"], "year": "", "year_note": "",
            "edition": "", "volumes": "", "place": "", "publisher": "", "series": "", "series_number": "",
            "pages": "", "container_title": "", "issue": "", "page_range": "", "isbn": "", "issn": "",
            "translated_from": "", "url": "", "notes": v["Notes"], "contents": "", "needs_review": "false",
        }

        def unknown(field_name: str, raw: str) -> None:
            self.review(ReviewItem("unknown_value", field_name, raw, "", f"Marked as unknown ({raw}) in the spreadsheet (row {sheet_row}).", work_id))

        # Type
        raw_type = v["Publication Type"]
        work["type"] = TYPES.get(raw_type.lower().strip(), "")
        if not work["type"]:
            guess = "journal_article" if v["Journal Title (if article)"] else "book_chapter" if v["Book title (if chapter)"] else "book"
            work["type"] = guess
            self.change("other", public_id, "type", raw_type, guess, "No publication type in the spreadsheet; worked out from the other columns.")

        # Plain text fields, with unknowns removed
        simple = {
            "title": "Title", "edition": "Edition", "publisher": "Publisher", "series": "Series",
            "series_number": "Series No", "volumes": "Volumes",
        }
        for key, col in simple.items():
            raw = v[col]
            if raw and is_unknown(raw):
                work[key] = ""
                unknown(f"works.{key}", raw)
            else:
                work[key] = raw
        work["edition"] = work["edition"].rstrip(". ")

        # Year. A missing year stays empty (shown as "n.d.", "no date") and becomes a question.
        work["year"], work["year_note"] = parse_year(v["Year"])
        if not work["year"] and not re.match(r"\d{4}", work["year_note"]):
            shown = v["Year"] or "empty"
            self.review(ReviewItem("unknown_value", "works.year", v["Year"], "", f"No year ({shown} in the spreadsheet, row {sheet_row}).", work_id))

        # Place
        place = v["Place"]
        if place and is_unknown(place):
            unknown("works.place", place)
            place = ""
        work["place"] = PLACES.get(place, place)

        # Container: journal or book
        if v["Journal Title (if article)"]:
            work["container_title"] = v["Journal Title (if article)"]
        elif v["Book title (if chapter)"]:
            work["container_title"] = v["Book title (if chapter)"]

        # Issue
        issue = v["Journal issue (if article)"]
        issue = re.sub(r"^Nr\.\s*", "", issue)
        work["issue"] = normalize_range(issue)

        # Page range (articles and chapters) and page count (books)
        page_range = v["Journal pages (if article)"] or v["Book pages (if chapter)"]
        if page_range and is_unknown(page_range):
            unknown("works.page_range", page_range)
            page_range = ""
        work["page_range"] = normalize_range(page_range)
        pages = v["Pages no"]
        if pages and is_unknown(pages):
            unknown("works.pages", pages)
            pages = ""
        if pages and work["type"] in {"book_chapter", "journal_article"} and not work["page_range"]:
            work["page_range"], pages = pages, ""
        work["pages"] = pages

        # ISBN / ISSN
        ident = v["ISSN/ISBN"]
        if ident and is_unknown(ident):
            unknown("works.isbn", ident)
        elif ident:
            digits = re.sub(r"[^0-9X]", "", ident.upper())
            if len(digits) == 8:
                work["issn"] = ident
                if not issn_ok(digits):
                    self.review(ReviewItem("other", "works.issn", ident, "", "This ISSN fails its check digit; it may have a typo.", work_id))
            else:
                work["isbn"] = ident
                if not isbn_ok(digits):
                    self.review(ReviewItem("other", "works.isbn", ident, "", f"This ISBN fails its check digit or has {len(digits)} digits instead of 10 or 13; it may have a typo.", work_id))

        # Comments: translated-from, URL, contents, English titles, the rest stays internal
        comment = v["Comments"]
        if comment:
            self.internal.append({"work_id": work_id, "comments": comment})
            language, matched, certain = parse_translated_from(comment)
            if matched and certain and language:
                work["translated_from"] = language
            elif matched and language:
                work["translated_from"] = language
                self.change("other", public_id, "translated from", "", language, f"The compiler's best guess: “{matched}”.")
            url = re.search(r"https?://\S+", comment)
            if url:
                self.change("left out", public_id, "online link", url.group(0).rstrip(".,)"), "", "A full copy of a book still in copyright on a file-sharing site: not shown publicly. Add it in the admin area if the copy turns out to be legal.")
            contents = re.search(r"Contains[^:?]*:\s*(.+)", comment)
            if contents:
                work["contents"] = self.restore("text", contents.group(1).strip().rstrip("."), public_id, "contents")
                self.change("other", public_id, "contents", "", work["contents"], "Taken from the comments; now shown on the work page and searchable.")
            english = re.fullmatch(r'(?:English title:\s*)?["“]\s*(.+?)\.?\s*["”]\.?(?:\s*See Comment)?', comment)
            if english:
                name = english.group(1).strip()
                self.other_names.append({"id": stable_id("other_name", f"{work_id}|en|{name}"), "work_id": work_id, "name": name, "lang": "en"})
                self.change("other", public_id, "English title", "", name, "Taken from the comments, so the work is found by it.")

        # Diacritics
        for key in ("title", "publisher", "series", "container_title"):
            work[key] = self.restore("text", work[key], public_id, key.replace("_", " "))

        # People
        on_row: list[Person] = []
        for col, role in PERSON_COLUMNS:
            for position, raw in enumerate(split_people(v[col])):
                p = self.person(raw, work_id, f"work_people.{role}")
                self.link_person(work_id, p, role, position)
                on_row.append(p)
            if v[col] and any(is_unknown(part.strip()) for part in v[col].split("/")):
                unknown(f"work_people.{role}", v[col])

        # Institutions
        inst = v["Editor (Institution)"].rstrip(". ")
        if inst:
            inst_id = stable_id("institution", fold(inst))
            if inst_id not in self.institutions:
                self.institutions[inst_id] = {"id": inst_id, "name": self.restore("text", inst, inst, "institution")}
            self.work_institutions.append({"work_id": work_id, "institution_id": inst_id, "role": "editor"})

        # Keywords: people (dropped, or linked as the subject of the work) and subjects
        for col in KEYWORD_COLUMNS:
            raw = v[col].strip()
            if not raw:
                continue
            if self.looks_like_person(raw):
                self.keyword_person(raw, on_row, work_id)
            else:
                name = sentence_subject(raw)
                sid = stable_id("subject", fold(name))
                self.subjects.setdefault(sid, {"id": sid, "name": name})
                if not any(s["work_id"] == work_id and s["subject_id"] == sid for s in self.work_subjects):
                    self.work_subjects.append({"work_id": work_id, "subject_id": sid})

        # Original works
        original = v["Original Title"]
        if original and is_unknown(original):
            pass  # No original known: nothing to link.
        elif original:
            authors = [p for p in on_row if any(l["person_id"] == p.id and l["work_id"] == work_id and l["role"] == "author" for l in self.work_people)]
            author_key = authors[0].key if authors else ""
            # A trailing "?" in a Japanese title is the compiler's doubt; in a French title it may be the title's own.
            japanese = bool(authors) and authors[0].name_order == "family_first"
            cleaned = re.sub(r"\s+\?{2,}$", "", original).strip()
            if japanese:
                cleaned = cleaned.rstrip("? ").strip()
            if cleaned != original:
                self.change("other", public_id, "original title", original, cleaned, "Removed the compiler's question marks; the title is the usual one for this work.")
            parts = [cleaned]
            if japanese:
                parts = [p.strip() for p in re.split(r"\.\s+(?=[A-ZŌŪ])", cleaned) if p.strip()]
            if len(parts) > 1:
                self.change("other", public_id, "original title", cleaned, " + ".join(parts), "The volume holds several works: each is linked to its own original.")
            for position, title in enumerate(parts):
                oid = stable_id("original", f"{author_key}|{fold(title)}")
                self.originals.setdefault(oid, {"id": oid, "title": title})
                self.work_originals.append({"work_id": work_id, "original_work_id": oid, "position": position})

        self.works.append(work)

    def looks_like_person(self, text: str) -> bool:
        if "," in text and not text.startswith("Japan"):
            return True
        if re.search(r"\(\d{3,4}|\(\?", text):
            return True
        key = fold(re.sub(r"\(.*", "", text))
        return key in self.people or (key.split() and key.split()[0] in JAPANESE_FAMILY_NAMES and len(key.split()) == 2)

    def keyword_person(self, raw: str, on_row: list[Person], work_id: str) -> None:
        parsed, _ = parse_person(raw if "," in raw or " no " in raw else self.japanese_keyword(raw))
        key = fold(f"{parsed['family_name']} {parsed['given_name']}")
        # The same person as a role on this row: the keyword adds nothing but maybe dates.
        for p in on_row:
            if p.key == key:
                self.enrich(p, parsed)
                return
        # A near-miss of someone on this row is a typo in one of the two cells.
        family = fold(parsed["family_name"])
        close = max(on_row, key=lambda p: SequenceMatcher(None, p.key, key).ratio(), default=None)
        same_family = [p for p in on_row if fold(p.family_name) == family]
        if len(same_family) == 1:
            close = same_family[0]
        if close and (close in same_family or SequenceMatcher(None, close.key, key).ratio() >= 0.85):
            self.enrich(close, parsed)
            if close.key in NAME_CORRECTIONS or key in MERGES or close.key in MERGES:
                return  # settled in finish(), and listed in CHANGES.md
            if key in VARIANT_SPELLINGS:
                self.change("names", self.public_id, "keywords", raw, close.label(), VARIANT_SPELLINGS[key])
                return
            self.review(ReviewItem(
                "name_merge", "people", raw, close.label(),
                f"The keywords of {work_id and self.public_id} spell this name “{raw}”; the record itself says “{close.label()}”. Which is right?",
                work_id, close.id,
            ))
            return
        # Someone the work is about.
        p = self.person(raw if "," in raw or " no " in raw else self.japanese_keyword(raw), work_id, "work_people.subject")
        self.link_person(work_id, p, "subject", 0)

    @staticmethod
    def japanese_keyword(raw: str) -> str:
        """'Abe Kōbō (1924-1993)' in the keywords → 'Abe, Kōbō (1924-1993)', the form the role columns use."""
        m = re.match(r"^(\S+)\s+(\S+)(.*)$", raw)
        return f"{m.group(1)}, {m.group(2)}{m.group(3)}" if m else raw

    @staticmethod
    def enrich(p: Person, parsed: dict) -> None:
        for attr in ("birth_year", "death_year", "dates_note"):
            if parsed[attr] and not getattr(p, attr):
                setattr(p, attr, parsed[attr])

    def find_similar_people(self) -> None:
        """Pairs that are probably one person written two ways become merge suggestions; nothing is merged."""
        people = sorted(self.people.values(), key=lambda p: p.key)
        for i, a in enumerate(people):
            for b in people[i + 1:]:
                fa, fb = fold(a.family_name), fold(b.family_name)
                if fa[:3] != fb[:3]:
                    continue
                ga, gb = fold(a.given_name), fold(b.given_name)
                initials = fa == fb and ga and gb and (ga.startswith(gb) or gb.startswith(ga))
                similar = SequenceMatcher(None, a.key, b.key).ratio() >= 0.88
                if (initials or similar) and a.key not in MERGES and b.key not in MERGES:
                    self.review(ReviewItem(
                        "name_merge", "people", b.label(), a.label(),
                        "These may be one person written two ways (Ion and Ioan are the same name). Merge them in the admin area if they are.",
                        person_id=b.id,
                    ))

    # Output

    def finish(self) -> None:
        # One person written two ways: keep one, move the other's works to it.
        for remove_key, keep_key in MERGES.items():
            remove, keep = self.people.get(remove_key), self.people.get(keep_key)
            if not remove or not keep:
                continue
            for link in self.work_people:
                if link["person_id"] == remove.id:
                    link["person_id"] = keep.id
            seen, unique = set(), []
            for link in self.work_people:
                k = (link["work_id"], link["person_id"], link["role"])
                if k not in seen:
                    seen.add(k)
                    unique.append(link)
            self.work_people = unique
            self.enrich(keep, vars(remove))
            del self.people[remove_key]
            self.change("names", keep.label(), "merged", remove.label(), keep.label(), "The same person, written two ways.")

        for key, (family, given, note) in NAME_CORRECTIONS.items():
            p = self.people.get(key)
            if p:
                self.change("names", p.label(), "spelling", p.label(), f"{family}, {given}", note)
                p.family_name, p.given_name = family, given

        for p in self.people.values():
            restored = self.restore("people", p.label(), p.label(), "name")
            if restored != p.label():
                family, _, given = restored.partition(", ")
                p.family_name, p.given_name = family, given

        for w in self.works:
            if w["id"] in self.flagged:
                w["needs_review"] = "true"


SECTIONS = [
    ("diacritics", "Romanian letters restored", "The spreadsheet writes Romanian without ă, â, î, ș, ț. Books printed before 1993 often spell â as î (cuvîntul); the old spelling is kept where the spreadsheet shows it."),
    ("names", "Names", ""),
    ("other", "Other corrections", ""),
    ("left out", "Left out on purpose", ""),
]


def md(text: str) -> str:
    return (text or "–").replace("|", "\\|").replace("\n", " ")


def write_changes(path: Path, cleaner: "Cleaner") -> None:
    """A readable list of every correction, and of the questions left for the teacher."""
    works = {w["id"]: w for w in cleaner.works}
    people = {p.id: p for p in cleaner.people.values()}
    lines = [
        "# What was changed",
        "",
        "Every correction made to the spreadsheet's data before it went into the site. Anything here can be",
        "changed back in the admin area. This file stays on this computer: it is not in git.",
        "",
    ]
    for key, title, intro in SECTIONS:
        rows = [c for c in cleaner.changes if c["section"] == key]
        if not rows:
            continue
        lines += [f"## {title} ({len(rows)})", ""]
        if intro:
            lines += [intro, ""]
        with_notes = any(c["note"] for c in rows)
        lines += ["| Record | What | Before | After |" + (" Why |" if with_notes else ""),
                  "|---|---|---|---|" + ("---|" if with_notes else "")]
        for c in sorted(rows, key=lambda c: (c["record"], c["field"])):
            lines.append(f"| {md(c['record'])} | {md(c['field'].split('.')[-1].replace('_', ' '))} | {md(c['before'])} | {md(c['after'])} |" + (f" {md(c['note'])} |" if with_notes else ""))
        lines.append("")
    open_items = [r for r in cleaner.reviews]
    lines += [
        f"## Still needed: questions for the teacher ({len(open_items)})",
        "",
        "Information the spreadsheet does not have. These also appear in the admin area. A missing year is left",
        "empty and shown as “n.d.” (no date), rather than a made-up year that could end up in someone's citation.",
        "",
        "| Record | What | In the spreadsheet | Question |",
        "|---|---|---|---|",
    ]
    for r in sorted(open_items, key=lambda r: (works.get(r.work_id, {}).get("public_id", "~"), r.field)):
        record = works[r.work_id]["public_id"] if r.work_id in works else (people[r.person_id].label() if r.person_id in people else "")
        lines.append(f"| {md(record)} | {md(r.field.split('.')[-1].replace('_', ' '))} | {md(r.current_value)} | {md(r.explanation)} |")
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def write_csv(path: Path, rows: list[dict], columns: list[str]) -> None:
    with path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=columns)
        writer.writeheader()
        for row in rows:
            writer.writerow({c: row.get(c, "") for c in columns})


def main() -> int:
    if not SOURCE.exists():
        print(f"Missing {SOURCE}. Put the spreadsheet there first.", file=sys.stderr)
        return 1
    diacritics = json.loads(DIACRITICS.read_text(encoding="utf-8")) if DIACRITICS.exists() else {}

    sheet = xlrd.open_workbook(str(SOURCE)).sheet_by_index(0)
    header = [clean(h) for h in sheet.row_values(0)]
    rows = [dict(zip(header, sheet.row_values(r))) for r in range(1, sheet.nrows)]

    cleaner = Cleaner(diacritics)
    cleaner.run(rows)
    cleaner.finish()

    OUT.mkdir(exist_ok=True)
    work_columns = list(cleaner.works[0].keys())
    write_csv(OUT / "works.csv", cleaner.works, work_columns)
    write_csv(OUT / "works_internal.csv", cleaner.internal, ["work_id", "comments"])
    people = [vars(p) | {} for p in cleaner.people.values()]
    write_csv(OUT / "people.csv", people, ["id", "family_name", "given_name", "name_order", "birth_year", "death_year", "dates_note"])
    write_csv(OUT / "work_people.csv", cleaner.work_people, ["work_id", "person_id", "role", "position"])
    write_csv(OUT / "institutions.csv", list(cleaner.institutions.values()), ["id", "name"])
    write_csv(OUT / "work_institutions.csv", cleaner.work_institutions, ["work_id", "institution_id", "role"])
    write_csv(OUT / "subjects.csv", list(cleaner.subjects.values()), ["id", "name"])
    write_csv(OUT / "work_subjects.csv", cleaner.work_subjects, ["work_id", "subject_id"])
    write_csv(OUT / "original_works.csv", list(cleaner.originals.values()), ["id", "title"])
    write_csv(OUT / "work_originals.csv", cleaner.work_originals, ["work_id", "original_work_id", "position"])
    write_csv(OUT / "other_names.csv", cleaner.other_names, ["id", "work_id", "name", "lang"])
    write_changes(OUT / "CHANGES.md", cleaner)
    reviews = {r["id"]: r for r in (item.row() for item in cleaner.reviews)}
    write_csv(OUT / "review_items.csv", list(reviews.values()), ["id", "work_id", "person_id", "kind", "field", "current_value", "suggested_value", "explanation", "status"])

    todo = {k: sorted(v) for k, v in cleaner.todo.items()}
    (OUT / "diacritics_todo.json").write_text(json.dumps(todo, ensure_ascii=False, indent=2), encoding="utf-8")

    kinds = Counter(r["kind"] for r in reviews.values())
    print(f"Works: {len(cleaner.works)}   People: {len(cleaner.people)}   Subjects: {len(cleaner.subjects)}   "
          f"Original works: {len(cleaner.originals)}   Institutions: {len(cleaner.institutions)}")
    print(f"Stray rows removed: {cleaner.stats['stray rows removed']}")
    print(f"Review items: {len(reviews)}  ({', '.join(f'{k} {n}' for k, n in kinds.most_common())})")
    print(f"Changes made: {len(cleaner.changes)}  ({', '.join(f'{k} {n}' for k, n in Counter(c['section'] for c in cleaner.changes).most_common())})")
    print(f"Works with an open question: {sum(1 for w in cleaner.works if w['needs_review'] == 'true')}")
    unlisted = sum(len(v) for v in todo.values())
    print(f"Texts left as written (not in diacritics.json): {unlisted}, listed in data/out/diacritics_todo.json")
    print(f"Written to {OUT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
