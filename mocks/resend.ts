import { json, html, notFound, type Route } from './http';

type Email = { to: string | string[]; subject: string; html: string };
type CapturedEmail = Email & { receivedAt: Date };

const inbox: CapturedEmail[] = [];

export const listEmails = (): readonly CapturedEmail[] => inbox;

function capture(email: Email): { id: string } {
  inbox.push({ ...email, receivedAt: new Date() });
  console.info(`[resend] ${email.to} : ${email.subject}`);
  return { id: `email_mock_${inbox.length}` };
}

export const resendRoutes: Route[] = [
  {
    method: 'POST',
    pattern: /^\/resend\/emails$/,
    handle: ({ body }) => json(capture(JSON.parse(body))),
  },
  {
    method: 'POST',
    pattern: /^\/resend\/emails\/batch$/,
    handle: ({ body }) => json({ data: (JSON.parse(body) as Email[]).map(capture) }),
  },
  {
    method: 'GET',
    pattern: /^\/emails\/(\d+)$/,
    handle({ params: [index] }) {
      const email = inbox[Number(index)];
      return email ? html(email.html) : notFound();
    },
  },
];
