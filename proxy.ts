import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { SESSION_COOKIE, newSessionExpiry, sessionCookieOptions } from '@/lib/auth/session-cookie';

const PROTECTED_PATH = /^\/(dashboard|account|admin)(\/|$)/;

export function proxy(request: NextRequest) {
  const sessionToken = request.cookies.get(SESSION_COOKIE)?.value;
  const { pathname } = request.nextUrl;

  // Cookie presence only. Session and role are checked in the server pages.
  if (!sessionToken && PROTECTED_PATH.test(pathname)) {
    const login = new URL('/login', request.url);
    login.searchParams.set('suite', pathname);
    return NextResponse.redirect(login);
  }

  const response = NextResponse.next();

  // Page loads only: a parallel request could overwrite the cookie of a login in progress.
  const isPageLoad =
    request.method === 'GET' && request.headers.get('sec-fetch-dest') === 'document';
  if (sessionToken && isPageLoad) {
    response.cookies.set(SESSION_COOKIE, sessionToken, sessionCookieOptions(newSessionExpiry()));
  }
  return response;
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
