import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import PublicProfileView from '@/components/profile/PublicProfileView'
import type { Profile } from '@/lib/types'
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

  return (
    <PublicProfileView
      profile={profile as Profile}
      isOwner={isOwner}
      viewerId={user?.id ?? null}
      initialFollowing={initialFollowing}
    />
  )
}
