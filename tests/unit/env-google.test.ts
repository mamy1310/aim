import { afterEach, expect, it, vi } from 'vitest';

import { env } from '@/lib/env';

afterEach(() => vi.unstubAllEnvs());

it.each([
  ['', '', false],
  ['sgfh', 'secret', false],
  ['123-abc.apps.googleusercontent.com', '', false],
  ['123-abc.apps.googleusercontent.com', 'secret', true],
])('identifiant « %s », secret « %s » : Google actif = %s', (clientId, clientSecret, active) => {
  vi.stubEnv('GOOGLE_CLIENT_ID', clientId);
  vi.stubEnv('GOOGLE_CLIENT_SECRET', clientSecret);

  expect(env.google !== null).toBe(active);
});
