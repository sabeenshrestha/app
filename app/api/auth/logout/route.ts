import { NextResponse } from 'next/server'

const COOKIE_NAME = 'photoapp_session'

export async function POST() {
  const res = NextResponse.json({ success: true })
    // Delete the session cookie with matching attributes
    const isProduction = process.env.NODE_ENV === 'production';
    res.cookies.set(COOKIE_NAME, '', {
      httpOnly: true,
      maxAge: 0,
      expires: new Date(0),
      path: '/',
      sameSite: 'lax',
      secure: isProduction,
    })
  return res
}
