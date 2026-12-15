import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import PublicProfileView from '@/components/profile/PublicProfileView'
import type { Profile, VocabEntry } from '@/lib/types'
import { vocabLabel } from '@/lib/labels'
import { loadProfileWork } from './data'
import { must } from '@/lib/supabase/must'

interface PageProps {
  params: Promise<{ handle: string }>
}

export default async function PublicProfilePage({ params }: PageProps) {
  const resolvedParams = await params
  const handle = resolvedParams.handle

  const supabase = await createClient()

  // Fetch profile by handle
  const { data: profile } = must(
    await supabase.from('profiles').select('*').eq('handle', handle).maybeSingle(),
    'profiles',
  )

  if (!profile) {
    notFound()
  }

  // Get current session user
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const isOwner = user?.id === profile.id

  // Enforce visibility: must be public or owned by user
  if (!profile.is_public && !isOwner) {
    notFound()
  }

  let initialFollowing = false
  if (user && !isOwner) {
    const { data: followRow } = must(
      await supabase
        .from('follows')
        .select('follower_id')
        .eq('follower_id', user.id)
        .eq('followee_id', profile.id)
        .maybeSingle(),
      'follows',
    )
    initialFollowing = !!followRow
  }

  const { data: vocabData } = must(
    await supabase.from('vocab').select('*').order('sort_order', { ascending: true }),
    'vocab',
  )
  const vocab = (vocabData || []) as VocabEntry[]
  const { availability, ...work } = await loadProfileWork(supabase, profile.id, vocab)

  let currentCityName: string | null = null
  if (profile.current_city) {
    const { data: market } = must(
      await supabase.from('markets').select('display_name').eq('slug', profile.current_city).maybeSingle(),
      'markets',
    )
    currentCityName = (market?.display_name as string | undefined) ?? null
  }

  return (
    <PublicProfileView
      profile={profile as Profile}
      work={work}
      availability={availability}
      currentCityName={currentCityName}
      disciplineLabels={(profile as Profile).disciplines?.map((d) => vocabLabel(vocab, 'discipline', d))}
      isOwner={isOwner}
      viewerId={user?.id ?? null}
      initialFollowing={initialFollowing}
    />
  )
}
