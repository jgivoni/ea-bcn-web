import { childrenOf, headingOf, thumbnailOf, type Lang, type Page } from './pages';

// One card of a PageList.
export type ListItem = {
  title: string;
  /** A short line above the title: the month of a recap, the date of an event. */
  label: string;
  href: string;
  image?: string;
};

const LOCALES: Record<Lang, string> = { en: 'en-GB', ca: 'ca-ES', es: 'es-ES' };

const formatDate = (date: string, lang: Lang) =>
  new Intl.DateTimeFormat(LOCALES[lang], { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${date}T12:00:00Z`),
  );

// The cards of an index page: its child pages, newest first.
// An event page shows its date above the title, a recap shows its month.
export async function listItemsOf(pages: Page[], page: Page): Promise<ListItem[]> {
  return childrenOf(pages, page).map((child) => ({
    title: headingOf(child),
    label: child.entry.data.date ? formatDate(child.entry.data.date, child.lang) : child.entry.data.title,
    href: child.url,
    image: thumbnailOf(pages, child),
  }));
}
