// Imports the past one-off events of the EA Barcelona Luma calendar as English draft pages.
// Run: pnpm sync-luma           (add --dry to list the new events without writing anything)
//
// A new event gets one Markdown file in src/content/pages/en/events/past-events/ and its cover image in public/images/.
// An event that already has a page (any language) is skipped, so edits to a page are never overwritten.
// The text stays in the language of Luma. The Catalan and Spanish pages, and an English translation when the
// text is not English, are written afterwards (see .claude/CLAUDE.md).
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slugDate } from '../src/lib/slug-date.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PAGES = join(ROOT, 'src/content/pages');
const EVENTS_DIR = join(PAGES, 'en/events/past-events');
const IMAGES_DIR = join(ROOT, 'public/images');
const SYNC_FILE = join(ROOT, 'src/data/luma-sync.json');
const FEED_URL = 'https://api.lu.ma/ics/get?entity=calendar&id=cal-9tdD2nUvxmygpXa';
const PAUSE_MS = 1500;
const MAX_ATTEMPTS = 4;
const dry = process.argv.includes('--dry');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Luma limits the request rate. Wait and retry when it says so.
async function request(url) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (response.ok) return response;
    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt === MAX_ATTEMPTS) throw new Error(`${url} answered ${response.status}`);
    const wait = Number(response.headers.get('retry-after')) * 1000 || attempt * 5000;
    console.log(`  ${response.status} from Luma, waiting ${wait / 1000} s`);
    await sleep(wait);
  }
}

// ---- The calendar feed -------------------------------------------------------------------------------------

const unescapeText = (value) => value.replace(/\\([nN,;\\])/g, (_, char) => (char === 'n' || char === 'N' ? '\n' : char));

function parseFeed(ics) {
  const lines = [];
  for (const line of ics.replace(/\r\n/g, '\n').split('\n')) {
    if (line.startsWith(' ') && lines.length) lines[lines.length - 1] += line.slice(1);
    else lines.push(line);
  }
  const events = [];
  let current;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') current = {};
    else if (line === 'END:VEVENT') {
      if (current?.DTSTART && current.SUMMARY) events.push(current);
      current = undefined;
    } else if (current && line.includes(':')) {
      const colon = line.indexOf(':');
      current[line.slice(0, colon).split(';')[0]] = line.slice(colon + 1);
    }
  }
  return events.map((event) => {
    const [, y, mo, d, h, mi, s] = event.DTSTART.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/) ?? [];
    return {
      title: unescapeText(event.SUMMARY).trim(),
      start: new Date(`${y}-${mo}-${d}T${h}:${mi}:${s}Z`),
      url: unescapeText(event.DESCRIPTION ?? '').match(/https:\/\/luma\.com\/[A-Za-z0-9_-]+/)?.[0],
    };
  });
}

const normalise = (title) => title.toLowerCase().replace(/\s+/g, ' ');

// A series is a recurring event: a coworking session, a title that the calendar uses more than once,
// or a title that numbers its parts, such as "(2/4)". Series are not imported.
function oneOffEvents(events) {
  const counts = new Map();
  for (const { title } of events) counts.set(normalise(title), (counts.get(normalise(title)) ?? 0) + 1);
  return events.filter(
    ({ title, url }) => url && !/coworking/i.test(title) && !/\(\d+\/\d+\)/.test(title) && counts.get(normalise(title)) === 1,
  );
}

// ---- What the site already has -----------------------------------------------------------------------------

function markdownFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? markdownFiles(join(dir, entry.name)) : entry.name.endsWith('.md') ? [join(dir, entry.name)] : [],
  );
}

const existingKeys = new Set(
  markdownFiles(PAGES).flatMap((file) => readFileSync(file, 'utf8').match(/^key:\s*"?([^"\n]+?)"?\s*$/m)?.[1] ?? []),
);

// The newest recap: a page in the past events folder without a `date`. Luma events newer than its month are imported.
const newestRecap = Math.max(
  0,
  ...markdownFiles(EVENTS_DIR)
    .filter((file) => !/^date:/m.test(readFileSync(file, 'utf8')))
    .map((file) => slugDate(file.replace(/\.md$/, ''))),
);

// ---- One event page on Luma --------------------------------------------------------------------------------

async function readEventPage(url) {
  const html = await (await request(url)).text();
  const json = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/)?.[1];
  if (!json) throw new Error(`${url} has no page data`);
  const { event, hosts, description_mirror: description } = JSON.parse(json).props.pageProps.initialData.data;
  return { event, hosts: (hosts ?? []).map((host) => host.name), description };
}

