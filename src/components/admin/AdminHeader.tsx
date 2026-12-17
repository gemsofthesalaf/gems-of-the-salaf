'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ShieldCheck } from 'lucide-react'
import { AdminLogoutButton } from '@/components/admin/AdminLogoutButton'

const links = [
  ['/admin', 'Overview', 'Counts and recent activity'], ['/admin/quotes', 'Quotes', 'Add, edit and publish sayings'], ['/admin/scholars', 'Scholars', 'Manage the scholars'],
  ['/admin/sources', 'Sources', 'Manage the books sayings come from'], ['/admin/categories', 'Categories', 'Manage the topics'],
  ['/admin/translators', 'Translators', 'Manage the translators'], ['/admin/tags', 'Tags', 'Manage tags and merge duplicates'],
] as const

export function AdminHeader() {
  const pathname = usePathname()
  const login = pathname === '/admin/login'
  return <header className="admin-header">
    <Link href={login ? '/' : '/admin'} className="admin-brand" data-tip={login ? 'Back to the public site' : 'Admin overview'}><ShieldCheck aria-hidden="true" /><span>Gems Admin</span></Link>
    {!login && <nav className="admin-nav" aria-label="Administration">{links.map(([href, label, tip]) => <Link key={href} href={href} data-tip={tip} aria-current={pathname === href ? 'page' : undefined}>{label}</Link>)}</nav>}
    <div className="admin-header-actions"><Link href="/" className="text-link" data-tip="Open the public site">View site</Link>{!login && <AdminLogoutButton />}</div>
  </header>
}
