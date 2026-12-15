'use client'

import { useState } from 'react'
import Link from 'next/link'
import Button from '@/components/ui/Button'
import Field from '@/components/ui/Field'
import ErrorText from '@/components/production/ErrorText'
import { useAction } from '@/components/production/useAction'
import { createClient } from '@/lib/supabase/client'
import { repertoireDetailsSchema, repertoireSchema } from '@/lib/schemas/me'
import type { RepertoireItem, RepertoireStatus } from '@/lib/types'

const STATUS_LABELS: Record<RepertoireStatus, string> = {
  active: 'Active',
  touring_ready: 'Ready to tour',
  retired: 'Retired',
  desired: 'I want to do this',
}
const MAX_DESIRED = 5

export interface Suggestion {
  production_id: string
  title: string
}

interface Props {
  userId: string
  items: RepertoireItem[]
  suggestions: Suggestion[]
}

const statusOptions = Object.entries(STATUS_LABELS).map(([value, label]) => (
  <option key={value} value={value}>
    {label}
  </option>
))

function Item({ item }: { item: RepertoireItem }) {
  const { busy, error, setError, run } = useAction()
  const [open, setOpen] = useState(false)
  const [details, setDetails] = useState({
    role_text: item.role_text ?? '',
    duration_min: item.duration_min?.toString() ?? '',
    cast_size: item.cast_size?.toString() ?? '',
    tech_notes: item.tech_notes ?? '',
  })

  const update = (values: Record<string, unknown>) =>
    run(async () => await createClient().from('repertoire_items').update(values).eq('id', item.id))

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault()
    const parsed = repertoireDetailsSchema.safeParse(details)
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    const d = parsed.data
    const ok = await update({
      role_text: d.role_text || null,
      duration_min: d.duration_min ? Number(d.duration_min) : null,
      cast_size: d.cast_size ? Number(d.cast_size) : null,
      tech_notes: d.tech_notes || null,
    })
    if (ok) setOpen(false)
  }

  const input = (key: keyof typeof details, label: string, numeric = false) => (
    <Field label={label}>
      <input
        inputMode={numeric ? 'numeric' : undefined}
        value={details[key]}
        onChange={(e) => setDetails((v) => ({ ...v, [key]: e.target.value }))}
        className="input-shell"
      />
    </Field>
  )

  return (
    <li className="card p-4 flex flex-col gap-3">
      <div className="flex flex-col">
        <span className="t-row text-fg">{item.title}</span>
        {item.author_text && <span className="t-meta">{item.author_text}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={`Status of ${item.title}`}
          value={item.status}
          disabled={busy}
          onChange={(e) => update({ status: e.target.value })}
          className="input-shell !w-auto"
        >
          {statusOptions}
        </select>
        <Button size="sm" variant="ghost" onClick={() => setOpen((v) => !v)}>
          {open ? 'Close' : 'Details'}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={() => run(async () => await createClient().from('repertoire_items').delete().eq('id', item.id))}
        >
          Remove
        </Button>
      </div>
      {open && (
        <form onSubmit={saveDetails} className="flex flex-col gap-3">
          {input('role_text', 'My role')}
          {input('duration_min', 'Length in minutes', true)}
          {input('cast_size', 'People on stage', true)}
          {input('tech_notes', 'Technical notes')}
          <Button type="submit" size="sm" variant="secondary" disabled={busy}>
            Save details
          </Button>
        </form>
      )}
      <ErrorText message={error} />
    </li>
  )
}

export default function RepertoireManager({ userId, items, suggestions }: Props) {
  const { busy, error, setError, run } = useAction()
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [status, setStatus] = useState<RepertoireStatus>('active')
  const desired = items.filter((i) => i.status === 'desired').length

  const insert = (values: Record<string, unknown>) =>
    run(async () => await createClient().from('repertoire_items').insert({ profile_id: userId, ...values }))

  async function add(e: React.FormEvent) {
    e.preventDefault()
    const parsed = repertoireSchema.safeParse({ title, author_text: author, status })
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    const ok = await insert({ ...parsed.data, author_text: parsed.data.author_text || null })
    if (ok) {
      setTitle('')
      setAuthor('')
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {suggestions.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="t-label">From your productions</p>
          {suggestions.map((s) => (
            <div key={s.production_id} className="card p-3 flex flex-col gap-2">
              <Link href={`/p/${s.production_id}`} className="t-body text-fg hover:underline">
                {s.title}
              </Link>
              <div className="flex flex-wrap gap-2">
                {(['active', 'touring_ready', 'retired'] as const).map((value) => (
                  <Button
                    key={value}
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => insert({ production_id: s.production_id, title: s.title, status: value })}
                  >
                    {STATUS_LABELS[value]}
                  </Button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {items.length > 0 && (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <Item key={item.id} item={item} />
          ))}
        </ul>
      )}

      <form onSubmit={add} className="card p-4 flex flex-col gap-3">
        <Field label="Title">
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="input-shell" />
        </Field>
        <Field label="Author (optional)">
          <input value={author} onChange={(e) => setAuthor(e.target.value)} className="input-shell" />
        </Field>
        <Field label="Status" helpText={`Up to ${MAX_DESIRED} works you want to do (${desired} used)`}>
          <select value={status} onChange={(e) => setStatus(e.target.value as RepertoireStatus)} className="input-shell">
            {statusOptions}
          </select>
        </Field>
        <ErrorText message={error} />
        <Button type="submit" variant="secondary" disabled={busy}>
          Add to repertoire
        </Button>
      </form>
    </div>
  )
}
