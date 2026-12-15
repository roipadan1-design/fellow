'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { getNavItems } from '@/components/layout/nav-items'

interface TopBarNavProps {
  isSignedIn: boolean
}

/**
 * Desktop shell nav: text links, active item underlined. `me` is left out here
 * because TopBar renders it as the avatar on the far right.
 */
export default function TopBarNav({ isSignedIn }: TopBarNavProps) {
  const pathname = usePathname()
  const items = getNavItems(isSignedIn).filter((item) => item.key !== 'me')

  return (
    <nav className="hidden md:flex items-center gap-7 t-body">
      {items.map((item) => {
        const isActive = item.isActive(pathname)
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={`relative py-2 transition-colors ${
              isActive ? 'text-fg' : 'text-fg-soft hover:text-fg'
            }`}
          >
            {item.label}
            <span
              className={`absolute inset-x-0 -bottom-[1px] h-[2px] rounded-full transition-colors ${
                isActive ? 'bg-accent' : 'bg-transparent'
              }`}
              aria-hidden="true"
            />
          </Link>
        )
      })}
    </nav>
  )
}
