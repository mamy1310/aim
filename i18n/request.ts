import { getRequestConfig } from 'next-intl/server';

import { LOCALE, TIME_ZONE } from '@/lib/i18n/format';
import messages from '@/messages/fr.json';

export default getRequestConfig(async () => {
  return {
    locale: LOCALE,
    timeZone: TIME_ZONE,
    messages,
  };
});
