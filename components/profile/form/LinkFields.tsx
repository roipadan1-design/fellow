import TextInput from '@/components/profile/form/TextInput'
import type { ProfileFormData } from '@/lib/schemas/profile'

const LINKS = [
  { key: 'instagram', label: 'Instagram', type: 'text' },
  { key: 'website', label: 'Website', type: 'url' },
  { key: 'spotify', label: 'Spotify', type: 'url' },
  { key: 'soundcloud', label: 'SoundCloud', type: 'url' },
  { key: 'bandcamp', label: 'Bandcamp', type: 'url' },
  { key: 'youtube', label: 'YouTube', type: 'url' },
  { key: 'vimeo', label: 'Vimeo', type: 'url' },
] as const

interface LinkFieldsProps {
  data: ProfileFormData
  onChange: <K extends keyof ProfileFormData>(field: K, value: ProfileFormData[K]) => void
  errors: Record<string, string>
  register: (key: string) => (el: HTMLDivElement | null) => void
}

/** Contact links, each with a switch for showing it on the public page. */
export default function LinkFields({ data, onChange, errors, register }: LinkFieldsProps) {
  return (
    <>
      {LINKS.map(({ key, label, type }) => (
        <TextInput
          key={key}
          name={key}
          label={label}
          type={type}
          placeholder={type === 'url' ? 'https://' : undefined}
          value={data[key] ?? ''}
          onChange={(value) => onChange(key, value)}
          error={errors[key]}
          register={register}
        >
          {data[key] ? (
            <label className="flex items-center gap-2 t-meta cursor-pointer">
              <input
                type="checkbox"
                checked={data.field_visibility[key] !== false}
                onChange={(e) =>
                  onChange('field_visibility', { ...data.field_visibility, [key]: e.target.checked })
                }
                className="w-4 h-4 accent-fg"
              />
              Show {label} on my public page
            </label>
          ) : null}
        </TextInput>
      ))}
    </>
  )
}
