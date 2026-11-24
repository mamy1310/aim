'use client';

import { useTranslations } from 'next-intl';
import Button from '@mui/material/Button';

import StatusPage from './_components/StatusPage';

export default function ErrorPage({ unstable_retry }: { unstable_retry: () => void }) {
  const t = useTranslations('errors.unexpected');

  return (
    <StatusPage title={t('title')} body={t('body')}>
      <Button variant="contained" onClick={() => unstable_retry()}>
        {t('cta')}
      </Button>
    </StatusPage>
  );
}
