# EA Barcelona website

The website of Effective Altruism Barcelona (eabarcelona.org), in English, Catalan and Spanish. It is an [Astro](https://astro.build) site. Page content is Markdown in `src/content/pages/<lang>/`.

## Commands

Use pnpm (the version is in `package.json`).

- `pnpm install`: install the dependencies.
- `pnpm dev`: start the development server on `http://localhost:4321`.
- `pnpm build`: build the site and the search index into `dist/`.
- `pnpm check`: check the types.
- `pnpm sync-luma`: import new past events from the Luma calendar (see "Luma events" in `.claude/CLAUDE.md`).

## Design system

The page `/design-system` (`src/pages/design-system.astro`) shows every building block. Keep it current when a component changes. The rules are in `.claude/CLAUDE.md`.

## Deploy

The site runs on Cloudflare Pages (project `ea-bcn-web`). Cloudflare builds and publishes it from this GitHub repository, and a push to `main` deploys automatically. The settings are in the Cloudflare dashboard, not in this repository. Redirects of the site itself are in `public/_redirects`. The redirects from `www.`, `ca.` and `es.` are Cloudflare Redirect Rules.
