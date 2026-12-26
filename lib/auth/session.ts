import 'server-only';

import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';

import { prisma } from '@/lib/db';
import { SESSION_COOKIE, newSessionExpiry, sessionCookieOptions } from '@/lib/auth/session-cookie';

export async function createSession(userId: string): Promise<void> {
  const sessionToken = randomUUID();
  const expires = newSessionExpiry();

  await prisma.user.update({
    where: { id: userId },
    data: { lastLoginAt: new Date(), sessions: { create: { sessionToken, expires } } },
  });

  const store = await cookies();
  store.set(SESSION_COOKIE, sessionToken, sessionCookieOptions(expires));
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const sessionToken = store.get(SESSION_COOKIE)?.value;
  if (sessionToken) {
    await prisma.session.deleteMany({ where: { sessionToken } });
    store.delete(SESSION_COOKIE);
  }
}
