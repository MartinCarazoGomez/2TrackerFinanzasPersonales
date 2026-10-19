import './SiNoToggle.css'

type Props = {
  value: boolean
  onChange: (value: boolean) => void
  ariaLabel: string
  yesClassName?: string
}

export function SiNoToggle({
  value,
  onChange,
  ariaLabel,
  yesClassName = '',
}: Props) {
  return (
    <div className="si-no" role="group" aria-label={ariaLabel}>
      <button
        type="button"
        className={`si-no__btn${value ? ` is-yes ${yesClassName}`.trim() : ''}`}
        aria-pressed={value}
        onClick={() => onChange(true)}
      >
        Sí
      </button>
      <button
        type="button"
        className={`si-no__btn${!value ? ' is-no' : ''}`}
        aria-pressed={!value}
        onClick={() => onChange(false)}
      >
        No
      </button>
    </div>
  )
}
