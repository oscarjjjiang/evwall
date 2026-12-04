import { Suspense, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { supabase } from '../lib/supabase'
import { useDirectory } from '../lib/session'
import ThemeSwitcher from './ThemeSwitcher'
import { cx, Loading } from './ui'

type NavItem = { to: string; label: string; end?: boolean }
const MAIN_NAV: NavItem[] = [
  { to: '/', label: 'My tasks', end: true },
  { to: '/board', label: 'Board' },
  { to: '/timeline', label: 'Timeline' },
  { to: '/review', label: 'Weekly review' },
  { to: '/hub', label: 'Hub' },
  { to: '/sponsors', label: 'Sponsors' },
]
const ADMIN_NAV: NavItem[] = [
  { to: '/admin/members', label: 'Members' },
  { to: '/admin/settings', label: 'Club settings' },
]

export default function Layout() {
  const { club, me, isAdmin } = useDirectory()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const nav = isAdmin ? [...MAIN_NAV, ...ADMIN_NAV] : MAIN_NAV

  // Close the mobile menu whenever the page changes.
  const [lastPath, setLastPath] = useState(location.pathname)
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname)
    setOpen(false)
  }

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cx(
      'rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap',
      isActive ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100',
    )

  return (
    <div className="min-h-screen bg-slate-50">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:m-2 focus:rounded focus:bg-white focus:p-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-2.5">
          <NavLink to="/" className="flex min-w-0 items-center gap-2">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-slate-900 text-sm font-bold text-white" aria-hidden>
              ⚡
            </span>
            <span className="truncate font-semibold text-slate-900">{club.club_name}</span>
          </NavLink>

          <nav className="hidden flex-1 items-center gap-1 overflow-x-auto lg:flex" aria-label="Main">
            {nav.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={linkClass}>
                {n.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto hidden items-center gap-2 lg:flex">
            <ThemeSwitcher />
            <NavLink to="/account" className="text-sm text-slate-700 hover:underline">
              {me.full_name || me.email}
            </NavLink>
            <button onClick={() => supabase.auth.signOut()} className="rounded-md px-2 py-1 text-sm text-slate-500 hover:bg-slate-100">
              Log out
            </button>
          </div>

          <button
            className="ml-auto rounded-md p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>

        {open && (
          <nav id="mobile-nav" className="border-t border-slate-200 px-4 py-3 lg:hidden" aria-label="Main">
            <div className="grid grid-cols-2 gap-1">
              {nav.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.end} className={linkClass}>
                  {n.label}
                </NavLink>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm">
              <NavLink to="/account" className="text-slate-700">
                {me.full_name || me.email}
              </NavLink>
              <ThemeSwitcher />
              <button onClick={() => supabase.auth.signOut()} className="text-slate-500">
                Log out
              </button>
            </div>
          </nav>
        )}
      </header>

      <main id="main" className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}
