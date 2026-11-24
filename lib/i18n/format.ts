import { createFormatter } from 'next-intl';

export const LOCALE = 'fr';
export const TIME_ZONE = 'Europe/Paris';

export const formatter = createFormatter({ locale: LOCALE, timeZone: TIME_ZONE });

export function formatLongDay(date: Date): string {
  return formatter.dateTime(date, { weekday: 'long', day: 'numeric', month: 'long' });
}
