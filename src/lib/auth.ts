import 'server-only'

import type { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcrypt'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import { sessionCookie } from '@/lib/auth-cookie'
import { getServerSecret } from '@/lib/auth-secret'
import { createAdminClient } from '@/lib/supabase/admin'

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

/** The visitor's address as reported by the hosting platform (Netlify, then the standard proxy header). */
function clientIp(headers: Record<string, string | string[] | undefined> | undefined): string {
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.split(',')[0]?.trim()
  return first(headers?.['x-nf-client-connection-ip']) || first(headers?.['x-forwarded-for']) || first(headers?.['x-real-ip']) || 'unknown'
}

/**
 * Limits login attempts per (IP + email), per IP and per email (migration 007). Fails closed on errors.
 * A database that has not run migration 007 yet falls back to the older per-email limit.
 */
async function consumeLoginAttempt(supabase: ReturnType<typeof createAdminClient>, emailKey: string, ipKey: string): Promise<boolean> {
  const v2 = await supabase.rpc('consume_login_attempt_v2' as never, { p_email_key: emailKey, p_ip_key: ipKey } as never)
  if (!v2.error) return v2.data === true
  if (v2.error.code !== 'PGRST202' && v2.error.code !== '42883') return false
  const v1 = await supabase.rpc('consume_login_attempt', { p_key: emailKey })
  return !v1.error && v1.data === true
}

const DUMMY_PASSWORD_HASH = '$2b$12$84cShtbxGbEC81wG5TRl0eNGROGgO.lM927PfK0fbpjJmDgQrLf5q'

export const authOptions: NextAuthOptions = {
  secret: getServerSecret('NEXTAUTH_SECRET'),
  providers: [
    CredentialsProvider({
      name: 'Admin credentials',
      credentials: {
        email: { label: 'Email', type: 'email', autocomplete: 'username' },
        password: { label: 'Password', type: 'password', autocomplete: 'current-password' },
      },
      async authorize(credentials, req) {
        const email = credentials?.email?.trim().toLowerCase()
        const password = credentials?.password
        if (!email || !z.email().safeParse(email).success || !password || Buffer.byteLength(password, 'utf8') > 72) return null

        const supabase = createAdminClient()
        const emailKey = sha256(email)
        const ipKey = sha256(clientIp(req?.headers))
        if (!(await consumeLoginAttempt(supabase, emailKey, ipKey))) return null
        const { data: admin } = await supabase
          .from('admins')
          .select('id,email,role,password_hash')
          .eq('email', email)
          .maybeSingle()

        const hash = admin?.password_hash ?? DUMMY_PASSWORD_HASH
        const validPassword = await bcrypt.compare(password, hash)
        if (!admin || admin.role !== 'admin' || !admin.password_hash || !validPassword) return null

        // A successful login does not count against the limits.
        await supabase.rpc('clear_login_attempts' as never, { p_email_key: emailKey, p_ip_key: ipKey } as never).then(() => undefined, () => undefined)
        return { id: admin.id, email: admin.email, role: 'admin', credentialVersion: createHash('sha256').update(admin.password_hash).digest('hex') }
      },
    }),
  ],
  session: {
    strategy: 'jwt',
    maxAge: 8 * 60 * 60,
  },
  jwt: {
    maxAge: 8 * 60 * 60,
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.role = user.role
        token.credentialVersion = user.credentialVersion
        token.loginAt = Math.floor(Date.now() / 1000)
      }
      if (!token.loginAt || Date.now() / 1000 - token.loginAt >= 8 * 60 * 60) return { ...token, role: null }
      return token
    },
    async session({ session, token }) {
      session.user.id = token.id ?? ''
      session.user.role = token.role === 'admin' ? 'admin' : null
      session.user.credentialVersion = token.credentialVersion
      session.user.loginAt = token.loginAt
      return session
    },
    async redirect({ url, baseUrl }) {
      if (url.startsWith('/')) return `${baseUrl}${url}`
      try {
        const candidate = new URL(url)
        if (candidate.origin === baseUrl) return url
      } catch {
        // Ignore malformed redirect targets.
      }
      return `${baseUrl}/admin`
    },
  },
  events: {
    // Signing out revokes every session issued until now (migration 009), not just this browser's cookie.
    async signOut({ token }) {
      if (!token?.id) return
      await createAdminClient().from('admins').update({ sessions_valid_after: new Date().toISOString() } as never).eq('id', token.id).then(() => undefined, () => undefined)
    },
  },
  pages: {
    signIn: '/admin/login',
    error: '/admin/login',
  },
  cookies: {
    sessionToken: sessionCookie(),
  },
}
