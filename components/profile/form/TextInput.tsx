import Field from '@/components/ui/Field'

interface TextInputProps {
  name: string
  label: string
  value: string
  onChange: (value: string) => void
  register: (key: string) => (el: HTMLDivElement | null) => void
  error?: string
  helpText?: string
  type?: 'text' | 'url' | 'date'
  placeholder?: string
  children?: React.ReactNode
}

/** One labelled input. `register` lets a failed save scroll to the first bad field. */
export default function TextInput({
  name,
  label,
  value,
  onChange,
  register,
  error,
  helpText,
  type = 'text',
  placeholder,
  children,
}: TextInputProps) {
  return (
    <div ref={register(name)} className="flex flex-col gap-1.5">
      <Field label={label} error={error} helpText={helpText}>
        <input
          type={type}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="input-shell"
        />
      </Field>
      {children}
    </div>
  )
}
