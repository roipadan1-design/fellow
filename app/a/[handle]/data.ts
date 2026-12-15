import type { SupabaseClient } from '@supabase/supabase-js'
import { must } from '@/lib/supabase/must'
import { creditBadge, PUBLIC_CREDIT_STATUSES } from '@/lib/credits'
import { vocabLabel } from '@/lib/labels'
import { formatRange, todayIn } from '@/lib/week'
import type { ProfileWorkData } from '@/components/profile/ProfileWork'
import type { AvailabilityWindow, CreditStatus, RepertoireItem, VocabEntry } from '@/lib/types'

interface CreditRow {
  id: string
  production_id: string
  role: string
  status: CreditStatus
  source_url: string | null
  production: { title: string; year: number | null } | null
}

/** Everything the public page shows beyond the profile row itself. */
export async function loadProfileWork(
  supabase: SupabaseClient,
  profileId: string,
  vocab: VocabEntry[],
): Promise<ProfileWorkData & { availability: string | null }> {
  const [{ data: credits }, { data: repertoire }, { data: pairs }, { data: windows }] = await Promise.all([
    // Published credits only, also on the owner's own view: this is the public page.
    supabase
      .from('credits')
      .select('id, production_id, role, status, source_url, production:productions(title, year)')
      .eq('profile_id', profileId)
      .eq('is_public', true)
      .in('status', PUBLIC_CREDIT_STATUSES)
      .then((r) => must(r, 'credits')),
    supabase
      .from('repertoire_items')
      .select('*')
      .eq('profile_id', profileId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
      .then((r) => must(r, 'repertoire_items')),
    supabase
      .from('worked_with')
      .select('profile_b, production_count')
      .eq('profile_a', profileId)
      .order('production_count', { ascending: false })
      .limit(24)
      .then((r) => must(r, 'worked_with')),
    // The server's date is precise enough to drop windows that have ended.
    supabase
      .from('availability_windows')
      .select('*')
      .eq('profile_id', profileId)
      .gte('until_date', todayIn('UTC'))
      .order('from_date', { ascending: true })
      .limit(1)
      .then((r) => must(r, 'availability_windows')),
  ])

  const counts = new Map((pairs || []).map((p) => [p.profile_b as string, p.production_count as number]))
  let workedWith: ProfileWorkData['workedWith'] = []
  if (counts.size > 0) {
    const { data: people } = must(
      await supabase
        .from('profiles')
        .select('id, handle, full_name, avatar_url')
        .in('id', Array.from(counts.keys()))
        .eq('is_public', true),
      'profiles',
    )
    workedWith = (people || [])
      .map((p) => ({
        handle: p.handle as string,
        full_name: p.full_name as string,
        avatar_url: p.avatar_url as string | null,
        production_count: counts.get(p.id as string) ?? 0,
      }))
      .sort((a, b) => b.production_count - a.production_count)
  }

  const window = (windows || [])[0] as AvailabilityWindow | undefined

  return {
    productions: ((credits || []) as unknown as CreditRow[])
      .filter((c) => c.production)
      .map((c) => ({
        credit_id: c.id,
        production_id: c.production_id,
        title: c.production!.title,
        year: c.production!.year,
        role: vocabLabel(vocab, 'credit_role', c.role),
        badge: creditBadge(c.status, c.source_url),
      })),
    repertoire: (repertoire || []) as RepertoireItem[],
    workedWith,
    availability: window
      ? `Available in ${window.city}, ${formatRange(window.from_date, window.until_date)}`
      : null,
  }
}
