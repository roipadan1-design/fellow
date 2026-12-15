import Link from 'next/link'
import { notFound } from 'next/navigation'
import Avatar from '@/components/ui/Avatar'
import Badge from '@/components/ui/Badge'
import ImInButton from '@/components/board/ImInButton'
import AddColleagueForm from '@/components/production/AddColleagueForm'
import CreditControls from '@/components/production/CreditControls'
import { createClient } from '@/lib/supabase/server'
import { must } from '@/lib/supabase/must'
import { creditBadge, creditRoles } from '@/lib/credits'
import { vocabLabel } from '@/lib/labels'
import { formatRange } from '@/lib/week'
import type { Credit, CreditPerson, Production, VocabEntry } from '@/lib/types'

interface PageProps {
  params: Promise<{ id: string }>
}

type CreditWithPerson = Credit & { person: CreditPerson | null }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function ProductionPage({ params }: PageProps) {
  const { id } = await params
  if (!UUID.test(id)) notFound()

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: productionData } = must(
    await supabase.from('productions').select('*').eq('id', id).maybeSingle(),
    'productions',
  )
  if (!productionData) notFound()
  const production = productionData as Production

  const [{ data: creditData }, { data: vocabData }] = await Promise.all([
    supabase
      .from('credits')
      .select('*, person:profiles!credits_profile_id_fkey(handle, full_name, avatar_url)')
      .eq('production_id', id)
      .order('created_at', { ascending: true })
      .then((r) => must(r, 'credits')),
    supabase.from('vocab').select('*').order('sort_order', { ascending: true }).then((r) => must(r, 'vocab')),
  ])
  const vocab = (vocabData || []) as VocabEntry[]
  const roles = creditRoles(vocab)
  const credits = ((creditData || []) as CreditWithPerson[]).filter(
    (c) => c.status !== 'declined' || c.profile_id === user?.id,
  )

  let event: { date: string; end_date: string | null; time: string | null; ticket_url: string | null } | null = null
  if (production.event_id) {
    const { data } = must(
      await supabase
        .from('events')
        .select('date, end_date, time, ticket_url')
        .eq('event_id', production.event_id)
        .maybeSingle(),
      'events',
    )
    event = data
  }

  let venueName = production.venue_text ?? null
  if (production.venue_source_id && !venueName) {
    const { data } = must(
      await supabase.from('sources').select('name').eq('source_id', production.venue_source_id).maybeSingle(),
      'sources',
    )
    venueName = (data?.name as string | undefined) ?? null
  }

  let cityName = production.city ?? null
  if (cityName) {
    // Event-derived productions store the market slug; typed ones store the name.
    const { data } = must(
      await supabase.from('markets').select('display_name').eq('slug', cityName).maybeSingle(),
      'markets',
    )
    cityName = (data?.display_name as string | undefined) ?? cityName
  }

  let userDisciplines: string[] = []
  if (user) {
    const { data } = must(
      await supabase.from('profiles').select('disciplines').eq('id', user.id).maybeSingle(),
      'profiles',
    )
    userDisciplines = (data?.disciplines as string[] | null) ?? []
  }

  const myCredits = credits.filter((c) => c.profile_id === user?.id && c.status !== 'declined')

  return (
    <div className="container-reading py-6 md:py-10 flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <p className="t-meta">
          {event
            ? `${formatRange(event.date, event.end_date, true)}${event.time ? ` · ${event.time.slice(0, 5)}` : ''}`
            : production.year ?? ''}
        </p>
        <h1 className="t-title text-fg">{production.title}</h1>
        <p className="t-body text-fg-soft">
          {production.venue_source_id ? (
            <Link href={`/sources/${production.venue_source_id}`} className="underline underline-offset-4">
              {venueName}
            </Link>
          ) : (
            venueName
          )}
          {venueName && cityName ? ' · ' : ''}
          {cityName}
        </p>
        <div className="flex flex-wrap items-center gap-3 t-meta">
          {production.discipline && (
            <Badge tone="outline">{vocabLabel(vocab, 'discipline', production.discipline)}</Badge>
          )}
          {production.source_url && (
            <a href={production.source_url} target="_blank" rel="noreferrer" className="underline underline-offset-4">
              Source
            </a>
          )}
          {event?.ticket_url && (
            <a href={event.ticket_url} target="_blank" rel="noreferrer" className="underline underline-offset-4">
              Tickets
            </a>
          )}
        </div>
        {production.description && <p className="t-body text-fg">{production.description}</p>}
      </header>

      <div>
        <ImInButton
          productionId={production.id}
          roles={roles}
          userId={user?.id ?? null}
          userDisciplines={userDisciplines}
          alreadyIn={myCredits.length > 0}
          returnTo={`/p/${production.id}`}
        />
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="t-section text-fg">People</h2>
        {credits.length === 0 ? (
          <p className="t-body text-muted">Nobody has added themselves yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {credits.map((c) => {
              const name = c.person?.full_name ?? c.invited_name ?? 'Private profile'
              const badge = creditBadge(c.status, c.source_url)
              return (
                <li key={c.id} className="card p-4 flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar src={c.person?.avatar_url} name={name} size={40} />
                    <div className="flex flex-col min-w-0 flex-1">
                      {c.person ? (
                        <Link href={`/a/${c.person.handle}`} className="t-row text-fg truncate hover:underline">
                          {name}
                        </Link>
                      ) : (
                        <span className="t-row text-fg truncate">{name}</span>
                      )}
                      <span className="t-meta truncate">
                        {vocabLabel(vocab, 'credit_role', c.role)}
                        {c.role_detail ? ` · ${c.role_detail}` : ''}
                      </span>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge tone={badge.tone}>{badge.label}</Badge>
                      {!c.is_public && <Badge tone="outline">Hidden</Badge>}
                    </div>
                  </div>
                  {user && <CreditControls credit={c} userId={user.id} />}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {user && myCredits.length > 0 && <AddColleagueForm productionId={production.id} userId={user.id} roles={roles} />}
    </div>
  )
}
