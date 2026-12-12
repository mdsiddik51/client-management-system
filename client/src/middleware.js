import { NextResponse } from 'next/server';

function isSameApiHost(request) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || '';
  if (!apiUrl) return true;
  try {
    return new URL(apiUrl).hostname === request.nextUrl.hostname;
  } catch {
    return true;
  }
}

export function middleware(request) {
  const { pathname } = request.nextUrl;

  // When frontend and backend are deployed on separate origins (e.g. separate *.vercel.app domains),
  // the session cookie is scoped to the backend domain and cannot be read by frontend edge middleware.
  // Role layouts (AdminLayout, EmployeeLayout, ClientLayout) verify sessions directly against the backend.
  if (!isSameApiHost(request)) {
    return NextResponse.next();
  }

  const sessionCookie =
    request.cookies.get('better-auth.session_token') ||
    request.cookies.get('__Secure-better-auth.session_token');

  const isAuthenticated = !!sessionCookie;

  // Protect admin, employee, and client routes when no session cookie is present on same host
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
