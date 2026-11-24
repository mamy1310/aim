import { LOCALE } from '@/lib/i18n/format';

type EmailLink = { label: string; url: string };

export type EmailBody = {
  preheader: string;
  date?: string;
  intro?: string;
  heading: string;
  tags?: string[];
  paragraphs: string[];
  cta?: EmailLink;
  footer: string;
  footerLinks?: EmailLink[];
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const paragraphHtml = (value: string) =>
  `<p style="margin:0 0 16px;font-size:15px;line-height:1.55;color:#2b2926">${escapeHtml(value)}</p>`;

const tagHtml = (value: string) =>
  `<span style="display:inline-block;margin:0 6px 0 0;padding:2px 9px;border:1px solid #e7e3dd;border-radius:999px;font-size:12px;color:#6f6a63">${escapeHtml(value)}</span>`;

export function renderEmail(body: EmailBody): { html: string; text: string } {
  const { date, intro, tags = [], cta, footerLinks = [] } = body;

  const dateHtml = date
    ? `<span style="font-weight:400;color:#8b857c"> · ${escapeHtml(date)}</span>`
    : '';
  const tagsHtml =
    tags.length > 0 ? `<p style="margin:0 0 16px">${tags.map(tagHtml).join('')}</p>` : '';
  const ctaHtml = cta
    ? `<p style="margin:0 0 24px"><a href="${escapeHtml(cta.url)}" style="display:inline-block;padding:11px 18px;border-radius:8px;background:#1c1a17;color:#faf9f7;text-decoration:none;font-size:15px">${escapeHtml(cta.label)}</a></p>
       <p style="margin:0 0 24px;font-size:13px;line-height:1.5;color:#6f6a63">${escapeHtml(cta.url)}</p>`
    : '';
  const footerLinksHtml = footerLinks
    .map(
      ({ label, url }) =>
        `<a href="${escapeHtml(url)}" style="color:#6f6a63;text-decoration:underline">${escapeHtml(label)}</a>`,
    )
    .join(' · ');

  const html = `<!doctype html>
<html lang="${LOCALE}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:24px;background:#faf9f7;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif">
<span style="display:none;font-size:0;line-height:0;opacity:0">${escapeHtml(body.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e7e3dd;border-radius:14px">
<tr><td style="padding:28px 28px 8px">
<p style="margin:0 0 20px;font-size:15px;font-weight:600;letter-spacing:-0.01em;color:#1c1a17">AIm${dateHtml}</p>
${intro ? paragraphHtml(intro) : ''}<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;font-weight:600;color:#1c1a17">${escapeHtml(body.heading)}</h1>
${tagsHtml}${body.paragraphs.map(paragraphHtml).join('')}${ctaHtml}
</td></tr>
<tr><td style="padding:0 28px 28px;font-size:12.5px;line-height:1.5;color:#8b857c">
<p style="margin:0;padding-top:16px;border-top:1px solid #e7e3dd">${escapeHtml(body.footer)}</p>
${footerLinksHtml ? `<p style="margin:8px 0 0">${footerLinksHtml}</p>` : ''}
</td></tr></table></td></tr></table></body></html>`;

  const text = [
    ['AIm', date].filter(Boolean).join(' · '),
    '',
    ...(intro ? [intro, ''] : []),
    body.heading,
    ...(tags.length > 0 ? [tags.join(' · ')] : []),
    '',
    ...body.paragraphs,
    ...(cta ? ['', cta.label, cta.url] : []),
    '',
    body.footer,
    ...footerLinks.map(({ label, url }) => `${label} : ${url}`),
  ].join('\n');

  return { html, text };
}
