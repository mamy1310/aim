import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';

import { requireStudent } from '@/lib/auth/guards';
import { getDashboardData } from '@/lib/courses/dashboard';
import { formatLongDay } from '@/lib/i18n/format';
import { listRecentIssues } from '@/lib/newsletter/issues';
import { getNewsletterState } from '@/lib/newsletter/state';
import { displayName, formatDateLine } from '@/lib/user';
import ArticleBody from '../../_components/ArticleBody';
import Disclosure from '../../_components/Disclosure';
import Illustration from '../../_components/Illustration';
import { ArrowRightIcon, CheckIcon, ChevronRightIcon } from '../../_components/icons';
import { levelKey } from '@/lib/levels';

import { container, ghostSx, mono, serif } from '../../_components/styles';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('dashboard.meta');
  return { title: t('title'), description: t('description') };
}

const wrap = container;

const blockSx = {
  borderTop: '1px solid',
  borderColor: 'dividerSoft',
  py: { xs: 4.5, md: 6 },
} as const;

export default async function DashboardPage() {
  const t = await getTranslations('dashboard');
  const user = await requireStudent();
  const tc = await getTranslations('common');
  const format = await getFormatter();
  const tn = await getTranslations('newsletter');
  const te = await getTranslations('emails.issue');
  const tcat = await getTranslations('emails.categories');
  const [{ courses, badges }, newsletterState, recentIssues] = await Promise.all([
    getDashboardData(user.id),
    getNewsletterState(user.id),
    listRecentIssues(user.id),
  ]);
  const canSubscribe = newsletterState === 'none';
  const receiving = newsletterState === 'receiving';

  const stateBadge = (
    <Box
      component="span"
      data-testid={`newsletter-state-${newsletterState}`}
      sx={{
        ...mono,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1,
        fontSize: '11px',
        letterSpacing: '0.06em',
        color: 'text.secondary',
      }}
    >
      <Box
        component="span"
        aria-hidden
        sx={{
          width: 8,
          height: 8,
          borderRadius: '999px',
          bgcolor: receiving ? 'success.main' : 'text.disabled',
          boxShadow: '0 0 0 3px var(--mui-palette-dividerSoft)',
        }}
      />
      {tn(`states.${newsletterState}`)}
    </Box>
  );

  const course = courses[0];
  const actionItems = [
    ...(course
      ? [
          {
            href: course.nextLessonId
              ? `/cours/${course.slug}/lecons/${course.nextLessonId}`
              : `/cours/${course.slug}`,
            title: t('actions.items.resume.title', { course: course.title }),
            hint: t('actions.items.resume.hint', { num: course.nextNum }),
          },
          {
            href: `/cours/${course.slug}/quiz`,
            title: t('actions.items.quiz.title'),
            hint: t('actions.items.quiz.hint'),
          },
        ]
      : [
          {
            href: '/cours',
            title: t('actions.items.discover.title'),
            hint: t('actions.items.discover.hint'),
          },
        ]),
    ...(canSubscribe
      ? [
          {
            href: '/newsletter',
            title: t('actions.items.newsletter.title'),
            hint: t('actions.items.newsletter.hint'),
          },
        ]
      : []),
  ];

  return (
    <Box component="main">
      <Box component="section" sx={{ pt: { xs: 8, md: 11 }, pb: { xs: 3.5, md: 4.5 } }}>
        <Box sx={wrap}>
          <Box
            component="span"
            sx={{
              ...mono,
              display: 'block',
              mb: 1.75,
              fontSize: '0.78rem',
              letterSpacing: '0.02em',
              color: 'text.disabled',
            }}
          >
            {formatDateLine(new Date())}
          </Box>
          <Typography
            component="h1"
            sx={{
              ...serif,
              fontWeight: 500,
              fontSize: 'clamp(2rem, 5.5vw, 2.875rem)',
              lineHeight: 1.05,
              letterSpacing: '-0.02em',
              mb: 2,
            }}
          >
            {t.rich('greeting.hello', {
              name: displayName(user),
              em: (chunks) => (
                <Box
                  component="em"
                  sx={{ fontStyle: 'italic', fontWeight: 500, color: 'text.secondary' }}
                >
                  {chunks}
                </Box>
              ),
            })}
          </Typography>
          <Typography sx={{ fontSize: '17px', color: 'text.secondary', maxWidth: '52ch' }}>
            {course ? t('greeting.orientation') : t('greeting.orientationEmpty')}
          </Typography>
        </Box>
      </Box>

      <Box component="section" id="cours-en-cours" sx={blockSx}>
        <Box sx={wrap}>
          <Box
            component="header"
            sx={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 2,
              mb: 2.5,
              flexWrap: 'wrap',
            }}
          >
            <Typography
              variant="h2"
              component="h2"
              sx={{ fontSize: 'clamp(1.375rem, 3.5vw, 1.625rem)', lineHeight: 1.15 }}
            >
              {t('resume.title')}
            </Typography>
            <Link
              href="/cours"
              underline="none"
              sx={{
                fontSize: '13.5px',
                color: 'text.secondary',
                '&:hover': { color: 'text.primary' },
              }}
            >
              {t('resume.seeAll')} →
            </Link>
          </Box>

          <Box sx={{ display: 'grid', gap: '12px' }}>
            {courses.length === 0 ? (
              <Typography sx={{ fontSize: '15px', color: 'text.secondary' }}>
                {t('resume.empty')}
              </Typography>
            ) : null}
            {courses.map((crs) => (
              <Link
                key={crs.slug}
                href={`/cours/${crs.slug}`}
                underline="none"
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '80px 1fr auto',
                  gap: '18px',
                  alignItems: 'stretch',
                  p: '14px 18px 14px 14px',
                  bgcolor: 'background.paper',
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: '16px',
                  color: 'text.primary',
                  transition: 'border-color .15s, transform .12s, box-shadow .15s',
                  '&:hover': {
                    borderColor: 'text.disabled',
                    transform: 'translateY(-1px)',
                    boxShadow: 2,
                  },
                  '&:hover .dash-arrow': {
                    borderColor: 'text.disabled',
                    color: 'text.primary',
                    transform: 'translateX(2px)',
                  },
                }}
              >
                <Box
                  sx={{
                    position: 'relative',
                    width: 80,
                    height: 80,
                    borderRadius: '10px',
                    overflow: 'hidden',
                    border: '1px solid',
                    borderColor: 'dividerSoft',
                  }}
                >
                  <Illustration variant={crs.ill} />
                </Box>

                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    minWidth: 0,
                    gap: 0.75,
                  }}
                >
                  <Box
                    component="span"
                    sx={{
                      ...mono,
                      fontSize: '10.5px',
                      letterSpacing: '0.06em',
                      color: 'text.disabled',
                    }}
                  >
                    {tc(levelKey(crs.level))}
                  </Box>
                  <Typography
                    component="h3"
                    sx={{ ...serif, fontSize: '19px', fontWeight: 500, lineHeight: 1.2 }}
                  >
                    {crs.title}
                  </Typography>
                  <Box
                    sx={{
                      fontSize: '13.5px',
                      color: 'text.secondary',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {t.rich('resume.next', {
                      num: crs.nextNum,
                      title: crs.nextTitle,
                      b: (chunks) => (
                        <Box component="strong" sx={{ fontWeight: 500, color: 'text.primary' }}>
                          {chunks}
                        </Box>
                      ),
                    })}
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mt: 0.5 }}>
                    <Box
                      sx={{
                        flex: 1,
                        height: '3px',
                        maxWidth: 220,
                        bgcolor: 'dividerSoft',
                        borderRadius: '999px',
                        overflow: 'hidden',
                      }}
                    >
                      <Box
                        sx={{
                          height: '100%',
                          width: `${crs.pct}%`,
                          bgcolor: 'text.primary',
                          borderRadius: '999px',
                        }}
                      />
                    </Box>
                    <Box
                      component="span"
                      sx={{
                        ...mono,
                        fontSize: '11px',
                        letterSpacing: '0.04em',
                        color: 'secondary.main',
                      }}
                    >
                      {t('resume.progress', { pct: crs.pct })}
                    </Box>
                  </Box>
                </Box>

                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    alignSelf: 'center',
                    gap: 1,
                    fontSize: '14px',
                    fontWeight: 500,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Box component="span" sx={{ display: { xs: 'none', md: 'inline' } }}>
                    {t('resume.cta')}
                  </Box>
                  <Box
                    className="dash-arrow"
                    aria-hidden
                    sx={{
                      width: 28,
                      height: 28,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '999px',
                      border: '1px solid',
                      borderColor: 'divider',
                      color: 'text.secondary',
                      fontSize: '14px',
                      transition: 'border-color .15s, color .15s, transform .15s',
                    }}
                  >
                    <ArrowRightIcon />
                  </Box>
                </Box>
              </Link>
            ))}
          </Box>
        </Box>
      </Box>

      <Box component="section" id="mes-badges" sx={blockSx}>
        <Box sx={wrap}>
          <Box
            component="header"
            sx={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 2,
              mb: 2.5,
              flexWrap: 'wrap',
            }}
          >
            <Typography
              variant="h2"
              component="h2"
              sx={{ fontSize: 'clamp(1.375rem, 3.5vw, 1.625rem)' }}
            >
              {t('badges.title')}
            </Typography>
            <Box
              component="span"
              sx={{ ...mono, fontSize: '11.5px', letterSpacing: '0.04em', color: 'text.disabled' }}
            >
              {t('badges.count', { count: badges.length })}
            </Box>
          </Box>

          <Box
            sx={{
              display: 'grid',
              gap: '16px',
              gridTemplateColumns: {
                xs: 'repeat(2, 1fr)',
                sm: 'repeat(3, 1fr)',
                md: 'repeat(4, 1fr)',
                lg: 'repeat(6, 1fr)',
              },
            }}
          >
            {badges.length === 0 ? (
              <Typography sx={{ fontSize: '15px', color: 'text.secondary', gridColumn: '1 / -1' }}>
                {t('badges.empty')}
              </Typography>
            ) : null}
            {badges.map((b) => (
              <Link
                key={b.token}
                href={`/badge/${b.token}`}
                underline="none"
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 1.25,
                  textAlign: 'center',
                  color: 'text.primary',
                  '&:hover .dash-seal': {
                    borderColor: 'text.disabled',
                    transform: 'translateY(-2px)',
                    boxShadow: 2,
                  },
                }}
              >
                <Box
                  className="dash-seal"
                  sx={{
                    position: 'relative',
                    width: '100%',
                    aspectRatio: '1',
                    bgcolor: 'background.paper',
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: '10px',
                    overflow: 'hidden',
                    transition: 'border-color .15s, transform .15s, box-shadow .15s',
                  }}
                >
                  <Box
                    sx={{
                      position: 'absolute',
                      inset: '14%',
                      borderRadius: '6px',
                      overflow: 'hidden',
                    }}
                  >
                    <Illustration variant={b.ill} />
                  </Box>
                  <Box
                    aria-hidden
                    sx={{
                      position: 'absolute',
                      bottom: '6px',
                      right: '6px',
                      width: 16,
                      height: 16,
                      borderRadius: '999px',
                      bgcolor: 'primary.main',
                      color: 'primary.contrastText',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '9px',
                    }}
                  >
                    <CheckIcon strokeWidth={3.5} />
                  </Box>
                </Box>
                <Box
                  component="span"
                  sx={{
                    ...serif,
                    fontSize: '14px',
                    lineHeight: 1.25,
                    letterSpacing: '-0.005em',
                    color: 'text.primary',
                    textWrap: 'balance',
                  }}
                >
                  {b.title}
                </Box>
                <Box
                  component="span"
                  sx={{
                    ...mono,
                    fontSize: '10.5px',
                    letterSpacing: '0.05em',
                    color: 'text.disabled',
                  }}
                >
                  {format.dateTime(b.issuedAt, { month: 'long', year: 'numeric' })}
                </Box>
              </Link>
            ))}
          </Box>
        </Box>
      </Box>

      <Box component="section" id="newsletter" sx={blockSx}>
        <Box sx={wrap}>
          <Box
            component="header"
            sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2.5, flexWrap: 'wrap' }}
          >
            <Typography
              variant="h2"
              component="h2"
              sx={{ fontSize: 'clamp(1.375rem, 3.5vw, 1.625rem)' }}
            >
              {t('newsletter.title')}
            </Typography>
            {receiving ? stateBadge : null}
          </Box>

          {receiving ? (
            <Box data-testid="recent-issues">
              <Typography
                component="h3"
                sx={{ ...serif, fontSize: '19px', fontWeight: 500, mb: 1.5 }}
              >
                {t('newsletter.recentTitle')}
              </Typography>

              {recentIssues.length === 0 ? (
                <Typography sx={{ fontSize: '15px', color: 'text.secondary' }}>
                  {t('newsletter.recentEmpty')}
                </Typography>
              ) : (
                <Box
                  sx={{
                    px: '18px',
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: '16px',
                    bgcolor: 'background.paper',
                  }}
                >
                  {recentIssues.map(({ id, createdAt, intro, summary }) => (
                    <Disclosure
                      key={id}
                      heading="h4"
                      testId={`recent-issue-${id}`}
                      title={
                        <Box component="span" sx={{ display: 'grid', gap: 0.5, minWidth: 0 }}>
                          <Box
                            component="span"
                            sx={{
                              ...mono,
                              fontSize: '10.5px',
                              letterSpacing: '0.06em',
                              color: 'text.disabled',
                            }}
                          >
                            {formatLongDay(createdAt)} · {tc(levelKey(summary.level))} ·{' '}
                            {tcat(summary.category)}
                          </Box>
                          <Box
                            component="span"
                            sx={{ ...serif, fontSize: '17px', fontWeight: 500, lineHeight: 1.3 }}
                          >
                            {summary.titleLocalized}
                          </Box>
                        </Box>
                      }
                    >
                      <Box sx={{ maxWidth: '68ch' }}>
                        {intro ? (
                          <Typography sx={{ fontSize: '14.5px', lineHeight: 1.6, mb: 2.25 }}>
                            {intro}
                          </Typography>
                        ) : null}
                        <ArticleBody
                          summary={summary.summary}
                          example={summary.example}
                          sourceLabel={`${te('readOriginal')} · ${summary.article.source.name}`}
                          sourceUrl={summary.article.sourceUrl}
                        />
                      </Box>
                    </Disclosure>
                  ))}
                </Box>
              )}
            </Box>
          ) : (
            <Box
              component="article"
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr auto' },
                gap: { xs: 2.25, sm: 3.5 },
                alignItems: { sm: 'center' },
                p: '22px 22px 24px',
                bgcolor: 'background.paper',
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: '16px',
              }}
            >
              <Box>
                <Box sx={{ mb: 1.25 }}>{stateBadge}</Box>
                <Typography
                  component="h3"
                  sx={{
                    ...serif,
                    fontSize: '22px',
                    fontWeight: 500,
                    letterSpacing: '-0.01em',
                    mb: 0.75,
                  }}
                >
                  {canSubscribe ? t('newsletter.headline') : t('newsletter.subscribedHeadline')}
                </Typography>
                <Typography
                  sx={{
                    fontSize: '14.5px',
                    color: 'text.secondary',
                    maxWidth: '56ch',
                  }}
                >
                  {canSubscribe ? t('newsletter.body') : tn(`stateDetails.${newsletterState}`)}
                </Typography>
                <Box
                  sx={{
                    mt: 1.25,
                    fontSize: '13px',
                    color: 'text.secondary',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.75,
                    flexWrap: 'wrap',
                  }}
                >
                  <Box component="span">{t('newsletter.price')}</Box>
                  <Box component="span" sx={{ color: 'text.disabled' }}>
                    ·
                  </Box>
                  <Box component="span">{t('newsletter.detail')}</Box>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap' }}>
                {canSubscribe ? (
                  <Button href="/newsletter" variant="contained" size="small">
                    {t('newsletter.subscribe')}
                  </Button>
                ) : null}
                <Button href="/newsletter" variant="outlined" size="small" sx={ghostSx}>
                  {t('newsletter.preview')}
                </Button>
              </Box>
            </Box>
          )}
        </Box>
      </Box>

      <Box component="section" id="prochaines-actions" sx={blockSx}>
        <Box sx={wrap}>
          <Box
            component="header"
            sx={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 2,
              mb: 2.5,
              flexWrap: 'wrap',
            }}
          >
            <Typography
              variant="h2"
              component="h2"
              sx={{ fontSize: 'clamp(1.375rem, 3.5vw, 1.625rem)' }}
            >
              {t('actions.title')}
            </Typography>
            <Box
              component="span"
              sx={{ ...mono, fontSize: '11.5px', letterSpacing: '0.04em', color: 'text.disabled' }}
            >
              {t('actions.subtitle')}
            </Box>
          </Box>

          <Box
            sx={{
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: '16px',
              bgcolor: 'background.paper',
              overflow: 'hidden',
            }}
          >
            {actionItems.map((a, i) => (
              <Link
                key={a.title}
                href={a.href}
                underline="none"
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '26px 1fr 24px',
                  gap: 1.75,
                  alignItems: 'center',
                  p: '16px 18px',
                  color: 'text.primary',
                  borderBottom: '1px solid',
                  borderColor: 'dividerSoft',
                  '&:last-of-type': { borderBottom: 'none' },
                  transition: 'background-color .15s',
                  '&:hover': { bgcolor: 'background.sunk' },
                  '&:hover .dash-chev': { color: 'text.primary', transform: 'translateX(2px)' },
                }}
              >
                <Box
                  component="span"
                  sx={{
                    ...mono,
                    fontSize: '11px',
                    letterSpacing: '0.05em',
                    color: 'text.disabled',
                  }}
                >
                  {String(i + 1).padStart(2, '0')}
                </Box>
                <Box sx={{ display: 'grid', gap: '2px', minWidth: 0 }}>
                  <Box
                    component="span"
                    sx={{ fontSize: '15px', fontWeight: 500, color: 'text.primary' }}
                  >
                    {a.title}
                  </Box>
                  <Box component="span" sx={{ fontSize: '13px', color: 'text.secondary' }}>
                    {a.hint}
                  </Box>
                </Box>
                <Box
                  className="dash-chev"
                  aria-hidden
                  sx={{
                    display: 'inline-flex',
                    color: 'text.disabled',
                    fontSize: '16px',
                    transition: 'color .15s, transform .15s',
                  }}
                >
                  <ChevronRightIcon />
                </Box>
              </Link>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
