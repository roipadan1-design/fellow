'use client'

import { useState } from 'react'
import Button from '@/components/ui/Button'
import ErrorText from '@/components/production/ErrorText'
import { useAction } from '@/components/production/useAction'
import { createClient } from '@/lib/supabase/client'
import type { Credit } from '@/lib/types'

/** What the signed-in user may do with one credit. The database enforces the same rules. */
export default function CreditControls({ credit, userId }: { credit: Credit; userId: string }) {
  const { busy, error, setError, run } = useAction()
  const [link, setLink] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const isMine = credit.profile_id === userId
  const isMyClaim = credit.added_by === userId && !isMine && credit.status === 'pending'
  if (!isMine && !isMyClaim) return null

  const update = (values: { status?: string; is_public?: boolean }) =>
    run(async () => await createClient().from('credits').update(values).eq('id', credit.id))

  async function copyLink() {
    setError(null)
    const { data, error: rpcError } = await createClient().rpc('create_credit_invite', { p_credit: credit.id })
    if (rpcError) {
      setError(rpcError.message)
      return
    }
    const url = `${window.location.origin}/c/${data as string}`
    setLink(url)
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      // The link is shown in a field below, so it can be copied by hand.
      setCopied(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 items-start">
      <div className="flex flex-wrap items-center gap-2">
        {isMine && credit.status === 'pending' && (
          <>
            <Button size="sm" disabled={busy} onClick={() => update({ status: 'confirmed_colleague' })}>
              Confirm
            </Button>
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => update({ status: 'declined' })}>
              Decline
            </Button>
          </>
        )}
        {isMine && credit.status !== 'pending' && credit.status !== 'declined' && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => update({ is_public: !credit.is_public })}>
            {credit.is_public ? 'Hide' : 'Show'}
          </Button>
        )}
        {isMyClaim && (
          <Button size="sm" variant="secondary" disabled={busy} onClick={copyLink}>
            Copy confirmation link
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={() => {
            if (window.confirm('Remove this credit?')) {
              run(async () => await createClient().from('credits').delete().eq('id', credit.id))
            }
          }}
        >
          Remove
        </Button>
      </div>
      {link && (
        <div className="w-full flex flex-col gap-1">
          <input
            readOnly
            value={link}
            aria-label="Confirmation link"
            className="input-shell"
            onFocus={(e) => e.target.select()}
          />
          <p className="t-meta">{copied ? 'Copied. ' : ''}Send it to them yourself. Works once, for 30 days.</p>
        </div>
      )}
      <ErrorText message={error} />
    </div>
  )
}
