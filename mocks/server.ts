import { createServer } from 'node:http';
import { text } from 'node:stream/consumers';

import { escapeHtml } from '@/lib/email/layout';

import { MOCKS_URL } from './config';
import { JOBS, cronRoutes, listRuns } from './crons';
import { deepseekRoutes } from './deepseek';
import { button, notFound, page, type MockRequest, type Reply, type Route } from './http';
import { listEmails, resendRoutes } from './resend';
import { rssRoutes } from './rss';
import { stripeRoutes } from './stripe';

const time = (date: Date) => date.toLocaleTimeString('fr-FR');

function dashboard(): Reply {
  const emails = listEmails()
    .map(
      (email, index) =>
        `<tr><td>${time(email.receivedAt)}</td><td>${escapeHtml(String(email.to))}</td><td><a href="/emails/${index}">${escapeHtml(email.subject)}</a></td></tr>`,
    )
    .reverse();
  const runs = listRuns()
    .map((run) => `${time(run.at)} ${run.name} ${run.status} ${run.result}`)
    .reverse();

  return page(
    'Services simulés',
    `<h2>Tâches planifiées (GitHub Actions)</h2>
    ${JOBS.map((name) => button(`/jobs/${name}`, name)).join('')}
    <pre>${escapeHtml(runs.join('\n')) || 'Aucune exécution.'}</pre>
    <h2>E-mails envoyés (Resend)</h2>
    <table>${emails.join('') || '<tr><td>Aucun e-mail.</td></tr>'}</table>`,
  );
}

const routes: Route[] = [
  { method: 'GET', pattern: /^\/$/, handle: dashboard },
  ...cronRoutes,
  ...stripeRoutes,
  ...resendRoutes,
  ...deepseekRoutes,
  ...rssRoutes,
];

async function dispatch(method: string, request: Omit<MockRequest, 'params'>): Promise<Reply> {
  for (const route of routes) {
    const match = route.method === method ? route.pattern.exec(request.path) : null;
    if (match) return route.handle({ ...request, params: match.slice(1) });
  }
  return notFound();
}

const server = createServer(async (request, response) => {
  let reply: Reply;
  try {
    reply = await dispatch(request.method ?? 'GET', {
      path: (request.url ?? '/').split('?')[0],
      headers: request.headers,
      body: await text(request),
    });
  } catch (error) {
    console.error(error);
    reply = { status: 502, body: String(error) };
  }
  response.writeHead(reply.status ?? 200, reply.headers).end(reply.body);
});

server.on('error', (error) => {
  console.error(`[mocks] ${error.message}`);
  process.exit(1);
});

server.listen(Number(new URL(MOCKS_URL).port), 'localhost', () =>
  console.info(`[mocks] services simulés sur ${MOCKS_URL}`),
);
