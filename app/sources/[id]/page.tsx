import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getActiveMarketSlugs, isInPilotScope } from '@/lib/markets'
import SourceDetailView, { type ClosedOpportunity } from '@/components/sources/SourceDetailView'
import { vocabLabel } from '@/lib/labels'
import type { Curator, EventRow, HubFeedRow, Profile, Source, VocabEntry } from '@/lib/types'
import { must } from '@/lib/supabase/must'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function SourceDetailPage({ params }: PageProps) {
  const { id } = await params

  const supabase = await createClient()

  const { data: sourceData } = must(
    await supabase
      .from('sources')
      .select('*, markets(display_name, country)')
      .eq('source_id', id)
      .maybeSingle(),
    'sources',
  )

  if (!sourceData) {
    notFound()
  }

  // Same pilot-scope guard as the opportunity detail page: scoping the directory
  // listing alone still left every European institution reachable by direct URL.
  const activeSlugs = await getActiveMarketSlugs(supabase)
  if (!isInPilotScope((sourceData as { market?: string | null }).market, activeSlugs)) {
    notFound()
  }

  const marketObj = sourceData.markets as { display_name: string; country: string } | null
  const cityName = marketObj?.display_name ?? null
  const country = marketObj?.country ?? null
  const today = new Date().toISOString().split('T')[0]
  const source = sourceData as Source

  const [
    {
      data: { user },
    },
    { data: vocabData },
    { data: liveRowsData },
    { data: allOppsData },
    eventsResult,
    peopleResult,
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from('vocab').select('*').order('sort_order', { ascending: true }).then((r) => must(r, 'vocab')),
    supabase.from('hub_feed').select('*').eq('source_id', id).order('deadline', { ascending: true }).then((r) => must(r, 'hub_feed')),
    // Full history, excluding unverified draft/approved rows — this is a
    // public archive of calls that were actually live at some point, not a
    // preview of unverified pipeline content (AGENTS.md rule 1).
    supabase
      .from('opportunities')
      .select('opp_id, title, deadline, created_at, expected_next_open, status')
      .eq('source_id', id)
      .in('status', ['live', 'expired', 'archived'])
      .order('deadline', { ascending: false, nullsFirst: false })
      .then((r) => must(r, 'opportunities')),
    // Task 22 (migration 0012): events this organisation runs, still on or ahead.
    // Multi-day runs (exhibitions) count while end_date has not passed.
    supabase
      .from('events')
      .select('*')
      .eq('source_id', id)
      .or(`date.gte.${today},end_date.gte.${today}`)
      .order('date', { ascending: true })
      .then((r) => must(r, 'events')),
    supabase.from('curators').select('*').eq('status', 'active').contains('affiliations', [id]).then((r) => must(r, 'curators')),
  ])

  const upcomingEvents = (eventsResult.data || []) as EventRow[]
  const people = (peopleResult.data || []) as Curator[]

  const vocab = (vocabData || []) as VocabEntry[]
  const liveRows = (liveRowsData || []) as HubFeedRow[]

  let profile: Profile | null = null
  if (user) {
    const { data: profileData } = must(
      await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
      'profiles',
    )
    profile = profileData as Profile | null
  }

  const sourceTypeLabel = vocabLabel(vocab, 'source_type', source.source_type)

  const allOpps = allOppsData || []
  const liveOppIds = new Set(liveRows.map((r) => r.opp_id))

  // Closed rows: everything not currently live on the Hub (expired/archived,
  // plus any 'live'-status row hub_feed itself excludes, e.g. a past deadline
  // not yet swept by the sync job).
  const closedRows: ClosedOpportunity[] = allOpps
    .filter((o) => !liveOppIds.has(o.opp_id))
    .map((o) => ({
      opp_id: o.opp_id,
      title: o.title,
      deadline: o.deadline,
      created_at: o.created_at,
    }))
    .sort((a, b) => {
      const aKey = a.deadline || a.created_at || ''
      const bKey = b.deadline || b.created_at || ''
      return bKey.localeCompare(aKey)
    })

  // "Usually opens in {month}" — most recently updated opportunity row with a
  // non-null expected_next_open, read directly from the column (Task 08),
  // never inferred client-side from deadline history.
  const withRecurrence = allOpps
    .filter((o) => o.expected_next_open)
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
  const recurrenceMonth = withRecurrence.length
    ? new Intl.DateTimeFormat('en-GB', { month: 'long' }).format(new Date(withRecurrence[0].expected_next_open as string))
    : null

  return (
    <SourceDetailView
      source={source}
      cityName={cityName}
      country={country}
      upcomingEvents={upcomingEvents}
      people={people}
      sourceTypeLabel={sourceTypeLabel}
      liveRows={liveRows}
      closedRows={closedRows}
      recurrenceMonth={recurrenceMonth}
      vocab={vocab}
      profile={profile}
    />
  )
}
