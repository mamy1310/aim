'use client';

import { useTranslations } from 'next-intl';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';

import type { CtaState } from '@/lib/newsletter/state';

import SubscribeForm from '../../_components/SubscribeForm';

export default function NewsletterCta({ state }: { state: CtaState }) {
  const t = useTranslations('newsletter');

  if (state === 'anonymous') {
    return (
      <Button href="/login?suite=/newsletter" variant="contained" size="large">
        {t('loginFirst')}
      </Button>
    );
  }

  if (state === 'unverified') {
    return <Box sx={{ fontSize: '15px', color: 'text.secondary' }}>{t('verifyFirst')}</Box>;
  }

  if (state !== 'none') {
    return (
      <Box
        data-testid={`newsletter-state-${state}`}
        sx={{ fontSize: '15px', color: 'text.secondary' }}
      >
        {t(`stateDetails.${state}`)}
      </Box>
    );
  }

  return <SubscribeForm testId="newsletter-subscribe" size="large" />;
}
