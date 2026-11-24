'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';

import { resummarizeArticleAction } from '@/lib/admin/newsletter-actions';
import { runAction } from '@/lib/client-action';

import { ghostSx } from '../../_components/styles';

export default function ResummarizeButton({ articleId }: { articleId: string }) {
  const t = useTranslations('admin.newsletter.articles');
  const te = useTranslations('admin.errors');
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; error?: string } | null>(null);

  return (
    <Box sx={{ display: 'grid', gap: 0.5, justifyItems: { md: 'end' } }}>
      <Button
        size="small"
        variant="outlined"
        sx={ghostSx}
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setResult(await runAction(() => resummarizeArticleAction(articleId)));
          setPending(false);
          router.refresh();
        }}
      >
        {t('resummarize')}
      </Button>
      <Box
        role="status"
        sx={{ fontSize: '12.5px', color: result?.ok ? 'success.main' : 'error.main' }}
      >
        {result ? (result.ok ? t('resummarized') : te(result.error ?? 'unexpected')) : null}
      </Box>
    </Box>
  );
}
