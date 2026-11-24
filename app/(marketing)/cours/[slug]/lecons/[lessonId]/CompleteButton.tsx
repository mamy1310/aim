'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';

import { postJson } from '@/lib/client-action';

export default function CompleteButton({
  lessonId,
  completed,
  state,
}: {
  lessonId: string;
  completed: boolean;
  state: 'ready' | 'anonymous' | 'unverified';
}) {
  const t = useTranslations('courses.lesson');
  const router = useRouter();
  const [done, setDone] = useState(completed);
  const [pending, setPending] = useState(false);

  if (state !== 'ready') {
    return (
      <Box sx={{ fontSize: '14px', color: 'text.secondary' }}>
        {state === 'anonymous' ? t('loginToTrack') : t('verifyToTrack')}
      </Box>
    );
  }

  return (
    <Button
      data-testid={done ? 'lesson-completed' : 'lesson-complete'}
      variant={done ? 'outlined' : 'contained'}
      size="small"
      disabled={done || pending}
      onClick={async () => {
        setPending(true);
        const response = await postJson(`/api/lessons/${lessonId}/complete`);
        setPending(false);
        if (!response.ok) return;
        setDone(true);
        router.refresh();
      }}
    >
      {done ? t('marked') : t('markRead')}
    </Button>
  );
}