const escapeMarkdown = (text) => text.replace(/([\\*_<[\]`])/g, '\\$1');

function wrap(text, mark) {
  const [, before, core, after] = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  return core ? `${before}${mark(core)}${after}` : text;
}

function inline(nodes = []) {
  return nodes
    .map((node) => {
      if (node.type === 'hard_break') return '  \n';
      if (node.type !== 'text') return inline(node.content);
      return (node.marks ?? []).reduce((text, mark) => {
        if (mark.type === 'bold') return wrap(text, (core) => `**${core}**`);
        if (mark.type === 'italic') return wrap(text, (core) => `*${core}*`);
        if (mark.type === 'link') return wrap(text, (core) => `[${core}](${mark.attrs.href})`);
        return text;
      }, escapeMarkdown(node.text));
    })
    .join('');
}

// ProseMirror document of the Luma description to Markdown. Headings start at level 3, below the page title.
function blocks(nodes = [], indent = '') {
  return nodes.flatMap((node) => {
    switch (node.type) {
      case 'paragraph':
        // Two hard breaks in a row are a paragraph break.
        return [indent + inline(node.content).replace(/( {2}\n\s*){2,}/g, '\n\n').trim()];
      case 'heading': {
        const text = inline(node.content).trim();
        return text ? [`### ${text}`] : [];
      }
      case 'horizontal_rule':
        return ['---'];
      case 'bullet_list':
        return node.content.map((item) => {
          const [first, ...rest] = blocks(item.content, `${indent}  `);
          return `${indent}- ${first.trimStart()}${rest.map((block) => `\n\n${block}`).join('')}`;
        });
      default:
        return [indent + inline(node.content).trim()];
    }
  });
}

function markdownOf(description) {
  const all = blocks(description?.content).filter((block) => block.trim());
  while (all.at(-1) === '---') all.pop();
  return all.reduce((out, block, index) => {
    const joinsList = block.startsWith('- ') && all[index - 1]?.startsWith('- ');
    return out + (index === 0 ? '' : joinsList ? '\n' : '\n\n') + block;
  }, '');
}

// A past event shows the day and the name of the venue. The time and the street address are not needed.
const when = (event) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: event.timezone }).format(
    new Date(event.start_at),
  );

const where = (event) => {
  const geo = event.geo_address_info;
  return event.location_type === 'online' || !geo ? 'Online' : (geo.address ?? geo.sublocality ?? geo.city);
};

const dayOf = (event) =>
  new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: event.timezone }).format(new Date(event.start_at));

const slugify = (text) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');

async function saveCover(url, id) {
  if (!url) return undefined;
  try {
    const response = await request(url);
    const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[
      response.headers.get('content-type')?.split(';')[0] ?? ''
    ];
    if (!extension) return undefined;
    const name = `luma-${id}.${extension}`;
    writeFileSync(join(IMAGES_DIR, name), Buffer.from(await response.arrayBuffer()));
    return `/images/${name}`;
  } catch (error) {
    console.log(`  no cover image: ${error.message}`);
    return undefined;
  }
}

// ---- Run ---------------------------------------------------------------------------------------------------

const now = Date.now();
const candidates = oneOffEvents(parseFeed(await (await request(FEED_URL)).text()))
  .filter(({ start }) => start.getTime() < now && start.getUTCFullYear() * 100 + start.getUTCMonth() + 1 > newestRecap)
  .filter(({ url }) => !existingKeys.has(`luma-${url.split('/').pop()}`))
  .sort((a, b) => a.start - b.start);

console.log(`${candidates.length} new event${candidates.length === 1 ? '' : 's'}.`);
const created = [];

for (const { title, url } of candidates) {
  if (dry) {
    console.log(`- ${title} (${url})`);
    continue;
  }
  const id = url.split('/').pop();
  console.log(`- ${title}`);
  await sleep(PAUSE_MS);
  const { event, hosts, description } = await readEventPage(url);
  await sleep(PAUSE_MS);
  const cover = await saveCover(event.cover_url, id);

  const date = dayOf(event);
  let file = join(EVENTS_DIR, `${slugify(title)}-${date.slice(0, 4)}.md`);
  if (markdownFiles(EVENTS_DIR).includes(file)) file = file.replace(/\.md$/, `-${id}.md`);

  const details = [`- **Date:** ${when(event)}`, `- **Place:** ${where(event)}`];
  if (hosts.length) details.push(`- **Host:** ${hosts.join(', ')}`);
  // The image beside the text, as on the recap pages.
  const quote = (markdown) =>
    markdown
      .split('\n')
      .map((line) => (line ? `> ${line}` : '>'))
      .join('\n');
  const announcement = markdownOf(description);
  const text = [details.join('\n'), announcement && 'A look back at the invitation:', announcement && quote(announcement)]
    .filter(Boolean)
    .join('\n\n');
  const column = (start, span, content) => `<div class="col" style="--start: ${start}; --span: ${span}">\n\n${content}\n\n</div>`;
  const row = cover ? `<div class="cols">\n\n${column(1, 5, `![](${cover})`)}\n\n${column(6, 7, text)}\n\n</div>` : text;
  const body = `# ${event.name}\n\n${row}`;
  mkdirSync(EVENTS_DIR, { recursive: true });
  writeFileSync(file, `---\ntitle: ${JSON.stringify(event.name)}\nkey: "luma-${id}"\ndate: "${date}"\n---\n\n${body}\n`);
  created.push(relative(ROOT, file));
}

if (!dry) {
  writeFileSync(SYNC_FILE, `${JSON.stringify({ syncedAt: new Date().toISOString().slice(0, 10) }, null, 2)}\n`);
  console.log(created.length ? `\nCreated:\n${created.map((file) => `  ${file}`).join('\n')}` : '\nNothing to import.');
}
