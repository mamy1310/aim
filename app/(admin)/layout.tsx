import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';

import { requireAdmin } from '@/lib/auth/guards';
import { displayName } from '@/lib/user';

import NavLinks from '../_components/NavLinks';
import SessionFooter from '../_components/SessionFooter';
import ThemeToggle from '../_components/ThemeToggle';
import TopBar from '../_components/TopBar';
import { container, ghostSx } from '../_components/styles';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireAdmin();
  const t = await getTranslations('admin.nav');

  return (
    <>
      <TopBar
        actions={
          <>
            <Button href="/" variant="outlined" size="small" sx={ghostSx}>
              {t('back')}
            </Button>
            <ThemeToggle />
          </>
        }
      />
      <Box
        component="nav"
        aria-label={t('label')}
        sx={{
          borderBottom: '1px solid',
          borderColor: 'dividerSoft',
          overflowX: 'auto',
          scrollbarWidth: 'none',
        }}
      >
        <Box sx={{ ...container, display: 'flex', gap: 2.5, py: 1.5 }}>
          <NavLinks
            items={[
              { label: t('dashboard'), href: '/admin' },
              { label: t('courses'), href: '/admin/courses' },
              { label: t('issues'), href: '/admin/newsletter/issues' },
              { label: t('articles'), href: '/admin/newsletter/articles' },
              { label: t('sources'), href: '/admin/newsletter/sources' },
              { label: t('users'), href: '/admin/users' },
              { label: t('logs'), href: '/admin/logs' },
              { label: t('account'), href: '/admin/account' },
            ]}
          />
        </Box>
      </Box>
      <Box component="main" sx={{ ...container, py: { xs: 4, md: 6 } }}>
        {children}
      </Box>
      <SessionFooter name={displayName(user)} accountHref="/admin/account" />
    </>
  );
}
