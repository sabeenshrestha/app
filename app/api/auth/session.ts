import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key'
const COOKIE_NAME = 'photoapp_session'

export function getSession() {
  const cookie = cookies().get(COOKIE_NAME)?.value
  if (!cookie) return null
  try {
    const payload = jwt.verify(cookie, JWT_SECRET)
    return payload as { userId: number; username: string }
  } catch {
    return null
  }
}
