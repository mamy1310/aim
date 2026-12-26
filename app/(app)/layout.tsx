import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';

import TopBar from '../_components/TopBar';
import NavLinks from '../_components/NavLinks';
import SessionFooter from '../_components/SessionFooter';
import ThemeToggle from '../_components/ThemeToggle';
import { serif } from '../_components/styles';
import { requireStudent } from '@/lib/auth/guards';
import { canReceiveNewsletter } from '@/lib/newsletter/recipients';
import { displayName } from '@/lib/user';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('dashboard');
  const tn = await getTranslations('newsletter');
  const user = await requireStudent();
  const receiving = await canReceiveNewsletter(user.id);
  const name = displayName(user);

  const nav = (
    <NavLinks
      items={[
        { label: t('nav.dashboard'), href: '/dashboard' },
        { label: t('nav.courses'), href: '/cours' },
        { label: t('nav.badges'), href: '/dashboard#mes-badges' },
        {
          label: t('nav.newsletter'),
          href: '/dashboard#newsletter',
          dot: receiving ? tn('states.receiving') : undefined,
        },
      ]}
    />
  );

  const actions = (
    <>
      <ThemeToggle />
      <Link
        href="/account"
        aria-label={t('account.open')}
        underline="none"
        sx={{
          height: 36,
          pl: '6px',
          pr: '12px',
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: '999px',
          bgcolor: 'background.paper',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 1,
          fontSize: '13.5px',
          color: 'text.secondary',
          transition: 'border-color .15s, color .15s',
          '&:hover': { borderColor: 'text.disabled', color: 'text.primary' },
        }}
      >
        <Box
          aria-hidden
          sx={{
            ...serif,
            width: 26,
            height: 26,
            borderRadius: '999px',
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '13px',
            fontWeight: 600,
            lineHeight: 1,
          }}
        >
          {name.charAt(0).toUpperCase()}
        </Box>
        {name}
      </Link>
    </>
  );

  return (
    <>
      <TopBar nav={nav} actions={actions} />
      {children}
      <SessionFooter name={name} accountHref="/account" />
    </>
  );
}
