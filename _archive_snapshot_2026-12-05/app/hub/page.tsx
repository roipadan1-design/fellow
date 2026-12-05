import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import FilterBar from '@/components/hub/FilterBar'
import HubFeedView from '@/components/hub/HubFeedView'
import EmptyState from '@/components/hub/EmptyState'
import { getSeedMarkets } from '@/lib/seed'
import type { HubFeedRow, Market, VocabEntry } from '@/lib/types'

interface PageProps {
  searchParams: Promise<{ city?: string; type?: string; discipline?: string }>
}

export const revalidate = 3600 // re-fetch from DB at most once per hour

export default async function HubPage({ searchParams }: PageProps) {
  const params = await searchParams
  const cityFilter = params.city ?? ''
  const typeFilter = params.type ?? ''
  const disciplineFilter = params.discipline ?? ''

  const supabase = await createClient()

  // Fetch hub_feed — view already filters status='live' and future deadlines
  const { data: rows, error: rowsError } = await supabase
    .from('hub_feed')
    .select('*')
    .order('deadline', { ascending: true, nullsFirst: false })

  if (rowsError) {
    console.error('hub_feed fetch error:', rowsError.message)
  }

  // Fetch markets and vocab for filter options
  const { data: marketsData } = await supabase
    .from('markets')
    .select('*')
    .order('display_name', { ascending: true })

  const { data: vocabData } = await supabase
    .from('vocab')
    .select('*')
    .order('sort_order', { ascending: true })

  const allRows: HubFeedRow[] = (rows ?? []) as HubFeedRow[]
  const markets: Market[] = (marketsData ?? getSeedMarkets()) as Market[]
  const vocab: VocabEntry[] = (vocabData ?? []) as VocabEntry[]

  // Apply filters
  let filtered = allRows
  if (cityFilter) filtered = filtered.filter((r) => r.city === cityFilter)
  if (typeFilter) filtered = filtered.filter((r) => r.type === typeFilter)
  if (disciplineFilter)
    filtered = filtered.filter((r) => r.discipline_flags?.includes(disciplineFilter))

  const isFiltered = Boolean(cityFilter || typeFilter || disciplineFilter)

  return (
    <div className="max-w-[960px] mx-auto px-4 md:px-6 py-6">
      <Suspense fallback={<div className="h-[69px] py-4 border-b border-line" />}>
        <FilterBar markets={markets} vocab={vocab} />
      </Suspense>

      {allRows.length === 0 ? (
        <EmptyState title="The feed is being curated — check back soon." />
      ) : filtered.length === 0 && isFiltered ? (
        <EmptyState
          title="No open calls match these filters."
          action={{ label: 'Reset', href: '/hub' }}
        />
      ) : (
        <HubFeedView rows={filtered} locked={false} />
      )}
    </div>
  )
}
