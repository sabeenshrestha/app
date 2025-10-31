import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { jwtVerify } from 'jose'

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key'
const COOKIE_NAME = 'photoapp_session'

const PUBLIC_PATHS = ['/login', '/api/auth/login', '/api/auth/logout', '/favicon.ico']

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl
  if (PUBLIC_PATHS.some(path => pathname.startsWith(path))) {
    return NextResponse.next()
  }
  const token = req.cookies.get(COOKIE_NAME)?.value
  console.log('MIDDLEWARE: Cookie value:', token)
  if (!token) {
    console.log('MIDDLEWARE: No session cookie found, redirecting to /login')
    return NextResponse.redirect(new URL('/login', req.url))
  }
  try {
    // jose expects a Uint8Array secret
    const secret = new TextEncoder().encode(JWT_SECRET)
    await jwtVerify(token, secret)
    console.log('MIDDLEWARE: JWT verified successfully')
    return NextResponse.next()
  } catch (err) {
    console.log('MIDDLEWARE: JWT verification failed:', err)
    return NextResponse.redirect(new URL('/login', req.url))
  }
}

export const config = {
  matcher: [
    '/',
    '/((?!_next|static|favicon.ico|api/auth/login|api/auth/logout|login|mobile-video-optimizer.js).*)',
  ],
}
