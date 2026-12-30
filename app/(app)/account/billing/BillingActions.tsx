'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';

import { postJson } from '@/lib/client-action';

import { ghostSx } from '../../../_components/styles';
import SubscribeForm from '../../../_components/SubscribeForm';

export default function BillingActions({
  canSubscribe,
  hasCustomer,
}: {
  canSubscribe: boolean;
  hasCustomer: boolean;
}) {
  const t = useTranslations('account.billing');
  const tn = useTranslations('newsletter');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function openPortal() {
    setPending(true);
    setError('');
    const response = await postJson<{ url?: string }>('/api/stripe/portal');

    if (!response.ok || !response.data.url) {
      setPending(false);
      setError(tn('error'));
      return;
    }
    window.location.href = response.data.url;
  }

  return (
    <Box sx={{ display: 'grid', gap: 2, justifyItems: 'flex-start' }}>
      {canSubscribe ? <SubscribeForm testId="billing-subscribe" size="small" /> : null}
      {hasCustomer ? (
        <Button
          data-testid="billing-portal"
          variant="outlined"
          size="small"
          sx={ghostSx}
          disabled={pending}
          onClick={openPortal}
        >
          {t('manage')}
        </Button>
      ) : null}
      <Box sx={{ fontSize: '14px', color: 'error.main' }}>{error}</Box>
    </Box>
  );
}
