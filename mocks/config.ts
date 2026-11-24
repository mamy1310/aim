import { config } from 'dotenv';

// Same precedence as `next dev`: the first file to define a variable wins.
config({ path: ['.env.local', '.env.development', '.env'], quiet: true });

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variable manquante pour le simulateur : ${name}`);
  return value;
}

export const MOCKS_URL = required('MOCKS_URL');
export const SITE_URL = required('NEXT_PUBLIC_SITE_URL');
export const CRON_SECRET = required('CRON_SECRET');
export const STRIPE_WEBHOOK_SECRET = required('STRIPE_WEBHOOK_SECRET');
export const STRIPE_MOCK_URL = 'http://localhost:12111';
