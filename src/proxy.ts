import { getToken } from "next-auth/jwt"
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { sessionCookie } from '@/lib/auth-cookie'
import { getServerSecret } from '@/lib/auth-secret'

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/')

  // Admin changes (server actions are POSTs) must come from this site. Next.js already compares Origin with
  // Host; this also refuses requests the browser marks as cross-site, and mismatched Origins, up front.
  if (isAdmin && !['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    const site = request.headers.get('sec-fetch-site')
    const origin = request.headers.get('origin')
    const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
    let originHost: string | null = null
    try { originHost = origin ? new URL(origin).host : null } catch { originHost = 'invalid' }
    if (site === 'cross-site' || (originHost !== null && originHost !== host)) {
      return new NextResponse('Cross-site request refused', { status: 403 })
    }
  }

  // Protect admin routes
  if (isAdmin && pathname !== '/admin/login') {
    const token = await getToken({ req: request, secret: getServerSecret('NEXTAUTH_SECRET'), cookieName: sessionCookie().name })
    
    if (!token || token.role !== 'admin') {
      const url = request.nextUrl.clone()
      url.pathname = '/admin/login'
      // Return to the requested admin page after signing in.
      url.search = `?next=${encodeURIComponent(pathname + request.nextUrl.search)}`
      return NextResponse.redirect(url)
    }
  }

  // Keep login reachable when a signed session's database account is revoked.

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
