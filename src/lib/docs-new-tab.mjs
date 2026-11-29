// Opens links to Google Docs and Google Drive in a new tab. Markdown has no syntax for this.
const HOSTS = new Set(['docs.google.com', 'drive.google.com']);

function isDocsLink(href) {
  try {
    return HOSTS.has(new URL(href).hostname);
  } catch {
    return false;
  }
}

export const docsNewTab = {
  name: 'docs-new-tab',
  element: {
    filter: ['a'],
    visit(node, ctx) {
      if (!isDocsLink(String(node.properties?.href ?? ''))) return;
      ctx.setProperty(node, 'target', '_blank');
      ctx.setProperty(node, 'rel', ['noopener', 'noreferrer']);
    },
  },
};
