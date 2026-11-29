# EA Barcelona website

Astro site for eabarcelona.org in English (root), Catalan (`/ca/`) and Spanish (`/es/`). Content is Markdown in `src/content/pages/<lang>/`. Pages with the same `key` in frontmatter are translations of each other.

## Design system rules

The catalogue is the `/design-system` page (`src/pages/design-system.astro`). Keep it current when a component changes.

- Compose every page only from the components in `src/components/`. A page or layout has no styles of its own.
- A component looks and works the same on every page and in every language. Do not make a variant for one page.
- Page content (Markdown) uses only these HTML patterns: column rows (`<div class="cols">`, `<div class="col">`, `col center`, with `--start` and `--span`), buttons (`<a class="button">`) and embeds (`<iframe>`).
- A style that a component and Markdown share is defined once, in `src/styles/components.css`.
- All colours, sizes and spaces come from `src/styles/tokens.css`.
- An exception must be a deliberate decision. List it under "Deliberate exceptions" on the design system page.

## Content

- `pnpm import-crawl -- --force` overwrites hand edits in the Markdown. Do not run it without a reason.

## Luma events

Past one-off events come from the Luma calendar (luma.com/eabcn) as one page per event. The site never contacts Luma when it builds. The sync runs only on request.

- Run `pnpm sync-luma --dry` to list the new events. Run `pnpm sync-luma` to create their English draft pages (`src/content/pages/en/events/past-events/`) and cover images (`public/images/`). The script skips events that have a page and events that are not newer than the newest recap. It does not import coworking sessions or other series.
- When the user asks for a sync, run it yourself, read each new page, and finish it. Do not hand the drafts back.
- Keep the Luma description word for word, as a Markdown quotation (every line starts with `> `) after the line "A look back at the invitation:" (Spanish: "Una mirada a la invitación:", Catalan: "Una mirada a la invitació:"). Do not rewrite it in the past tense: nobody can confirm that the event went as announced. Remove only the details that matter before the event: times, street addresses, prices, drink and entry notes, and sign-up instructions. Do not add statements about what happened. Keep the day, the name of the venue and the host.
- Then translate each new page. The sync keeps the text in its Luma language. Write the English page (when the text is not English), the Catalan page (`ca/esdeveniments/esdeveniments-passats/`) and the Spanish page (`es/eventos/eventos-pasados/`). Use the same `key` and `date`, the same image and the same layout as the English page. Translate the title, the labels (Data/Lloc/Organitza, Fecha/Lugar/Organiza) and the description. Put the translated title in the file name.
- The sync writes `src/data/luma-sync.json`. When `syncedAt` is more than 4 weeks old, suggest a sync to the user. Do not run it without being asked.
- `scripts/column-layout.mjs` reads the column widths of the old Google Sites pages.
