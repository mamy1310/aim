import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import { PrismaAdapter } from '@auth/prisma-adapter';

import { prisma } from '@/lib/db';
import { SESSION_MAX_AGE_MS } from '@/lib/auth/session-cookie';
import { env } from '@/lib/env';

export const { handlers } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: 'database', maxAge: SESSION_MAX_AGE_MS / 1000, updateAge: 24 * 60 * 60 },
  pages: { signIn: '/login' },
  providers: env.google ? [Google(env.google)] : [],
  events: {
    async signIn({ user }) {
      if (user.id) {
        await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
      }
    },
  },
});
