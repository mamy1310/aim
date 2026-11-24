import { formatLongDay, formatter } from '@/lib/i18n/format';

export function displayName(user: { name: string | null; email: string }): string {
  const first = user.name?.trim().split(/\s+/)[0];
  return first || user.email.split('@')[0];
}

export function formatDateLine(date: Date): string {
  const time = formatter.dateTime(date, { hour: '2-digit', minute: '2-digit' });
  return `${formatLongDay(date)} · ${time}`;
}
