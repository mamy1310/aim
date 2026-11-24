import { escapeHtml } from '@/lib/email/layout';

import { ARTICLES, articlePath, findArticle } from './articles';
import { MOCKS_URL } from './config';
import { notFound, page, type Route } from './http';

const ONE_HOUR_MS = 60 * 60 * 1000;

function feed(feedUrl: string): string {
  const now = Date.now();
  const day = new Date(now).toISOString().slice(0, 10);

  const items = ARTICLES.map((article, index) => ({
    article,
    publishedAt: new Date(now - (index + 1) * ONE_HOUR_MS),
  }))
    .filter(({ article }) => article.feedUrl === feedUrl)
    .map(
      ({ article, publishedAt }) => `<item>
<title>${escapeHtml(article.title)}</title>
<link>${escapeHtml(MOCKS_URL + articlePath(article, day))}</link>
<pubDate>${publishedAt.toUTCString()}</pubDate>
<description>${escapeHtml(article.content)}</description>
</item>`,
    );

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>${escapeHtml(feedUrl)}</title>${items.join('')}</channel></rss>`;
}

export const rssRoutes: Route[] = [
  {
    method: 'GET',
    pattern: /^\/rss\/(https?:\/\/.+)$/,
    handle: ({ params: [feedUrl] }) => ({
      headers: { 'content-type': 'application/rss+xml' },
      body: feed(feedUrl),
    }),
  },
  {
    method: 'GET',
    pattern: /^\/articles\/.+$/,
    handle({ path }) {
      const article = findArticle(path);
      if (!article) return notFound();
      return page(article.title, `<p>Article fictif.</p>${article.content}`);
    },
  },
];
