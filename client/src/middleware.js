import { NextResponse } from 'next/server';

export function middleware(request) {
  const { pathname } = request.nextUrl;
  const sessionCookie =
    request.cookies.get('better-auth.session_token') ||
    request.cookies.get('__Secure-better-auth.session_token');

  const isAuthenticated = !!sessionCookie;

  // Protect admin, employee, and client routes when no session cookie is present
  if (
    !isAuthenticated &&
    (pathname.startsWith('/admin') ||
      pathname.startsWith('/employee') ||
      pathname.startsWith('/client'))
  ) {
    const url = new URL('/login', request.url);
    url.searchParams.set('from', pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/employee/:path*', '/client/:path*', '/login', '/register'],
};
