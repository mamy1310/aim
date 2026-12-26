import { getTranslations } from 'next-intl/server';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';

import LogoutButton from './LogoutButton';
import { container } from './styles';

export default async function SessionFooter({
  name,
  accountHref,
}: {
  name: string;
  accountHref: string;
}) {
  const t = await getTranslations('dashboard.footer');

  return (
    <Box
      component="footer"
      sx={{ mt: 3, py: 7, borderTop: '1px solid', borderColor: 'dividerSoft' }}
    >
      <Box
        sx={{
          ...container,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 1.5,
          fontSize: '12.5px',
          color: 'text.disabled',
        }}
      >
        <Box data-testid="session-name" component="span">
          {t('copyright')} · {t('signedInAs', { name })}
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2.25 }}>
          <Link
            href={accountHref}
            underline="none"
            sx={{ color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
          >
            {t('account')}
          </Link>
          <LogoutButton />
        </Box>
      </Box>
    </Box>
  );
}
