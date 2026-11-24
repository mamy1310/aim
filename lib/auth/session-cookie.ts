export const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const secure = (process.env.AUTH_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? '').startsWith(
  'https://',
);

export const SESSION_COOKIE = secure ? '__Secure-authjs.session-token' : 'authjs.session-token';

export const newSessionExpiry = (): Date => new Date(Date.now() + SESSION_MAX_AGE_MS);

export function sessionCookieOptions(expires: Date) {
  return { httpOnly: true, sameSite: 'lax' as const, secure, path: '/', expires };
}
