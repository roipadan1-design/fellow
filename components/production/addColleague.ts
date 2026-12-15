import type { SupabaseClient } from '@supabase/supabase-js'

export interface Colleague {
  who: string
  role: string
  role_detail: string
}

type Target = { profile_id: string } | { invited_name: string }

/** "@handle" must match a public profile; anything else is kept as a name. */
export async function resolveColleague(
  supabase: SupabaseClient,
  who: string,
): Promise<{ target: Target | null; error: string | null }> {
  const value = who.trim()
  if (!value.startsWith('@')) return { target: { invited_name: value }, error: null }

  const handle = value.slice(1).toLowerCase()
  const { data, error } = await supabase
    .from('profiles')
    .select('id')
    .eq('handle', handle)
    .eq('is_public', true)
    .maybeSingle()
  if (error) return { target: null, error: error.message }
  if (!data) return { target: null, error: `No public profile with the handle @${handle}.` }
  return { target: { profile_id: data.id as string }, error: null }
}

export async function insertColleague(
  supabase: SupabaseClient,
  productionId: string,
  userId: string,
  colleague: Colleague,
  target: Target,
): Promise<{ error: { message: string } | null }> {
  const own = 'profile_id' in target && target.profile_id === userId
  const { error } = await supabase.from('credits').insert({
    production_id: productionId,
    ...target,
    role: colleague.role,
    role_detail: colleague.role_detail.trim() || null,
    status: own ? 'self_declared' : 'pending',
    added_by: userId,
  })
  if (error?.code === '23505') {
    return { error: { message: `${colleague.who} already has this role here.` } }
  }
  return { error }
}
