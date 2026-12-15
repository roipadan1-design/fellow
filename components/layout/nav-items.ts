import type { LucideIcon } from 'lucide-react'
import { CalendarDays, Users, User } from 'lucide-react'

/**
 * Single source of truth for the app's primary navigation (Task 25: three tabs).
 * TopBarNav (desktop) and MobileNav (bottom tab bar) both read it. `me` shows as a
 * bottom tab on mobile; on desktop TopBar renders it as the avatar on the right.
 * Around, Discover and Hub keep their routes and code but are no longer linked here.
 */
export interface NavItem {
  key: string
  label: string
  href: string
  icon: LucideIcon
  isActive: (pathname: string) => boolean
}

export function getNavItems(isSignedIn: boolean): NavItem[] {
  return [
    {
      key: 'week',
      label: 'This week',
      href: '/',
      icon: CalendarDays,
      isActive: (pathname) => pathname === '/' || pathname.startsWith('/p/'),
    },
    {
      key: 'people',
      label: 'People',
      href: '/people',
      icon: Users,
      isActive: (pathname) => pathname.startsWith('/people') || pathname.startsWith('/a/'),
    },
    {
      key: 'me',
      label: 'Me',
      href: isSignedIn ? '/me' : '/signin?next=/me',
      icon: User,
      isActive: (pathname) => pathname === '/me' || pathname.startsWith('/saved'),
    },
  ]
}
