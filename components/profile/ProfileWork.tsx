import Link from 'next/link'
import Avatar from '@/components/ui/Avatar'
import Badge, { type BadgeTone } from '@/components/ui/Badge'
import type { CreditPerson, RepertoireItem } from '@/lib/types'

export interface ProfileProduction {
  credit_id: string
  production_id: string
  title: string
  year: number | null
  role: string
  badge: { label: string; tone: BadgeTone }
}

export interface Colleague extends CreditPerson {
  production_count: number
}

export interface ProfileWorkData {
  productions: ProfileProduction[]
  repertoire: RepertoireItem[]
  workedWith: Colleague[]
}

const REPERTOIRE_GROUPS = [
  { status: 'active', label: 'Active' },
  { status: 'touring_ready', label: 'Ready to tour' },
  { status: 'retired', label: 'Past' },
  { status: 'desired', label: 'Wants to do' },
] as const

/** Productions by year, repertoire and colleagues on the public page. Empty parts are left out. */
export default function ProfileWork({ productions, repertoire, workedWith }: ProfileWorkData) {
  const years = new Map<string, ProfileProduction[]>()
  for (const p of [...productions].sort((a, b) => (b.year ?? 0) - (a.year ?? 0))) {
    const key = p.year ? String(p.year) : 'Undated'
    years.set(key, [...(years.get(key) ?? []), p])
  }

  return (
    <>
      {years.size > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="t-label">Productions</h2>
          {Array.from(years, ([year, list]) => (
            <div key={year} className="flex flex-col">
              <h3 className="t-num t-body text-muted">{year}</h3>
              {list.map((p) => (
                <div key={p.credit_id} className="py-3 border-b border-line flex items-center justify-between gap-3">
                  <div className="flex flex-col min-w-0">
                    <Link href={`/p/${p.production_id}`} className="t-row text-fg hover:underline">
                      {p.title}
                    </Link>
                    <span className="t-meta">{p.role}</span>
                  </div>
                  <Badge tone={p.badge.tone}>{p.badge.label}</Badge>
                </div>
              ))}
            </div>
          ))}
        </section>
      )}

      {repertoire.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="t-label">Repertoire</h2>
          {REPERTOIRE_GROUPS.map((group) => {
            const items = repertoire.filter((i) => i.status === group.status)
            if (items.length === 0) return null
            return (
              <div key={group.status} className="flex flex-col">
                <h3 className="t-meta">{group.label}</h3>
                {items.map((i) => (
                  <div key={i.id} className="py-3 border-b border-line flex flex-col">
                    <span className="t-row text-fg">{i.title}</span>
                    <span className="t-meta">
                      {[
                        i.author_text,
                        i.role_text,
                        i.duration_min ? `${i.duration_min} min` : null,
                        i.cast_size ? `${i.cast_size} on stage` : null,
                        i.tech_notes,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                ))}
              </div>
            )
          })}
        </section>
      )}

      {workedWith.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="t-label">Worked with</h2>
          <div className="flex flex-wrap gap-3">
            {workedWith.map((c) => (
              <Link key={c.handle} href={`/a/${c.handle}`} className="flex items-center gap-2 hover:opacity-80">
                <Avatar src={c.avatar_url} name={c.full_name} size={32} />
                <span className="t-body text-fg">{c.full_name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
