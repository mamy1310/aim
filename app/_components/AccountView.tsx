import { getTranslations } from 'next-intl/server';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import type { SessionUser } from '@/lib/auth/guards';
import { prisma } from '@/lib/db';

import AccountTabs from './AccountTabs';
import { serif } from './styles';

export default async function AccountView({ user }: { user: SessionUser }) {
  const t = await getTranslations('account');
  const [sessionCount, newsletter] = await Promise.all([
    prisma.session.count({ where: { userId: user.id, expires: { gt: new Date() } } }),
    prisma.newsletterSubscription.findUnique({
      where: { userId: user.id },
      select: { maxLevel: true },
    }),
  ]);

  return (
    <>
      <Box component="section" sx={{ pb: { xs: 3.5, md: 4 } }}>
        <Typography
          component="h1"
          sx={{
            ...serif,
            fontWeight: 500,
            fontSize: 'clamp(2rem, 5vw, 2.625rem)',
            lineHeight: 1.05,
            letterSpacing: '-0.02em',
            mb: 1.5,
          }}
        >
          {t('title')}
        </Typography>
        <Typography sx={{ fontSize: '16.5px', color: 'text.secondary', maxWidth: '56ch' }}>
          {t('subtitle')}
        </Typography>
      </Box>

      <AccountTabs
        user={{ fullName: user.name ?? '', email: user.email, role: user.role }}
        sessionCount={sessionCount}
        maxLevel={newsletter?.maxLevel ?? null}
        hasNewsletter={Boolean(newsletter)}
      />
    </>
  );
}
