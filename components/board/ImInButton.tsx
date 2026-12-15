'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Button from '@/components/ui/Button'
import Chip from '@/components/ui/Chip'
import Field from '@/components/ui/Field'
import Sheet from '@/components/ui/Sheet'
import ErrorText from '@/components/production/ErrorText'
import { createClient } from '@/lib/supabase/client'
import type { VocabEntry } from '@/lib/types'

interface ImInButtonProps {
  /** One of the two is set: an existing production, or the event to create it from. */
  productionId?: string | null
  eventId?: string | null
  roles: VocabEntry[]
  userId: string | null
  userDisciplines: string[]
  alreadyIn?: boolean
  returnTo: string
}

/** Two taps: open, then pick a role. */
export default function ImInButton({
  productionId,
  eventId,
  roles,
  userId,
  userDisciplines,
  alreadyIn = false,
  returnTo,
}: ImInButtonProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [detail, setDetail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!userId) {
    return (
      <Button size="sm" href={`/signup?next=${encodeURIComponent(returnTo)}`}>
        I&apos;m in this
      </Button>
    )
  }

  const mine = roles.filter((r) => r.parent && userDisciplines.includes(r.parent))
  const shown = showAll || mine.length === 0 ? roles : mine

  async function saveCredit(role: string): Promise<string | null> {
    const supabase = createClient()

    let id = productionId ?? null
    if (!id) {
      const { data, error: rpcError } = await supabase.rpc('production_for_event', { p_event_id: eventId })
      if (rpcError) return rpcError.message
      id = data as string
    }

    const { error: insertError } = await supabase.from('credits').insert({
      production_id: id,
      profile_id: userId,
      role,
      role_detail: detail.trim() || null,
      status: 'self_declared',
      added_by: userId,
    })
    if (!insertError) return null
    // 23505: a credit for this role already exists. A declined one can be taken back.
    if (insertError.code !== '23505') return insertError.message

    const { data: existing, error: readError } = await supabase
      .from('credits')
      .select('id, status, added_by')
      .eq('production_id', id)
      .eq('profile_id', userId)
      .eq('role', role)
      .maybeSingle()
    if (readError) return readError.message
    if (!existing || existing.status !== 'declined') return 'You already have this role here.'

    const { error: updateError } = await supabase
      .from('credits')
      .update({ status: existing.added_by === userId ? 'self_declared' : 'confirmed_colleague' })
      .eq('id', existing.id)
    return updateError?.message ?? null
  }

  async function addRole(role: string) {
    if (busy) return
    setBusy(true)
    setError(null)
    const failure = await saveCredit(role)
    setBusy(false)
    if (failure) {
      setError(failure)
      return
    }
    setOpen(false)
    setDetail('')
    router.refresh()
  }

  return (
    <>
      <Button size="sm" variant={alreadyIn ? 'subtle' : 'primary'} onClick={() => setOpen(true)}>
        {alreadyIn ? "You're in · add a role" : "I'm in this"}
      </Button>

      <Sheet isOpen={open} onClose={() => setOpen(false)} title="What do you do in it?">
        <div className="flex flex-col gap-4">
          <Field label="Detail (optional)" helpText="For example: second cast, live percussion">
            <input
              type="text"
              value={detail}
              maxLength={120}
              onChange={(e) => setDetail(e.target.value)}
              className="input-shell"
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            {shown.map((r) => (
              <Chip key={r.value} onClick={() => addRole(r.value)}>
                {r.label}
              </Chip>
            ))}
          </div>
          {shown.length < roles.length && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="t-meta text-fg underline underline-offset-4 w-fit"
            >
              Show all roles
            </button>
          )}
          {busy && <p className="t-meta">Saving…</p>}
          <ErrorText message={error} />
          <p className="t-meta">
            It shows on the production and, if your profile is public, on your page.{' '}
            <Link href="/me" className="underline">
              Your profile
            </Link>
          </p>
        </div>
      </Sheet>
    </>
  )
}
