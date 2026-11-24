import { createTranslator } from 'next-intl';

import { LOCALE } from '@/lib/i18n/format';
import messages from '@/messages/fr.json';

type EmailNamespace = keyof (typeof messages)['emails'];

export function getEmailTranslations(namespace: EmailNamespace) {
  return createTranslator({ locale: LOCALE, messages, namespace: `emails.${namespace}` });
}
