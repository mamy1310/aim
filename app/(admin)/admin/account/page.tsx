import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import Box from '@mui/material/Box';

import { requireAdmin } from '@/lib/auth/guards';

import AccountView from '../../../_components/AccountView';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account.meta');
  return { title: t('title'), description: t('description') };
}

export default async function AdminAccountPage() {
  const user = await requireAdmin();

  return (
    <Box sx={{ maxWidth: 880, mx: 'auto' }}>
      <AccountView user={user} />
    </Box>
  );
}
