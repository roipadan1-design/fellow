import Link from 'next/link'
import BoardCard from '@/components/board/BoardCard'
import Button from '@/components/ui/Button'
import Chip from '@/components/ui/Chip'
import { createClient } from '@/lib/supabase/server'
import { must } from '@/lib/supabase/must'
import { creditRoles, PUBLIC_CREDIT_STATUSES } from '@/lib/credits'
import { vocabLabel } from '@/lib/labels'
import { addDays, formatRange, isIsoDate, todayIn, weekStart } from '@/lib/week'
import type { CreditPerson, VocabEntry, WeekBoardRow } from '@/lib/types'

interface PageProps {
  searchParams: Promise<{ week?: string; discipline?: string; city?: string }>
}

interface CreditJoinRow {
  production_id: string
  person: CreditPerson | null
}

export default async function ThisWeekPage({ searchParams }: PageProps) {
  const params = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Cities and labels come from the database (AGENTS.md rule 4).
  const [{ data: marketsData }, { data: vocabData }] = await Promise.all([
    supabase
      .from('markets')
      .select('slug, display_name, timezone')
      .eq('is_active', true)
      .order('display_name', { ascending: true })
      .then((r) => must(r, 'markets')),
    supabase.from('vocab').select('*').order('sort_order', { ascending: true }).then((r) => must(r, 'vocab')),
  ])
  const markets = (marketsData || []) as { slug: string; display_name: string; timezone: string }[]
  const vocab = (vocabData || []) as VocabEntry[]
  const city = markets.find((m) => m.slug === params.city)?.slug
  const clock = markets.find((m) => m.slug === city) ?? markets[0]

  const today = clock ? todayIn(clock.timezone) : new Date().toISOString().slice(0, 10)
  const start = weekStart(isIsoDate(params.week) ? params.week : today)
  const end = addDays(start, 6)
  const thisWeek = start === weekStart(today)

  let query = supabase
    .from('week_board')
    .select('*')
    .lte('date', end)
    .or(`end_date.gte.${start},and(end_date.is.null,date.gte.${start})`)
    .order('date', { ascending: true })
    .order('time', { ascending: true })
  if (city) query = query.eq('market', city)
  if (process.env.NEXT_PUBLIC_SHOW_DEMO === 'false') query = query.or('is_demo.eq.false,is_demo.is.null')

  const { data: boardData } = must(await query, 'week_board')
  const all = (boardData || []) as WeekBoardRow[]

  const discipline = params.discipline
  const rows = discipline ? all.filter((r) => r.disciplines.includes(discipline)) : all
  const present = new Set(all.flatMap((r) => r.disciplines))
  if (discipline) present.add(discipline)
  const disciplineChips = vocab.filter((v) => v.category === 'discipline' && present.has(v.value))

  const productionIds = rows.map((r) => r.production_id).filter((id): id is string => Boolean(id))
  const people = new Map<string, CreditPerson[]>()
  const mine = new Set<string>()
  let userDisciplines: string[] = []

  if (productionIds.length > 0) {
    const { data: creditData } = must(
      await supabase
        .from('credits')
        .select(
          'production_id, person:profiles!credits_profile_id_fkey!inner(handle, full_name, avatar_url, is_public)',
        )
        .in('production_id', productionIds)
        .in('status', PUBLIC_CREDIT_STATUSES)
        .eq('is_public', true)
        .eq('person.is_public', true)
        .order('created_at', { ascending: true }),
      'credits',
    )
    for (const c of (creditData || []) as unknown as CreditJoinRow[]) {
      if (!c.person) continue
      const list = people.get(c.production_id) ?? []
      if (!list.some((p) => p.handle === c.person?.handle)) list.push(c.person)
      people.set(c.production_id, list)
    }
  }

  if (user) {
    const [{ data: profile }, { data: own }] = await Promise.all([
      supabase.from('profiles').select('disciplines').eq('id', user.id).maybeSingle().then((r) => must(r, 'profiles')),
      supabase
        .from('credits')
        .select('production_id')
        .eq('profile_id', user.id)
        .neq('status', 'declined')
        .then((r) => must(r, 'credits')),
    ])
    userDisciplines = (profile?.disciplines as string[] | null) ?? []
    for (const c of own || []) mine.add(c.production_id as string)
  }

  function url(next: { week?: string; discipline?: string | null; city?: string | null }) {
    const q = new URLSearchParams()
    const week = next.week ?? (thisWeek ? '' : start)
    const d = next.discipline === undefined ? discipline : next.discipline
    const c = next.city === undefined ? city : next.city
    if (week) q.set('week', week)
    if (d) q.set('discipline', d)
    if (c) q.set('city', c)
    const s = q.toString()
    return s ? `/?${s}` : '/'
  }

  const roles = creditRoles(vocab)

  return (
    <div className="container-reading py-6 md:py-10 flex flex-col gap-5">
      {!user && (
        <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="t-body text-fg">See what is on this week and put your name on the work you are part of.</p>
          <Button href="/signup" size="sm">
            Sign up
          </Button>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <h1 className="t-title text-fg">{thisWeek ? 'This week' : 'Week'}</h1>
        <div className="flex items-center justify-between gap-3">
          <Link href={url({ week: addDays(start, -7) })} className="t-body text-fg-soft hover:text-fg">
            ← Previous
          </Link>
          <p className="t-meta">{formatRange(start, end, true)}</p>
          <Link href={url({ week: addDays(start, 7) })} className="t-body text-fg-soft hover:text-fg">
            Next →
          </Link>
        </div>
      </div>

      {markets.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {markets.map((m) => (
            <Chip key={m.slug} active={city === m.slug} href={url({ city: city === m.slug ? null : m.slug })}>
              {m.display_name}
            </Chip>
          ))}
        </div>
      )}

      {disciplineChips.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {disciplineChips.map((d) => (
            <Chip
              key={d.value}
              active={discipline === d.value}
              href={url({ discipline: discipline === d.value ? null : d.value })}
            >
              {d.label}
            </Chip>
          ))}
        </div>
      )}

      {rows.length === 0 ? (
        <div className="card p-5 flex flex-col gap-2">
          <p className="t-body text-fg">
            {discipline || city ? 'Nothing is listed for this filter this week.' : 'Nothing is listed for this week yet.'}
          </p>
          {user && (
            <p className="t-meta">
              Working on something?{' '}
              <Link href="/p/new" className="underline underline-offset-4">
                Add a production
              </Link>
              .
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((row) => (
            <BoardCard
              key={row.event_id}
              row={row}
              people={row.production_id ? people.get(row.production_id) ?? [] : []}
              disciplineLabels={row.disciplines.map((d) => vocabLabel(vocab, 'discipline', d))}
              roles={roles}
              userId={user?.id ?? null}
              userDisciplines={userDisciplines}
              alreadyIn={Boolean(row.production_id && mine.has(row.production_id))}
            />
          ))}
        </div>
      )}

      {/* The owner's copy from the previous home page (2026-10-20). Footer "About" links here. */}
      <section id="about" className="mt-10 pt-6 border-t border-line scroll-mt-20 flex flex-col gap-2">
        <h2 className="t-section text-fg">Art. Culture. Creation. Inspiration. Let&apos;s make connections.</h2>
        <p className="t-body text-muted">Wherever your art takes you, the opportunities are all around you.</p>
      </section>
    </div>
  )
}
