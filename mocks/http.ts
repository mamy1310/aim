import type { IncomingHttpHeaders } from 'node:http';

import { escapeHtml } from '@/lib/email/layout';

export type MockRequest = {
  headers: IncomingHttpHeaders;
  body: string;
  path: string;
  params: string[];
};

export type Reply = { status?: number; headers?: Record<string, string>; body?: string };

export type Route = {
  method: 'GET' | 'POST' | 'DELETE';
  pattern: RegExp;
  handle: (request: MockRequest) => Reply | Promise<Reply>;
};

export const json = (value: unknown, status = 200): Reply => ({
  status,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(value),
});

export const redirect = (location: string): Reply => ({ status: 303, headers: { location } });

export const notFound = (): Reply => ({ status: 404, body: 'Introuvable' });

export const html = (body: string): Reply => ({
  headers: { 'content-type': 'text/html; charset=utf-8' },
  body,
});

export const button = (action: string, label: string): string =>
  `<form method="post" action="${escapeHtml(action)}"><button>${escapeHtml(label)}</button></form>`;

export function page(title: string, content: string): Reply {
  return html(`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${escapeHtml(title)}</title><style>
:root{color-scheme:light dark}
body{max-width:760px;margin:40px auto;padding:0 20px;font:16px/1.5 system-ui,sans-serif}
.note{padding:8px 12px;border:1px dashed;border-radius:8px;font-size:14px}
form{display:inline-block;margin:0 8px 8px 0}
button{padding:10px 16px;border:1px solid;border-radius:8px;font:inherit;cursor:pointer}
table{width:100%;border-collapse:collapse}td,th{padding:8px;border-bottom:1px solid #8884;text-align:left}
pre{overflow:auto;padding:12px;border:1px solid #8884;border-radius:8px;font-size:13px}
</style></head><body><h1>${escapeHtml(title)}</h1>
<p class="note">Simulateur local : aucun service réel n'est contacté.</p>
${content}</body></html>`);
}
