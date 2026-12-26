'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';

import { postJson } from '@/lib/client-action';
import type { CtaState } from '@/lib/newsletter/state';

export default function NewsletterCta({ state }: { state: CtaState }) {
  const t = useTranslations('newsletter');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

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

  return (
    <Box sx={{ display: 'grid', gap: 1, justifyItems: 'flex-start' }}>
      <Button
        data-testid="newsletter-subscribe"
        variant="contained"
        size="large"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError('');
          const response = await postJson<{ url?: string }>('/api/stripe/checkout');
          if (!response.ok || !response.data.url) {
            setPending(false);
            setError(t('error'));
            return;
          }
          window.location.href = response.data.url;
        }}
      >
        {pending ? t('ctaLoading') : t('cta')}
      </Button>
      <Box sx={{ fontSize: '14px', color: 'error.main' }}>{error}</Box>
    </Box>
  );
}
