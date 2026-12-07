import { NextResponse, type NextRequest } from 'next/server';

const buildPath = '/delivery-admin-build';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === '/api/painel/reservas') return NextResponse.next();
  if (pathname === buildPath || pathname.startsWith(`${buildPath}/`)) {
    return new NextResponse(null, { status: 404 });
  }

  const asset = pathname.startsWith('/assets/') || /^\/[\w-]+\.(?:jpg|png|zip)$/.test(pathname);
  const destination = request.nextUrl.clone();
  destination.pathname = `${buildPath}${asset ? pathname : '/index.html'}`;
  const response = NextResponse.rewrite(destination);
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  if (!asset) response.headers.set('Cache-Control', 'no-store');
  return response;
}

export const config = {
  matcher: [
    '/delivery-admin-build/:path*',
    {
      source: '/:path*',
      has: [{ type: 'host', value: 'painel\\.seupaulobuteco\\.com\\.br' }],
    },
  ],
};
