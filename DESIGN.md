# RLDJS Scholar — Design direction

**In one line:** it should feel like a well-made reference book or library catalogue, not a startup landing page.

Every UI change is checked against the ban list in section 2. A single item on that list doesn't make a site look AI-made; several together do. So when in doubt, leave it out.

## 1. References

Study these and borrow how they handle density, hierarchy and typography. Don't copy their look.

- **Google Scholar**: plain result lists, the citation modal, links that look like links.
- **Stanford Encyclopedia of Philosophy** (plato.stanford.edu): long-form reading typography, a serious tone, a visible "how to cite" section.
- **PhilPapers**: a bibliography with filters and facets, and dense lists that stay readable.
- **Printed Japanese books, e.g. Iwanami Bunko**: restrained typographic covers, and the *okuzuke* (the colophon page with the publication data). The work page's data block takes its idea from the okuzuke.

## 2. Ban list: what makes a site look AI-made, and what we do instead

| Area | Looks AI-made | We do instead |
|---|---|---|
| **Color** | Indigo/purple/blue gradients, gradient text in headings, neon accents, glowing blurred blobs | Flat colors: ink on paper, plus one accent. No gradients at all. |
| | The cream-beige background with teal or terracotta accent (a common current default, and what csea-library uses) | A neutral, slightly cool white, near-black ink, classic link blue. |
| | Gray-500 muted text everywhere, so nothing stands out | Real hierarchy: size, weight and serif-vs-sans contrast, not only grayness. |
| **Type** | Inter or Geist alone, at default settings, loaded from Google Fonts | A reading serif for content and a quiet sans for the UI, both self-hosted (see section 3). |
| | Huge centered hero headline | No hero. Page titles at a modest size, left-aligned. |
| | Title Case Everywhere | Sentence case. |
| **Layout** | Centered hero, then a row of 3 feature cards with icons | The homepage is the search box plus real content: a description, counts, browse lists. |
| | Everything inside a card, cards inside cards, equal-height grids | Lists separated by hairline rules. Cards only for the citation modal. |
| | Big uniform padding everywhere, everything centered | Left-aligned and denser, the way catalogues are; spacing varies to show grouping. |
| **Components** | `rounded-2xl`, soft drop shadows, glassmorphism, backdrop blur | Radius 0–3 px, 1 px borders, no shadows except focus and the modal. |
| | Pill badges ("New ✨"), stats rows ("10k+ users"), testimonials | Plain labels and real facts: "301 records · 1929–2008". |
| | Untouched shadcn defaults, toasts for everything | Our own few components; inline status messages. |
| **Icons and images** | Lucide icon next to every label, emoji, sparkles ✨ | Text labels ("Cite", "PDF"). Icons only where text cannot fit (close, menu). |
| | Stock photos, 3D blobs, abstract illustrations | No decorative images. Only real ones, such as scanned covers of the works. |
| | Japan clichés: sakura, Mt Fuji, torii, rising sun, brush-stroke fonts, "zen" vibe | Japanese character comes from typography and restraint, not motifs. |
| **Motion** | Fade-in on scroll, cards lifting on hover, bouncy transitions | No animation except a ~100 ms color change on hover. `prefers-reduced-motion` is respected. |
| **Copy** | "Discover", "Unlock", "Seamless", "Effortlessly", "Elevate your research" | Plain, specific sentences in the teacher's voice. |
| | Em dashes everywhere, lists always in threes, exclamation marks, "Oops! 😅" | Short, precise sentences. Errors say what happened and what to do next. |
| | "Get started" buttons on a site where nothing needs starting | No calls to action; the search box is the action. |
| **Defaults left in** | Vite favicon, "Vite + React" title, blank 404, lorem ipsum, footer links to nowhere | Custom favicon and 404 page, real page titles, a footer with only real links. |

## 3. Design tokens (draft)

### Colors

| Token | Value | Use |
|---|---|---|
| `paper` | `#FDFDFC` | Background |
| `ink` | `#1C1C1A` | Text |
| `ink-2` | `#4A4A46` | Secondary text (metadata) |
| `rule` | `#DADAD5` | Hairlines and borders |
| `link` | `#1D3F8F` | Links (underlined) |
| `link-visited` | `#5B3A87` | Visited links |
| `seal` | `#B5371F` | Vermilion, used only in the logo mark and the active filter marker |

### Fonts

Both are self-hosted with `@fontsource`. This also avoids sending visitors' IP addresses to Google, which matters under GDPR.

- **Serif for content**: Source Serif 4. It has the Romanian comma-below **ș ț** and the macrons **ō ū** used in Japanese romanization.
- **Sans for the UI**: Source Sans 3.
- **Japanese script** (for original titles): uses system fonts first (Yu Mincho, Hiragino Mincho), then Noto Serif JP restricted by `unicode-range`. That way the large font file only downloads on pages that actually contain Japanese text.

### Type scale

- Body text 17 px, line height 1.55, lines at most ~70 characters wide.
- UI text 15 px. Page titles 28 px. No larger sizes.

### Shape

- Radius 2 px. Borders 1 px.
- A shadow only on the modal; a 2 px focus ring in the `link` color.

## 4. Details that make a site feel made by a person

- **Hanging indent in reference lists**: the standard bibliography layout, used on search results and on person pages.
- **Correct typography**:
   - Romanian quotes „…” in Romanian text.
   - En dashes in page ranges (26–29).
   - Tabular numbers for years.
   - No double spaces.
- **Japanese names**: displayed the way the data says (family name first for Japanese authors), consistently. Family names are not set in small caps (tried in the specimen, decided against).
- **Stable IDs**: every work gets a permanent ID and URL (`/works/RLDJS-0042`) that people can cite.
- **About page**:
   - Who compiled the database and where.
   - What it covers and how to cite the database itself.
   - "Last updated" date and a contact address.
   - A short colophon: fonts and data sources.
- **Print stylesheet** for work and person pages. Researchers print and save as PDF.
- **Dense results**: 20 per page, with filter counts next to each option ("Book (207)").

## 5. Process

1. **Specimen page first** (done; kept in git history at commit `71962a2`): before any real UI, build one static page with the tokens, the type scale, a result list, a work page and the citation modal. We review it together in the browser on phone and desktop.
2. **Check against the ban list**: every UI change is compared with section 2 before it is merged.
3. **Screenshot review** next to the references in section 1, at each milestone.
4. **Anyone designing for the site**, person or tool, gets this file as their brief, so they follow this direction instead of their own defaults.
