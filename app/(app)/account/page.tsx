import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import Box from '@mui/material/Box';
import Link from '@mui/material/Link';

import { requireStudent } from '@/lib/auth/guards';

import AccountView from '../../_components/AccountView';
import { mono } from '../../_components/styles';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account.meta');
  return { title: t('title'), description: t('description') };
}

export default async function AccountPage() {
  const user = await requireStudent();
  const t = await getTranslations('account');

  return (
    <Box
      component="main"
      sx={{ maxWidth: 880, mx: 'auto', px: { xs: '20px', md: '32px' }, pt: { xs: 7, md: 10 } }}
    >
      <Box
        sx={{
          ...mono,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          fontSize: '11.5px',
          letterSpacing: '0.06em',
          color: 'text.disabled',
          mb: 2.25,
        }}
      >
        <Link
          href="/dashboard"
          underline="none"
          sx={{ color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
        >
          {t('crumb.dashboard')}
        </Link>
        <Box component="span" aria-hidden sx={{ opacity: 0.6 }}>
          /
        </Box>
        <Box component="span">{t('crumb.current')}</Box>
      </Box>

      <AccountView user={user} />
    </Box>
  );
}
