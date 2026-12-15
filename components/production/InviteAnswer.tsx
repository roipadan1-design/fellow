'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/ui/Button'
import ErrorText from '@/components/production/ErrorText'
import { createClient } from '@/lib/supabase/client'

export default function InviteAnswer({ token }: { token: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [declined, setDeclined] = useState(false)

  async function answer(accept: boolean) {
    setBusy(true)
    setError(null)
    const { data, error: rpcError } = await createClient().rpc('redeem_credit_invite', {
      p_token: token,
      p_accept: accept,
    })
    setBusy(false)
    if (rpcError) {
      setError(rpcError.message)
      return
    }
    if (!accept) {
      setDeclined(true)
      return
    }
    router.push(`/p/${data as string}`)
    router.refresh()
  }

  if (declined) return <p className="t-body text-fg">Declined. Nothing was added to your profile.</p>

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3">
        <Button disabled={busy} onClick={() => answer(true)}>
          Confirm
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => answer(false)}>
          Decline
        </Button>
      </div>
      <ErrorText message={error} />
    </div>
  )
}
