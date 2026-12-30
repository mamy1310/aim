import { afterEach, expect, it, vi } from 'vitest';

import { REPLY_TO, sendBatch, sendEmail } from '@/lib/email/send';
import messages from '@/messages/fr.json';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const message = { to: 'lea@example.test', subject: 'Sujet', html: '<p>Texte</p>', text: 'Texte' };

it.each([
  ['un e-mail', () => sendEmail(message)],
  ['un lot', () => sendBatch([message])],
])('%s porte l’adresse de réponse', async (_, send) => {
  vi.stubEnv('RESEND_API_KEY', 're_test');
  vi.stubEnv('EMAIL_FROM', 'AIm <bonjour@example.test>');
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ data: [] }));
  vi.stubGlobal('fetch', fetchMock);

  await send();

  expect(fetchMock).toHaveBeenCalledOnce();
  const [payload] = [JSON.parse(String(fetchMock.mock.calls[0][1].body))].flat();
  expect(payload).toMatchObject({ reply_to: REPLY_TO, to: message.to });
});

it('l’adresse de réponse est celle des pages légales', () => {
  expect(JSON.stringify(messages)).toContain(`Adresse de contact : ${REPLY_TO}`);
});
