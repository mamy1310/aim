import { useTranslations } from 'next-intl';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';

import { ArrowUpRightIcon } from './icons';

export default function ArticleBody({
  summary,
  example,
  sourceLabel,
  sourceUrl,
}: {
  summary: string;
  example: string;
  sourceLabel: string;
  sourceUrl: string;
}) {
  const t = useTranslations('newsletter');

  return (
    <>
      <Typography sx={{ fontSize: '14.5px', lineHeight: 1.6, color: 'text.secondary', mb: 2.25 }}>
        {summary}
      </Typography>

      <Box
        sx={{
          borderLeft: '2px solid',
          borderColor: 'secondary.main',
          pl: 1.75,
          py: 0.5,
          mb: 2.25,
        }}
      >
        <Typography
          variant="overline"
          sx={{
            display: 'block',
            color: 'secondary.main',
            letterSpacing: '0.08em',
            fontWeight: 500,
            mb: 0.75,
          }}
        >
          {t('example')}
        </Typography>
        <Typography sx={{ fontSize: '14px', color: 'text.primary', lineHeight: 1.55 }}>
          {example}
        </Typography>
      </Box>

      <Link
        href={sourceUrl}
        target={sourceUrl.startsWith('#') ? undefined : '_blank'}
        underline="none"
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.75,
          fontSize: '13px',
          color: 'text.primary',
          borderBottom: '1px solid',
          borderColor: 'divider',
          pb: '1px',
          overflowWrap: 'anywhere',
          '&:hover': { borderColor: 'text.disabled' },
        }}
      >
        {sourceLabel}
        <Box component="span" sx={{ display: 'inline-flex', fontSize: '12px' }}>
          <ArrowUpRightIcon />
        </Box>
      </Link>
    </>
  );
}
