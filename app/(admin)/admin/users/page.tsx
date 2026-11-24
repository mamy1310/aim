import Form from 'next/form';
import { getFormatter, getTranslations } from 'next-intl/server';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { requireAdmin } from '@/lib/auth/guards';
import { prisma } from '@/lib/db';
import type { Prisma } from '@/lib/generated/prisma/client';
import { activeSubscriberWhere } from '@/lib/newsletter/recipients';

import { mono, serif } from '../../../_components/styles';

const FILTERS = {
  apprenants: { role: 'STUDENT' },
  admins: { role: 'ADMIN' },
  abonnes: activeSubscriberWhere,
} satisfies Record<string, Prisma.UserWhereInput>;

type Filter = keyof typeof FILTERS;

type Props = { searchParams: Promise<{ q?: string; filtre?: string }> };

export default async function UsersPage({ searchParams }: Props) {
  await requireAdmin();
  const t = await getTranslations('admin.users');
  const format = await getFormatter();
  const { q, filtre } = await searchParams;

  const filter = Object.keys(FILTERS).find((key) => key === filtre) as Filter | undefined;

  const users = await prisma.user.findMany({
    where: {
      ...(filter ? FILTERS[filter] : {}),
      ...(q ? { email: { contains: q, mode: 'insensitive' } } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: { id: true, email: true, name: true, role: true, emailVerified: true, createdAt: true },
  });

  const subscribed = new Set(
    (
      await prisma.user.findMany({
        where: { id: { in: users.map((user) => user.id) }, ...activeSubscriberWhere },
        select: { id: true },
      })
    ).map((user) => user.id),
  );

  const filterHref = (key?: Filter) => {
    const params = new URLSearchParams({ ...(key ? { filtre: key } : {}), ...(q ? { q } : {}) });
    return params.size ? `/admin/users?${params}` : '/admin/users';
  };

  return (
    <>
      <Typography component="h1" sx={{ ...serif, fontSize: '28px', fontWeight: 500, mb: 3 }}>
        {t('title')}
      </Typography>

      <Form action="/admin/users">
        {filter ? <input type="hidden" name="filtre" value={filter} /> : null}
        <TextField
          name="q"
          type="search"
          label={t('search')}
          size="small"
          fullWidth
          defaultValue={q ?? ''}
          sx={{ mb: 2, maxWidth: 360 }}
        />
      </Form>

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap', fontSize: '14px' }}>
        {([undefined, 'apprenants', 'admins', 'abonnes'] as const).map((key) => (
          <Link
            key={key ?? 'tous'}
            href={filterHref(key)}
            underline="none"
            aria-current={filter === key ? 'page' : undefined}
            sx={{ color: filter === key ? 'text.primary' : 'text.secondary' }}
          >
            {t(`filters.${key ?? 'tous'}`)}
          </Link>
        ))}
      </Box>

      {users.length === 0 ? (
        <Typography sx={{ color: 'text.secondary' }}>{t('none')}</Typography>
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
          {users.map((user, index) => (
            <Box
              key={user.id}
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: '1fr auto' },
                gap: { xs: 0.75, md: 1.5 },
                alignItems: 'center',
                p: '12px 16px',
                fontSize: '14px',
                borderBottom: index < users.length - 1 ? '1px solid' : 'none',
                borderColor: 'dividerSoft',
              }}
            >
              <Box sx={{ minWidth: 0, wordBreak: 'break-all' }}>
                {user.email}
                <Box sx={{ ...mono, fontSize: '10.5px', color: 'text.disabled' }}>
                  {[user.name, format.dateTime(user.createdAt, { dateStyle: 'short' })]
                    .filter(Boolean)
                    .join(' · ')}
                </Box>
              </Box>
              <Box
                sx={{
                  ...mono,
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 1.5,
                  fontSize: '10.5px',
                  color: 'text.disabled',
                }}
              >
                <span>{t(`roles.${user.role}`)}</span>
                <Box
                  component="span"
                  sx={{ color: user.emailVerified ? 'success.main' : undefined }}
                >
                  {user.emailVerified ? t('verified') : t('notVerified')}
                </Box>
                <Box
                  component="span"
                  sx={{ color: subscribed.has(user.id) ? 'success.main' : undefined }}
                >
                  {subscribed.has(user.id) ? t('subscribed') : t('notSubscribed')}
                </Box>
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </>
  );
}
