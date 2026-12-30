'use client';

import { type FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Link from '@mui/material/Link';

import { postJson } from '@/lib/client-action';

export default function SubscribeForm({
  testId,
  size,
}: {
  testId: string;
  size: 'small' | 'large';
}) {
  const t = useTranslations('newsletter');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function subscribe(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError('');
    // The browser only submits the form once the required box is ticked.
    const response = await postJson<{ url?: string }>('/api/stripe/checkout', { waiver: true });
    if (!response.ok || !response.data.url) {
      setPending(false);
      setError(t('error'));
      return;
    }
    window.location.href = response.data.url;
  }

  return (
    <Box
      component="form"
      onSubmit={subscribe}
      sx={{ display: 'grid', gap: 1.5, justifyItems: 'flex-start' }}
    >
      <Box
        component="label"
        sx={{
          display: 'grid',
          gridTemplateColumns: 'auto 1fr',
          gap: 1.25,
          alignItems: 'start',
          cursor: 'pointer',
          maxWidth: 520,
          fontSize: '13.5px',
          color: 'text.secondary',
          lineHeight: 1.45,
        }}
      >
        <Checkbox
          required
          data-testid="checkout-terms"
          size="small"
          disableRipple
          sx={{ p: 0, mt: '1px' }}
        />
        <Box component="span">
          {t.rich('checkoutTerms', {
            link: (chunks) => (
              <Link href="/cgv" sx={{ color: 'text.primary' }}>
                {chunks}
              </Link>
            ),
          })}
        </Box>
      </Box>
      <Button type="submit" data-testid={testId} variant="contained" size={size} disabled={pending}>
        {pending ? t('ctaLoading') : t('cta')}
      </Button>
      <Box role="alert" sx={{ fontSize: '14px', color: 'error.main' }}>
        {error}
      </Box>
    </Box>
  );
}
