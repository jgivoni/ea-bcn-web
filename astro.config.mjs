import { satteri } from '@astrojs/markdown-satteri';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import { docsNewTab } from './src/lib/docs-new-tab.mjs';

export default defineConfig({
  site: 'https://eabarcelona.org',
  trailingSlash: 'never',
  build: { format: 'file' },
  markdown: { processor: satteri({ hastPlugins: [docsNewTab] }) },
  // The design system page is a reference for editors, not content.
  integrations: [sitemap({ filter: (page) => !page.includes('/design-system') })],
});
