import { renderEmail } from '@/lib/email/layout';
import { getEmailTranslations } from '@/lib/i18n/emails';
import { formatLongDay } from '@/lib/i18n/format';
import { env } from '@/lib/env';

export type IssueEmailInput = {
  intro: string;
  date: Date;
  levelLabel: string;
  categoryLabel: string;
  article: {
    titleLocalized: string;
    summary: string;
    example: string;
    sourceName: string;
    sourceUrl: string;
  };
  unsubscribeToken: string;
  // Sent without review: the AI Act (article 50) then requires saying so.
  autoSent: boolean;
};

export function renderIssueEmail(input: IssueEmailInput): { html: string; text: string } {
  const t = getEmailTranslations('issue');
  const { article } = input;

  return renderEmail({
    preheader: article.titleLocalized,
    date: formatLongDay(input.date),
    intro: input.intro.trim(),
    heading: article.titleLocalized,
    tags: [input.levelLabel, input.categoryLabel],
    paragraphs: [
      t(input.autoSent ? 'aiNoticeAuto' : 'aiNotice'),
      article.summary,
      `${t('example')} ${article.example}`,
      `${t('source')} ${article.sourceName}`,
    ],
    cta: { label: t('readOriginal'), url: article.sourceUrl },
    footer: t(input.autoSent ? 'footerAuto' : 'footer'),
    footerLinks: [
      {
        label: t('unsubscribe'),
        url: `${env.siteUrl}/api/newsletter/unsubscribe/${input.unsubscribeToken}`,
      },
      { label: t('legal'), url: `${env.siteUrl}/mentions-legales` },
      { label: t('site'), url: env.siteUrl },
    ],
  });
}
