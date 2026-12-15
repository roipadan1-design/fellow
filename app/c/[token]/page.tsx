import Link from 'next/link'
import { redirect } from 'next/navigation'
import InviteAnswer from '@/components/production/InviteAnswer'
import { createClient } from '@/lib/supabase/server'
import { must } from '@/lib/supabase/must'
import { vocabLabel } from '@/lib/labels'
import type { VocabEntry } from '@/lib/types'

interface PageProps {
  params: Promise<{ token: string }>
}

interface Invite {
  state: 'open' | 'used' | 'expired' | 'yours'
  production_id: string
  production_title: string
  production_year: number | null
  role: string
  role_detail: string | null
  invited_name: string | null
  inviter_name: string
  inviter_handle: string | null
}

export const metadata = { title: 'Confirm a credit', robots: { index: false, follow: false } }

const MESSAGES: Record<Exclude<Invite['state'], 'open'>, string> = {
  used: 'This link was already used.',
  expired: 'This link has expired. Ask for a new one.',
  yours: 'You made this link. Send it to the person it is for.',
}

export default async function InvitePage({ params }: PageProps) {
  const { token } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect(`/signin?next=${encodeURIComponent(`/c/${token}`)}`)

  const [{ data: inviteData }, { data: vocabData }] = await Promise.all([
    supabase.rpc('get_credit_invite', { p_token: token }).then((r) => must(r, 'get_credit_invite')),
    supabase.from('vocab').select('*').eq('category', 'credit_role').then((r) => must(r, 'vocab')),
  ])
  const invite = (inviteData as Invite[] | null)?.[0]

  if (!invite) {
    return (
      <div className="container-reading py-10 flex flex-col gap-3">
        <h1 className="t-title text-fg">This link is not valid.</h1>
        <Link href="/" className="t-body text-fg underline underline-offset-4">
          Go to this week
        </Link>
      </div>
    )
  }

  const role = vocabLabel((vocabData || []) as VocabEntry[], 'credit_role', invite.role).toLowerCase()

  return (
    <div className="container-reading py-10 flex flex-col gap-5">
      <h1 className="t-title text-fg">{invite.production_title}</h1>
      <div className="flex flex-col gap-1 t-body text-fg">
        {invite.production_year && <p className="t-meta">{invite.production_year}</p>}
        <p>
          {invite.inviter_handle ? (
            <Link href={`/a/${invite.inviter_handle}`} className="underline underline-offset-4">
              {invite.inviter_name}
            </Link>
          ) : (
            invite.inviter_name
          )}{' '}
          added {invite.invited_name ?? 'you'} as {role}
          {invite.role_detail ? ` (${invite.role_detail})` : ''}.
        </p>
      </div>

      {invite.state === 'open' ? (
        <>
          <p className="t-body text-muted">Confirm only if this is you. It will appear on your profile.</p>
          <InviteAnswer token={token} />
        </>
      ) : (
        <p className="t-body text-fg">{MESSAGES[invite.state]}</p>
      )}

      <Link href={`/p/${invite.production_id}`} className="t-meta underline underline-offset-4">
        See the production
      </Link>
    </div>
  )
}
