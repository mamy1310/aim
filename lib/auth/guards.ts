import 'server-only';

import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { prisma } from '@/lib/db';
import { SESSION_COOKIE, SESSION_MAX_AGE_MS, newSessionExpiry } from '@/lib/auth/session-cookie';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export type SessionUser = {
  id: string;
  email: string;
  name: string | null;
  role: 'STUDENT' | 'ADMIN';
  emailVerified: Date | null;
};

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const sessionToken = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!sessionToken) return null;

  const session = await prisma.session.findUnique({
    where: { sessionToken },
    select: {
      expires: true,
      user: {
        select: { id: true, email: true, name: true, role: true, emailVerified: true },
      },
    },
  });

  if (!session) return null;

  const remainingMs = session.expires.getTime() - Date.now();
  if (remainingMs < 0) return null;

  // Sliding session (the proxy renews the cookie). One write per day is enough.
  if (remainingMs < SESSION_MAX_AGE_MS - ONE_DAY_MS) {
    await prisma.session.updateMany({
      where: { sessionToken },
      data: { expires: newSessionExpiry() },
    });
  }
  return session.user;
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  return user;
}

export async function getStudent(): Promise<SessionUser | null> {
  const user = await getSessionUser();
  return user?.role === 'STUDENT' ? user : null;
}

export async function requireStudent(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== 'STUDENT') redirect('/admin');
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== 'ADMIN') redirect('/dashboard');
  return user;
}
