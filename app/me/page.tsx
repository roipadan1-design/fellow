import Link from 'next/link'
import { redirect } from 'next/navigation'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import ProfileForm from '@/components/profile/ProfileForm'
import ProfileAreaTabs from '@/components/profile/ProfileAreaTabs'
import CreditControls from '@/components/production/CreditControls'
import RepertoireManager from '@/components/me/RepertoireManager'
import AvailabilityManager from '@/components/me/AvailabilityManager'
import { createClient } from '@/lib/supabase/server'
import { must } from '@/lib/supabase/must'
import { creditBadge } from '@/lib/credits'
import { vocabLabel } from '@/lib/labels'
import type { AvailabilityWindow, Credit, Market, Profile, RepertoireItem, VocabEntry } from '@/lib/types'

interface PageProps {
  searchParams: Promise<{ welcome?: string }>
}

type MyCredit = Credit & {
  production: { title: string; year: number | null } | null
  inviter: { full_name: string } | null
}

export const metadata = { title: 'Me' }

export default async function MePage({ searchParams }: PageProps) {
  const { welcome } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/signin?next=/me')

  const [
    { data: profileData },
    { data: vocabData },
    { data: creditData },
    { data: repertoire },
    { data: windows },
    { data: cities },
  ] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).maybeSingle().then((r) => must(r, 'profiles')),
      supabase.from('vocab').select('*').order('sort_order', { ascending: true }).then((r) => must(r, 'vocab')),
      supabase
        .from('credits')
        .select('*, production:productions(title, year), inviter:profiles!credits_added_by_fkey(full_name)')
        .eq('profile_id', user.id)
        .neq('status', 'declined')
        .order('created_at', { ascending: false })
        .then((r) => must(r, 'credits')),
      supabase
        .from('repertoire_items')
        .select('*')
        .eq('profile_id', user.id)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true })
        .then((r) => must(r, 'repertoire_items')),
      supabase
        .from('availability_windows')
        .select('*')
        .eq('profile_id', user.id)
        .order('from_date', { ascending: true })
        .then((r) => must(r, 'availability_windows')),
      supabase
        .from('markets')
        .select('slug, display_name')
        .eq('is_active', true)
        .order('display_name', { ascending: true })
        .then((r) => must(r, 'markets')),
    ])

  const profile = (profileData as Profile) || null
  const vocab = (vocabData || []) as VocabEntry[]
  const credits = (creditData || []) as MyCredit[]
  const waiting = credits.filter((c) => c.status === 'pending')
  const productions = credits.filter((c) => c.status !== 'pending')
  const items = (repertoire || []) as RepertoireItem[]

  const listed = new Set(items.map((i) => i.production_id))
  const suggestions = new Map<string, string>()
  for (const c of productions) {
    if (c.production && !listed.has(c.production_id)) suggestions.set(c.production_id, c.production.title)
  }

  const creditRow = (c: MyCredit, showInviter: boolean) => {
    const badge = creditBadge(c.status, c.source_url)
    return (
      <li key={c.id} className="card p-4 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col min-w-0">
            <Link href={`/p/${c.production_id}`} className="t-row text-fg hover:underline">
              {c.production?.title}
            </Link>
            <span className="t-meta">
              {[vocabLabel(vocab, 'credit_role', c.role), c.role_detail, c.production?.year]
                .filter(Boolean)
                .join(' · ')}
            </span>
            {showInviter && c.inviter && <span className="t-meta">Added by {c.inviter.full_name}</span>}
          </div>
          <Badge tone={badge.tone}>{badge.label}</Badge>
        </div>
        <CreditControls credit={c} userId={user.id} />
      </li>
    )
  }

  return (
    <div className="container-reading py-6 md:py-10 flex flex-col gap-10">
      <div>
        {welcome === '1' && (
          <div className="mb-6 p-3 bg-surface border border-line rounded-[var(--radius)] t-body text-fg text-sm">
            Start with your name and disciplines at the bottom of this page, then add your work.
          </div>
        )}
        <h1 className="t-title text-fg mb-4">Me</h1>
        <ProfileAreaTabs active="profile" />
        <div className="flex flex-wrap items-center gap-3">
          {profile && (
            <Button href={`/a/${profile.handle}`} variant="secondary" size="sm">
              My public page
            </Button>
          )}
          <a href="#details" className="t-body text-fg underline underline-offset-4">
            Details and visibility
          </a>
        </div>
        {profile && !profile.is_public && (
          <p className="t-meta mt-3">Your profile is private. Turn on &quot;Public profile&quot; below to be seen.</p>
        )}
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="t-section text-fg">Waiting for my answer</h2>
        {waiting.length === 0 ? (
          <p className="t-body text-muted">Nothing is waiting.</p>
        ) : (
          <ul className="flex flex-col gap-3">{waiting.map((c) => creditRow(c, true))}</ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="t-section text-fg">My productions</h2>
          <Button href="/p/new" size="sm" variant="secondary">
            Add past work
          </Button>
        </div>
        {productions.length === 0 ? (
          <p className="t-body text-muted">
            None yet. Tap &quot;I&apos;m in this&quot; on the week board, or add past work.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">{productions.map((c) => creditRow(c, false))}</ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="t-section text-fg">Repertoire</h2>
        <RepertoireManager
          userId={user.id}
          items={items}
          suggestions={Array.from(suggestions, ([production_id, title]) => ({ production_id, title }))}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="t-section text-fg">When I am available</h2>
        <AvailabilityManager userId={user.id} windows={(windows || []) as AvailabilityWindow[]} />
      </section>

      <section id="details" className="flex flex-col gap-3 scroll-mt-20">
        <h2 className="t-section text-fg">Details and visibility</h2>
        <ProfileForm
          initialProfile={profile}
          userId={user.id}
          disciplineOptions={vocab.filter((v) => v.category === 'discipline' && !v.deprecated)}
          cities={(cities || []) as Pick<Market, 'slug' | 'display_name'>[]}
        />
      </section>
    </div>
  )
}
