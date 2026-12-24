import { useId } from 'react'
export function Field({
  label,
  value,
  onChange,
  multiline = false,
  type = 'text',
  disabled = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  multiline?: boolean
  type?: string
  disabled?: boolean
}) {
  const id = useId()
  const shared = {
    id,
    defaultValue: value,
    disabled,
    onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (e.target.value !== value) onChange(e.target.value)
    },
  }
  return (
    <label className="text-field" htmlFor={id}>
      <span>{label}</span>
      {multiline ? (
        <textarea key={value} {...shared} />
      ) : (
        <input key={value} {...shared} type={type} />
      )}
    </label>
  )
}
