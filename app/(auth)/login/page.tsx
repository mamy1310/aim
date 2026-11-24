import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { safeNextPath } from '@/lib/auth/next-path';
import { env } from '@/lib/env';

import AuthHead from '../_components/AuthHead';
import LoginForm from './LoginForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth.meta.login');
  return { title: t('title'), description: t('description') };
}

type Props = { searchParams: Promise<{ suite?: string | string[] }> };

export default async function LoginPage({ searchParams }: Props) {
  const t = await getTranslations('auth.login');
  const { suite } = await searchParams;

  return (
    <>
      <AuthHead route="/login" title={t('title')} subtitle={t('subtitle')} />
      <LoginForm googleEnabled={env.google !== null} nextPath={safeNextPath(suite)} />
    </>
  );
}
