'use client'

import { useState } from 'react'
import Button from '@/components/ui/Button'
import Field from '@/components/ui/Field'
import ErrorText from '@/components/production/ErrorText'
import { useAction } from '@/components/production/useAction'
import { createClient } from '@/lib/supabase/client'
import { availabilitySchema } from '@/lib/schemas/me'
import { formatRange } from '@/lib/week'
import type { AvailabilityWindow } from '@/lib/types'

const MAX_WINDOWS = 3
const EMPTY = { city: '', from_date: '', until_date: '', note: '' }

export default function AvailabilityManager({ userId, windows }: { userId: string; windows: AvailabilityWindow[] }) {
  const { busy, error, setError, run } = useAction()
  const [form, setForm] = useState(EMPTY)

  async function add(e: React.FormEvent) {
    e.preventDefault()
    const parsed = availabilitySchema.safeParse(form)
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    const ok = await run(
      async () =>
        await createClient()
          .from('availability_windows')
          .insert({ profile_id: userId, ...parsed.data, note: parsed.data.note || null }),
    )
    if (ok) setForm(EMPTY)
  }

  const input = (key: keyof typeof EMPTY, label: string, type = 'text') => (
    <Field label={label}>
      <input
        type={type}
        value={form[key]}
        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
        className="input-shell"
      />
    </Field>
  )

  return (
    <div className="flex flex-col gap-3">
      {windows.map((w) => (
        <div key={w.id} className="card p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col min-w-0">
            <span className="t-row text-fg">{w.city}</span>
            <span className="t-meta">
              {formatRange(w.from_date, w.until_date, true)}
              {w.note ? ` · ${w.note}` : ''}
            </span>
          </div>
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => run(async () => await createClient().from('availability_windows').delete().eq('id', w.id))}
          >
            Remove
          </Button>
        </div>
      ))}

      {windows.length < MAX_WINDOWS ? (
        <form onSubmit={add} className="card p-4 flex flex-col gap-3">
          {input('city', 'City')}
          <div className="grid grid-cols-2 gap-3">
            {input('from_date', 'From', 'date')}
            {input('until_date', 'Until', 'date')}
          </div>
          {input('note', 'Note (optional)')}
          <ErrorText message={error} />
          <Button type="submit" variant="secondary" disabled={busy}>
            Add window
          </Button>
        </form>
      ) : (
        <>
          <p className="t-meta">You can list up to {MAX_WINDOWS} windows. Remove one to add another.</p>
          <ErrorText message={error} />
        </>
      )}
    </div>
  )
}
