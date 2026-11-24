import { renderEmail } from '@/lib/email/layout';
import { sendEmail } from '@/lib/email/send';
import { getEmailTranslations } from '@/lib/i18n/emails';
import { formatter } from '@/lib/i18n/format';
import { env } from '@/lib/env';

export async function sendCostLimitEmail(spentUsd: number, limitUsd: number): Promise<void> {
  const t = getEmailTranslations('costLimit');

  await sendEmail({
    to: env.adminNotificationEmail,
    subject: t('subject'),
    ...renderEmail({
      preheader: t('preheader'),
      heading: t('heading'),
      paragraphs: [t('body', { spent: spentUsd.toFixed(2), limit: limitUsd.toFixed(2) })],
      cta: { label: t('cta'), url: `${env.siteUrl}/admin/logs` },
      footer: t('footer'),
    }),
  });
}

export async function sendDraftEmail(
  issue: { id: string; subject: string; intendedSendAt: Date },
  articleTitle: string,
): Promise<void> {
  const t = getEmailTranslations('adminDraft');
  const time = formatter.dateTime(issue.intendedSendAt, { dateStyle: 'short', timeStyle: 'short' });

  await sendEmail({
    to: env.adminNotificationEmail,
    subject: `${t('subject')} - ${issue.subject}`,
    ...renderEmail({
      preheader: t('preheader'),
      heading: t('heading'),
      paragraphs: [t('body', { title: articleTitle }), t('autoSend', { time })],
      cta: { label: t('cta'), url: `${env.siteUrl}/admin/newsletter/issues/${issue.id}/edit` },
      footer: t('footer'),
    }),
  });
}
