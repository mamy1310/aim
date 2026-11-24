import { getTranslations } from 'next-intl/server';
import Button from '@mui/material/Button';

import StatusPage from './_components/StatusPage';

export default async function NotFound() {
  const t = await getTranslations('errors.notFound');

  return (
    <StatusPage title={t('title')} body={t('body')}>
      <Button data-testid="not-found-home" href="/" variant="contained">
        {t('cta')}
      </Button>
    </StatusPage>
  );
}
