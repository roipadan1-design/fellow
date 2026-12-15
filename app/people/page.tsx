import ArtistRow from '@/components/discover/ArtistRow'
import Chip from '@/components/ui/Chip'
import Button from '@/components/ui/Button'
import { createClient } from '@/lib/supabase/server'
import { must } from '@/lib/supabase/must'
import type { Market, Profile, VocabEntry } from '@/lib/types'

interface PageProps {
  searchParams: Promise<{ q?: string; discipline?: string }>
}

export const metadata = { title: 'People' }

export default async function PeoplePage({ searchParams }: PageProps) {
  const { q, discipline } = await searchParams
  const supabase = await createClient()

  // Only people who switched their profile to public.
  let query = supabase.from('profiles').select('*').eq('is_public', true).order('full_name', { ascending: true })
  if (q) query = query.ilike('full_name', `%${q.replace(/[%_]/g, '\\$&')}%`)
  if (discipline) query = query.contains('disciplines', [discipline])

  const [{ data: profiles }, { data: markets }, { data: vocabData }] = await Promise.all([
    query.then((r) => must(r, 'profiles')),
    supabase.from('markets').select('*').then((r) => must(r, 'markets')),
    supabase.from('vocab').select('*').order('sort_order', { ascending: true }).then((r) => must(r, 'vocab')),
  ])
  const vocab = (vocabData || []) as VocabEntry[]
  const people = (profiles || []) as Profile[]

  function chipUrl(value: string) {
    const next = new URLSearchParams()
    if (q) next.set('q', q)
    if (discipline !== value) next.set('discipline', value)
    const s = next.toString()
    return s ? `/people?${s}` : '/people'
  }

  return (
    <div className="container-reading py-6 md:py-10 flex flex-col gap-5">
      <h1 className="t-title text-fg">People</h1>

      <form action="/people" className="flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={q}
          aria-label="Search by name"
          placeholder="Search by name"
          className="input-shell"
        />
        {discipline && <input type="hidden" name="discipline" value={discipline} />}
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {vocab
          .filter((v) => v.category === 'discipline' && !v.deprecated)
          .map((d) => (
            <Chip key={d.value} active={discipline === d.value} href={chipUrl(d.value)}>
              {d.label}
            </Chip>
          ))}
      </div>

      {people.length === 0 ? (
        <p className="t-body text-muted">{q || discipline ? 'Nobody matches this search.' : 'No public profiles yet.'}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {people.map((p) => (
            <ArtistRow key={p.id} profile={p} markets={(markets || []) as Market[]} vocab={vocab} />
          ))}
        </div>
      )}
    </div>
  )
}
