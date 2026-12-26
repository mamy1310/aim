import { getFormatter, getTranslations } from 'next-intl/server';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';

import { requireAdmin } from '@/lib/auth/guards';
import { prisma } from '@/lib/db';
import type { Prisma } from '@/lib/generated/prisma/client';

import ResummarizeButton from '../../../_components/ResummarizeButton';
import { ghostSx, mono, serif } from '../../../../_components/styles';

const PAGE_SIZE = 25;

// DRAFT is not stored on the article: it means its summary sits in an issue not sent yet.
const FILTERS = ['PENDING', 'SUMMARIZED', 'DRAFT', 'SKIPPED', 'FAILED'] as const;

const notSent = {
  issue: { status: { not: 'SENT' } },
} satisfies Prisma.NewsletterIssueItemWhereInput;
const inDraft = {
  summary: { items: { some: notSent } },
} satisfies Prisma.NewsletterArticleWhereInput;

function whereFor(
  filter: (typeof FILTERS)[number] | undefined,
): Prisma.NewsletterArticleWhereInput {
  if (!filter) return {};
  if (filter === 'DRAFT') return inDraft;
  if (filter === 'SUMMARIZED') return { status: filter, NOT: inDraft };
  return { status: filter };
}

type Props = { searchParams: Promise<{ statut?: string; page?: string }> };

export default async function ArticlesPage({ searchParams }: Props) {
  await requireAdmin();
  const t = await getTranslations('admin.newsletter.articles');
  const ts = await getTranslations('admin.newsletter.statuses');
  const format = await getFormatter();
  const params = await searchParams;

  const filter = FILTERS.find((candidate) => candidate === params.statut);
  const where = whereFor(filter);

  const pageCount = Math.max(
    Math.ceil((await prisma.newsletterArticle.count({ where })) / PAGE_SIZE),
    1,
  );
  const page = Math.min(Math.max(Math.trunc(Number(params.page)) || 1, 1), pageCount);

  const articles = await prisma.newsletterArticle.findMany({
    where,
    orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: {
      source: { select: { name: true } },
      summary: { select: { items: { where: notSent, select: { id: true } } } },
    },
  });

  const pageHref = (target: number) =>
    `/admin/newsletter/articles?${new URLSearchParams({
      ...(filter ? { statut: filter } : {}),
      page: String(target),
    })}`;

  return (
    <>
      <Typography component="h1" sx={{ ...serif, fontSize: '28px', fontWeight: 500, mb: 2 }}>
        {t('title')}
      </Typography>

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap', fontSize: '14px' }}>
        <Link
          href="/admin/newsletter/articles"
          underline="none"
          sx={{ color: filter ? 'text.secondary' : 'text.primary' }}
        >
          {t('filterAll')}
        </Link>
        {FILTERS.map((candidate) => (
          <Link
            key={candidate}
            href={`/admin/newsletter/articles?statut=${candidate}`}
            underline="none"
            sx={{ color: filter === candidate ? 'text.primary' : 'text.secondary' }}
          >
            {ts(candidate)}
          </Link>
        ))}
      </Box>

      {articles.length === 0 ? (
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
          {articles.map((article, index) => (
            <Box
              key={article.id}
              data-testid="article-row"
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: '1fr auto auto' },
                gap: 1.5,
                alignItems: 'center',
                p: '12px 16px',
                borderBottom: index < articles.length - 1 ? '1px solid' : 'none',
                borderColor: 'dividerSoft',
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Link
                  href={article.sourceUrl}
                  target="_blank"
                  underline="none"
                  sx={{ fontSize: '15px', color: 'text.primary' }}
                >
                  {article.title}
                </Link>
                <Box sx={{ ...mono, fontSize: '10.5px', color: 'text.disabled' }}>
                  {article.source.name} ·{' '}
                  {format.dateTime(article.publishedAt, { dateStyle: 'short' })}
                </Box>
                {article.skipReason ? (
                  <Box sx={{ fontSize: '12.5px', color: 'text.secondary' }}>
                    {t('reason')} : {article.skipReason}
                  </Box>
                ) : null}
              </Box>
              <Box
                sx={{
                  ...mono,
                  fontSize: '10.5px',
                  color: article.status === 'FAILED' ? 'error.main' : 'text.disabled',
                }}
              >
                {ts(article.summary?.items.length ? 'DRAFT' : article.status)}
              </Box>
              {article.status === 'FAILED' || article.status === 'SKIPPED' ? (
                <ResummarizeButton articleId={article.id} />
              ) : (
                <Box />
              )}
            </Box>
          ))}
        </Box>
      )}

      {pageCount > 1 ? (
        <Box
          component="nav"
          aria-label={t('pagination')}
          sx={{ display: 'flex', gap: 1.5, mt: 2, alignItems: 'center', justifyContent: 'center' }}
        >
          <Button
            data-testid="articles-previous"
            size="small"
            variant="outlined"
            sx={ghostSx}
            href={pageHref(page - 1)}
            disabled={page === 1}
          >
            {t('previous')}
          </Button>
          <Box data-testid="articles-page" sx={{ ...mono, fontSize: '10.5px' }}>
            {t('page', { page, pageCount })}
          </Box>
          <Button
            data-testid="articles-next"
            size="small"
            variant="outlined"
            sx={ghostSx}
            href={pageHref(page + 1)}
            disabled={page === pageCount}
          >
            {t('next')}
          </Button>
        </Box>
      ) : null}
    </>
  );
}
