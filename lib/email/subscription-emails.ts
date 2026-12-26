import { renderEmail } from '@/lib/email/layout';
import { sendEmail } from '@/lib/email/send';
import { getEmailTranslations } from '@/lib/i18n/emails';
import { env } from '@/lib/env';

export async function sendDoubleOptInEmail(to: string, token: string): Promise<void> {
  const t = getEmailTranslations('newsletterOptIn');

  await sendEmail({
    to,
    subject: t('subject'),
    ...renderEmail({
      preheader: t('preheader'),
      heading: t('heading'),
      paragraphs: [t('body'), t('withdrawal', { url: `${env.siteUrl}/cgv` })],
      cta: { label: t('cta'), url: `${env.siteUrl}/api/newsletter/confirm/${token}` },
      footer: t('footer'),
    }),
  });
}

export async function sendPaymentFailedEmail(to: string): Promise<void> {
  const t = getEmailTranslations('paymentFailed');

  await sendEmail({
    to,
    subject: t('subject'),
    ...renderEmail({
      preheader: t('preheader'),
      heading: t('heading'),
      paragraphs: [t('body')],
      cta: { label: t('cta'), url: `${env.siteUrl}/account/billing` },
      footer: t('footer'),
    }),
  });
}
