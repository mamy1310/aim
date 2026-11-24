'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { deleteSourceAction, saveSourceAction } from '@/lib/admin/newsletter-actions';
import { runAction } from '@/lib/client-action';

import { ghostSx, mono, serif } from '../../_components/styles';

type Category = 'OFFICIAL' | 'RESEARCH' | 'COMMUNITY';

export type SourceRow = {
  id: string;
  name: string;
  rssUrl: string;
  category: Category;
  enabled: boolean;
  lastFetchedAt: Date | null;
  lastError: string | null;
};

const CATEGORIES: Category[] = ['OFFICIAL', 'RESEARCH', 'COMMUNITY'];
const EMPTY = { name: '', rssUrl: '', category: 'OFFICIAL' as Category };

export default function SourcesManager({ sources }: { sources: SourceRow[] }) {
  const t = useTranslations('admin.newsletter.sources');
  const te = useTranslations('admin.errors');
  const format = useFormatter();
  const router = useRouter();
  const nameField = useRef<HTMLInputElement>(null);

  const [draft, setDraft] = useState(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);

  function report(result: { ok: boolean; error?: string }, success: string) {
    setError(!result.ok);
    setMessage(result.ok ? success : te(result.error ?? 'unexpected'));
    if (result.ok) router.refresh();
    return result.ok;
  }

  function reset() {
    setDraft(EMPTY);
    setEditingId(null);
  }

  async function persist(sourceId: string | null, values: typeof draft & { enabled: boolean }) {
    return report(await runAction(() => saveSourceAction(sourceId, values)), t('saved'));
  }

  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <Box
        sx={{
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: '12px',
          overflow: 'hidden',
          bgcolor: 'background.paper',
        }}
      >
        {sources.map((source, index) => (
          <Box
            key={source.id}
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '1fr auto auto auto' },
              gap: 1.5,
              alignItems: 'center',
              p: '12px 16px',
              borderBottom: index < sources.length - 1 ? '1px solid' : 'none',
              borderColor: 'dividerSoft',
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Box sx={{ fontSize: '15px' }}>{source.name}</Box>
              <Box
                sx={{
                  ...mono,
                  fontSize: '10.5px',
                  color: 'text.disabled',
                  textTransform: 'none',
                  wordBreak: 'break-all',
                }}
              >
                {t(`categories.${source.category}`)} · {source.rssUrl}
              </Box>
              <Box
                sx={{ fontSize: '12px', color: source.lastError ? 'error.main' : 'text.disabled' }}
              >
                {source.lastError
                  ? `${t('error')} : ${source.lastError}`
                  : `${t('lastFetch')} : ${
                      source.lastFetchedAt
                        ? format.dateTime(source.lastFetchedAt, {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })
                        : t('never')
                    }`}
              </Box>
            </Box>
            <FormControlLabel
              control={
                <Checkbox
                  checked={source.enabled}
                  onChange={(event) =>
                    persist(source.id, {
                      name: source.name,
                      rssUrl: source.rssUrl,
                      category: source.category,
                      enabled: event.target.checked,
                    })
                  }
                />
              }
              label={t('enabled')}
            />
            <Button
              size="small"
              variant="outlined"
              sx={ghostSx}
              onClick={() => {
                setEditingId(source.id);
                setDraft({
                  name: source.name,
                  rssUrl: source.rssUrl,
                  category: source.category,
                });
                setMessage('');
                nameField.current?.focus();
              }}
            >
              {t('edit')}
            </Button>
            <Button
              size="small"
              variant="outlined"
              sx={{ ...ghostSx, color: 'error.main', borderColor: 'error.main' }}
              onClick={async () => {
                if (!window.confirm(t('deleteConfirm'))) return;
                if (report(await runAction(() => deleteSourceAction(source.id)), t('deleted'))) {
                  if (editingId === source.id) reset();
                }
              }}
            >
              {t('delete')}
            </Button>
          </Box>
        ))}
      </Box>

      <Box
        component="form"
        aria-labelledby="source-form-title"
        onSubmit={async (event) => {
          event.preventDefault();
          const enabled = sources.find(({ id }) => id === editingId)?.enabled ?? true;
          if (await persist(editingId, { ...draft, enabled })) reset();
        }}
        sx={{ display: 'grid', gap: 2, maxWidth: 560 }}
      >
        <Typography
          id="source-form-title"
          component="h2"
          sx={{ ...serif, fontSize: '20px', fontWeight: 500 }}
        >
          {editingId ? t('editTitle') : t('add')}
        </Typography>
        <TextField
          label={t('name')}
          size="small"
          inputRef={nameField}
          value={draft.name}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          required
        />
        <TextField
          label={t('url')}
          size="small"
          type="url"
          value={draft.rssUrl}
          onChange={(event) => setDraft({ ...draft, rssUrl: event.target.value })}
          required
        />
        <TextField
          label={t('category')}
          size="small"
          select
          value={draft.category}
          onChange={(event) => setDraft({ ...draft, category: event.target.value as Category })}
        >
          {CATEGORIES.map((category) => (
            <MenuItem key={category} value={category}>
              {t(`categories.${category}`)}
            </MenuItem>
          ))}
        </TextField>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <Button type="submit" variant="contained" size="small">
            {editingId ? t('save') : t('add')}
          </Button>
          {editingId ? (
            <Button type="button" variant="outlined" size="small" sx={ghostSx} onClick={reset}>
              {t('cancel')}
            </Button>
          ) : null}
          <Box
            role="status"
            sx={{ fontSize: '14px', color: error ? 'error.main' : 'success.main' }}
          >
            {message}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
