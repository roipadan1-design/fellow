'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Button from '@/components/ui/Button'
import Field from '@/components/ui/Field'
import ErrorText from '@/components/production/ErrorText'
import { insertColleague, resolveColleague, type Colleague } from '@/components/production/addColleague'
import { createClient } from '@/lib/supabase/client'
import { colleagueSchema, creditSchema, productionSchema, type ProductionFormData } from '@/lib/schemas/credits'
import type { VocabEntry } from '@/lib/types'

interface Props {
  userId: string
  roles: VocabEntry[]
  disciplines: VocabEntry[]
}

const EMPTY: ProductionFormData = {
  title: '',
  year: '',
  discipline: '',
  venue_text: '',
  city: '',
  source_url: '',
  description: '',
}

export default function NewProductionForm({ userId, roles, disciplines }: Props) {
  const router = useRouter()
  const [form, setForm] = useState<ProductionFormData>(EMPTY)
  const [venues, setVenues] = useState<{ source_id: string; name: string }[]>([])
  const [venueId, setVenueId] = useState<string | null>(null)
  const [role, setRole] = useState('')
  const [detail, setDetail] = useState('')
  const [colleagues, setColleagues] = useState<Colleague[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [createdId, setCreatedId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const set = (key: keyof ProductionFormData, value: string) => setForm((f) => ({ ...f, [key]: value }))

  async function searchVenue(name: string) {
    set('venue_text', name)
    const known = venues.find((v) => v.name === name)
    setVenueId(known?.source_id ?? null)
    if (known || name.trim().length < 2) return
    const { data, error } = await createClient()
      .from('sources')
      .select('source_id, name')
      .ilike('name', `%${name.trim().replace(/[%_]/g, '\\$&')}%`)
      .limit(8)
    if (error) {
      setFormError(`Could not search venues: ${error.message}`)
      return
    }
    setVenues(data ?? [])
  }

  const setColleague = (index: number, patch: Partial<Colleague>) =>
    setColleagues((list) => list.map((c, i) => (i === index ? { ...c, ...patch } : c)))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)

    const production = productionSchema.safeParse(form)
    const own = creditSchema.safeParse({ role, role_detail: detail })
    const next: Record<string, string> = {}
    if (!production.success) {
      for (const issue of production.error.issues) next[String(issue.path[0])] = issue.message
    }
    if (!own.success) next.role = own.error.issues[0].message
    const others: Colleague[] = []
    for (const c of colleagues) {
      const parsed = colleagueSchema.safeParse(c)
      if (parsed.success) others.push(parsed.data)
      else next.colleagues = `${c.who || 'A colleague'}: ${parsed.error.issues[0].message}`
    }
    setErrors(next)
    if (!production.success || !own.success || Object.keys(next).length > 0) {
      setFormError('Check the highlighted fields.')
      return
    }

    setBusy(true)
    const supabase = createClient()

    // Resolve every handle before writing anything, so a typo does not leave half a record.
    const resolved = []
    for (const c of others) {
      const { target, error } = await resolveColleague(supabase, c.who)
      if (!target) {
        setBusy(false)
        setFormError(error)
        return
      }
      resolved.push({ colleague: c, target })
    }

    const p = production.data
    const { data: created, error: createError } = await supabase
      .from('productions')
      .insert({
        title: p.title,
        year: p.year ? Number(p.year) : null,
        discipline: p.discipline || null,
        venue_source_id: venueId,
        venue_text: p.venue_text || null,
        city: p.city || null,
        source_url: p.source_url || null,
        description: p.description || null,
        created_by: userId,
      })
      .select('id')
      .single()
    if (createError) {
      setBusy(false)
      setFormError(createError.message)
      return
    }
    const productionId = created.id as string

    const { error: creditError } = await supabase.from('credits').insert({
      production_id: productionId,
      profile_id: userId,
      role: own.data.role,
      role_detail: own.data.role_detail || null,
      status: 'self_declared',
      added_by: userId,
    })
    const failures: string[] = creditError ? [creditError.message] : []
    if (!creditError) {
      for (const { colleague, target } of resolved) {
        const { error } = await insertColleague(supabase, productionId, userId, colleague, target)
        if (error) failures.push(error.message)
      }
    }

    setBusy(false)
    if (failures.length > 0) {
      setCreatedId(productionId)
      setFormError(`The production was saved, but: ${failures.join(' ')}`)
      return
    }
    router.push(`/p/${productionId}`)
    router.refresh()
  }

  const roleOptions = (
    <>
      <option value="">Pick a role</option>
      {roles.map((r) => (
        <option key={r.value} value={r.value}>
          {r.label}
        </option>
      ))}
    </>
  )

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Title" error={errors.title}>
        <input value={form.title} onChange={(e) => set('title', e.target.value)} className="input-shell" />
      </Field>
      <Field label="Year" error={errors.year}>
        <input inputMode="numeric" value={form.year} onChange={(e) => set('year', e.target.value)} className="input-shell" />
      </Field>
      <Field label="Field" error={errors.discipline}>
        <select value={form.discipline} onChange={(e) => set('discipline', e.target.value)} className="input-shell">
          <option value="">Not set</option>
          {disciplines.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Venue" error={errors.venue_text} helpText="Pick a listed venue or type your own">
        <input
          list="venue-options"
          value={form.venue_text}
          onChange={(e) => searchVenue(e.target.value)}
          className="input-shell"
        />
      </Field>
      <datalist id="venue-options">
        {venues.map((v) => (
          <option key={v.source_id} value={v.name} />
        ))}
      </datalist>
      <Field label="City" error={errors.city}>
        <input value={form.city} onChange={(e) => set('city', e.target.value)} className="input-shell" />
      </Field>
      <Field label="Link (optional)" error={errors.source_url} helpText="A page about the work">
        <input type="url" value={form.source_url} onChange={(e) => set('source_url', e.target.value)} className="input-shell" />
      </Field>
      <Field label="Description (optional)" error={errors.description}>
        <textarea
          rows={3}
          maxLength={500}
          value={form.description}
          onChange={(e) => set('description', e.target.value)}
          className="input-shell !h-auto py-3 resize-none"
        />
      </Field>

      <Field label="My role" error={errors.role}>
        <select value={role} onChange={(e) => setRole(e.target.value)} className="input-shell">
          {roleOptions}
        </select>
      </Field>
      <Field label="Role detail (optional)">
        <input value={detail} maxLength={120} onChange={(e) => setDetail(e.target.value)} className="input-shell" />
      </Field>

      <fieldset className="flex flex-col gap-3">
        <legend className="t-label mb-2">Colleagues</legend>
        {colleagues.map((c, i) => (
          <div key={i} className="card p-3 flex flex-col gap-2">
            <input
              aria-label="Colleague: @handle or name"
              placeholder="@handle or name"
              value={c.who}
              onChange={(e) => setColleague(i, { who: e.target.value })}
              className="input-shell"
            />
            <select
              aria-label="Colleague role"
              value={c.role}
              onChange={(e) => setColleague(i, { role: e.target.value })}
              className="input-shell"
            >
              {roleOptions}
            </select>
            <button
              type="button"
              onClick={() => setColleagues((list) => list.filter((_, j) => j !== i))}
              className="t-meta underline underline-offset-4 w-fit"
            >
              Remove
            </button>
          </div>
        ))}
        <ErrorText message={errors.colleagues ?? null} />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="w-fit"
          onClick={() => setColleagues((list) => [...list, { who: '', role: '', role_detail: '' }])}
        >
          Add a colleague
        </Button>
      </fieldset>

      <ErrorText message={formError} />
      {createdId ? (
        <Link href={`/p/${createdId}`} className="t-body text-fg underline underline-offset-4">
          Open the production
        </Link>
      ) : (
        <Button type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Save production'}
        </Button>
      )}
    </form>
  )
}
