import { getFormatter, getTranslations } from 'next-intl/server';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';

import { requireAdmin } from '@/lib/auth/guards';
import { prisma } from '@/lib/db';
import { levelKey } from '@/lib/levels';

import { mono, serif } from '../../../../_components/styles';

export default async function IssuesPage() {
  await requireAdmin();
  const t = await getTranslations('admin.newsletter.issues');
  const tc = await getTranslations('common');
  const ts = await getTranslations('admin.newsletter.statuses');
  const format = await getFormatter();

  const issues = await prisma.newsletterIssue.findMany({
    orderBy: { createdAt: 'desc' },
    take: 60,
    include: {
      items: { orderBy: { order: 'asc' }, select: { summary: { select: { level: true } } } },
    },
  });

  return (
    <>
      <Typography component="h1" sx={{ ...serif, fontSize: '28px', fontWeight: 500, mb: 3 }}>
        {t('title')}
      </Typography>

      {issues.length === 0 ? (
        <Typography sx={{ color: 'text.secondary' }}>{t('empty')}</Typography>
      ) : (
        <Box
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: '12px',
            overflow: 'hidden',
            bgcolor: 'background.paper',
          }}
        >
          {issues.map((issue, index) => (
            <Link
              key={issue.id}
              data-testid={`issue-${issue.id}`}
              href={`/admin/newsletter/issues/${issue.id}/edit`}
              underline="none"
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: '1fr auto auto auto' },
                gap: 1.5,
                alignItems: 'center',
                p: '12px 16px',
                color: 'text.primary',
                borderBottom: index < issues.length - 1 ? '1px solid' : 'none',
                borderColor: 'dividerSoft',
                '&:hover': { bgcolor: 'background.sunk' },
              }}
            >
              <Box sx={{ fontSize: '15px' }}>{issue.subject}</Box>
              <Box
                data-testid={`issue-level-${issue.id}`}
                sx={{ ...mono, fontSize: '10.5px', color: 'text.secondary' }}
              >
                {issue.items[0] ? tc(levelKey(issue.items[0].summary.level)) : null}
              </Box>
              <Box sx={{ ...mono, fontSize: '10.5px', color: 'text.disabled' }}>
                {issue.status === 'SENT' && issue.sentAt
                  ? `${t('sentAt')} ${format.dateTime(issue.sentAt, { dateStyle: 'short', timeStyle: 'short' })} · ${t(
                      'recipients',
                      {
                        count: issue.recipientCount ?? 0,
                      },
                    )} · ${issue.autoSent ? t('autoSent') : t('manualSent')}`
                  : `${t('sendAt')} ${format.dateTime(issue.intendedSendAt, { dateStyle: 'short', timeStyle: 'short' })}`}
              </Box>
              <Box
                sx={{
                  ...mono,
                  fontSize: '10.5px',
                  color: issue.status === 'SENT' ? 'success.main' : 'text.disabled',
                }}
              >
                {ts(issue.status)}
              </Box>
            </Link>
          ))}
        </Box>
      )}
    </>
  );
}
