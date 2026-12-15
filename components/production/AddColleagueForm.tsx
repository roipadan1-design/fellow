'use client'

import { useState } from 'react'
import Button from '@/components/ui/Button'
import Field from '@/components/ui/Field'
import ErrorText from '@/components/production/ErrorText'
import { useAction } from '@/components/production/useAction'
import { insertColleague, resolveColleague } from '@/components/production/addColleague'
import { createClient } from '@/lib/supabase/client'
import { colleagueSchema } from '@/lib/schemas/credits'
import type { VocabEntry } from '@/lib/types'

interface Props {
  productionId: string
  userId: string
  roles: VocabEntry[]
}

export default function AddColleagueForm({ productionId, userId, roles }: Props) {
  const { busy, error, setError, run } = useAction()
  const [who, setWho] = useState('')
  const [role, setRole] = useState('')
  const [detail, setDetail] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const parsed = colleagueSchema.safeParse({ who, role, role_detail: detail })
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    const supabase = createClient()
    const ok = await run(async () => {
      const { target, error: lookupError } = await resolveColleague(supabase, parsed.data.who)
      if (!target) return { error: { message: lookupError ?? 'Could not find that person.' } }
      return insertColleague(supabase, productionId, userId, parsed.data, target)
    })
    if (ok) {
      setWho('')
      setDetail('')
    }
  }

  return (
    <form onSubmit={submit} className="card p-4 flex flex-col gap-3">
      <h2 className="t-section text-fg">Add a colleague</h2>
      <Field label="Who" helpText="@handle for someone on Fellow, or just their name">
        <input value={who} onChange={(e) => setWho(e.target.value)} className="input-shell" />
      </Field>
      <Field label="Role">
        <select value={role} onChange={(e) => setRole(e.target.value)} className="input-shell">
          <option value="">Pick a role</option>
          {roles.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Detail (optional)">
        <input value={detail} maxLength={120} onChange={(e) => setDetail(e.target.value)} className="input-shell" />
      </Field>
      <ErrorText message={error} />
      <Button type="submit" variant="secondary" disabled={busy}>
        {busy ? 'Adding…' : 'Add'}
      </Button>
      <p className="t-meta">
        Nothing is published until they confirm. Fellow sends no emails: copy the link and send it yourself.
      </p>
    </form>
  )
}
