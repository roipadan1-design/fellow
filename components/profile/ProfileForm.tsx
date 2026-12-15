'use client'

import { useState, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Field from '@/components/ui/Field'
import Button from '@/components/ui/Button'
import Chip from '@/components/ui/Chip'
import TextInput from '@/components/profile/form/TextInput'
import MediaFields from '@/components/profile/form/MediaFields'
import LinkFields from '@/components/profile/form/LinkFields'
import { profileSchema, type ProfileFormData } from '@/lib/schemas/profile'
import { createClient } from '@/lib/supabase/client'
import type { Profile, VocabEntry, Market } from '@/lib/types'

interface ProfileFormProps {
  initialProfile: Profile | null
  userId: string
  // Rule 4: options come from the `vocab` and `markets` tables, fetched by the page.
  disciplineOptions: VocabEntry[]
  cities: Pick<Market, 'slug' | 'display_name'>[]
}

type TextField =
  | 'handle'
  | 'full_name'
  | 'role_label'
  | 'locations'
  | 'base_city'
  | 'current_city_until'
  | 'available_from'
  | 'showreel_url'

function toFormData(p: Profile | null): ProfileFormData {
  return {
    handle: p?.handle || '',
    full_name: p?.full_name || '',
    role_label: p?.role_label || '',
    disciplines: p?.disciplines || [],
    bio: p?.bio || '',
    locations: p?.locations ? p.locations.join(', ') : '',
    base_city: p?.base_city || '',
    current_city: p?.current_city || '',
    current_city_until: p?.current_city_until || '',
    open_for_collab: p?.open_for_collab || false,
    available_from: p?.available_from || '',
    showreel_url: p?.showreel_url || '',
    instagram: p?.social_links?.instagram || '',
    website: p?.social_links?.website || '',
    spotify: p?.social_links?.spotify || '',
    soundcloud: p?.social_links?.soundcloud || '',
    bandcamp: p?.social_links?.bandcamp || '',
    youtube: p?.social_links?.youtube || '',
    vimeo: p?.social_links?.vimeo || '',
    field_visibility: p?.field_visibility || {},
    is_public: p?.is_public || false,
    gallery: p?.gallery || [],
  }
}

export default function ProfileForm({ initialProfile, userId, disciplineOptions, cities }: ProfileFormProps) {
  const router = useRouter()
  const [formData, setFormData] = useState<ProfileFormData>(() => toFormData(initialProfile))
  const [avatarUrl, setAvatarUrl] = useState<string>(initialProfile?.avatar_url || '')
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  // One ref per schema field, keyed by the string zod reports in `issue.path[0]`, so a
  // failed save scrolls to the first offending field.
  const fieldRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const register = useCallback(
    (key: string) => (el: HTMLDivElement | null) => {
      fieldRefs.current[key] = el
    },
    [],
  )

  function handleChange<K extends keyof ProfileFormData>(field: K, value: ProfileFormData[K]) {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  function toggleDiscipline(value: string) {
    setFormData((prev) => ({
      ...prev,
      disciplines: prev.disciplines.includes(value)
        ? prev.disciplines.filter((d) => d !== value)
        : [...prev.disciplines, value],
    }))
  }

  function focusField(key?: string) {
    if (!key) return
    const el = fieldRefs.current[key]
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.querySelector<HTMLElement>('input, textarea, select')?.focus()
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)
    setSaveSuccess(false)

    const result = profileSchema.safeParse(formData)
    if (!result.success) {
      const formatted: Record<string, string> = {}
      result.error.issues.forEach((issue) => {
        if (issue.path[0]) formatted[issue.path[0].toString()] = issue.message
      })
      setErrors(formatted)
      const count = Object.keys(formatted).length
      const plural = count === 1 ? '' : 's'
      setFormError(`Fix ${count} field${plural} above before saving: see the highlighted field${plural}.`)
      focusField(result.error.issues[0]?.path[0]?.toString())
      return
    }

    setSaving(true)
    const { error } = await createClient()
      .from('profiles')
      .update({
        handle: formData.handle,
        full_name: formData.full_name,
        role_label: formData.role_label || '',
        disciplines: formData.disciplines,
        bio: formData.bio || '',
        avatar_url: avatarUrl,
        locations: formData.locations
          ? formData.locations.split(',').map((l) => l.trim()).filter(Boolean)
          : [],
        base_city: formData.base_city?.trim() || null,
        current_city: formData.current_city || null,
        current_city_until: formData.current_city_until || null,
        open_for_collab: formData.open_for_collab,
        available_from: formData.available_from || null,
        showreel_url: formData.showreel_url || '',
        social_links: {
          instagram: formData.instagram || '',
          website: formData.website || '',
          spotify: formData.spotify || '',
          soundcloud: formData.soundcloud || '',
          bandcamp: formData.bandcamp || '',
          youtube: formData.youtube || '',
          vimeo: formData.vimeo || '',
        },
        field_visibility: formData.field_visibility,
        is_public: formData.is_public,
        gallery: formData.gallery,
      })
      .eq('id', userId)

    setSaving(false)

    if (error) {
      setFormError(error.message)
      return
    }
    setErrors({})
    setSaveSuccess(true)
    setTimeout(() => setSaveSuccess(false), 4000)
    router.refresh()
  }

  const text = (name: TextField, label: string, extra: { type?: 'text' | 'url' | 'date'; helpText?: string } = {}) => (
    <TextInput
      name={name}
      label={label}
      value={formData[name] ?? ''}
      onChange={(value) => handleChange(name, value)}
      error={errors[name]}
      register={register}
      {...extra}
    />
  )

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <MediaFields
        userId={userId}
        avatarUrl={avatarUrl}
        onAvatar={setAvatarUrl}
        gallery={formData.gallery}
        onGallery={(update) => setFormData((prev) => ({ ...prev, gallery: update(prev.gallery) }))}
        onError={setFormError}
        galleryError={errors.gallery}
        register={register}
      />

      {text('handle', 'Handle')}
      {text('full_name', 'Full name')}
      {text('role_label', 'Role label')}

      <div ref={register('disciplines')}>
        <Field label="Disciplines" error={errors.disciplines}>
          <div className="flex flex-wrap gap-2">
            {disciplineOptions.map((d) => (
              <Chip
                key={d.value}
                active={formData.disciplines.includes(d.value)}
                onClick={() => toggleDiscipline(d.value)}
              >
                {d.label}
              </Chip>
            ))}
            {disciplineOptions.length === 0 && <span className="t-meta">No disciplines available.</span>}
          </div>
        </Field>
      </div>

      <div ref={register('bio')}>
        <Field label="Bio" error={errors.bio}>
          <textarea
            rows={4}
            value={formData.bio}
            onChange={(e) => handleChange('bio', e.target.value)}
            className="input-shell !h-auto py-3 resize-none"
          />
        </Field>
      </div>

      {text('base_city', 'Base city', { helpText: 'Where you usually work from' })}
      {text('locations', 'Locations (comma-separated)')}

      <div ref={register('current_city')}>
        <Field label="Current city" error={errors.current_city} helpText="Pilot cities: where you are right now.">
          <select
            value={formData.current_city}
            onChange={(e) => handleChange('current_city', e.target.value)}
            className="input-shell"
          >
            <option value="">Not set</option>
            {cities.map((m) => (
              <option key={m.slug} value={m.slug}>
                {m.display_name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {text('current_city_until', 'Current city until', { type: 'date' })}

      <div ref={register('open_for_collab')} className="flex items-center gap-3 py-1">
        <input
          type="checkbox"
          id="open_for_collab"
          checked={formData.open_for_collab}
          onChange={(e) => handleChange('open_for_collab', e.target.checked)}
          className="w-4 h-4 accent-fg"
        />
        <label htmlFor="open_for_collab" className="t-body text-fg cursor-pointer">
          Open for collaboration
        </label>
      </div>

      {text('available_from', 'Available from', { type: 'date' })}
      {text('showreel_url', 'Showreel URL', { type: 'url' })}

      <LinkFields data={formData} onChange={handleChange} errors={errors} register={register} />

      <div ref={register('is_public')} className="flex flex-col gap-1 py-1">
        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            id="is_public"
            checked={formData.is_public}
            onChange={(e) => handleChange('is_public', e.target.checked)}
            className="w-4 h-4 accent-fg"
          />
          <label htmlFor="is_public" className="t-body text-fg cursor-pointer">
            Public profile
          </label>
        </div>
        <p className="t-meta ml-7">Anyone with the link can see this profile.</p>
      </div>

      {/* Sticks to the bottom while the form is on screen; feedback sits above the button. */}
      <div className="sticky bottom-[calc(56px+env(safe-area-inset-bottom))] md:bottom-0 z-30 bg-surface border-t border-line flex flex-col">
        {(formError || saveSuccess) && (
          <div
            role={formError ? 'alert' : 'status'}
            aria-live="assertive"
            className={`px-4 pt-3 t-body text-sm font-semibold ${formError ? 'text-urgent' : 'text-positive'}`}
          >
            {formError || 'Profile saved.'}
          </div>
        )}
        <div className="p-4">
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </div>
    </form>
  )
}
