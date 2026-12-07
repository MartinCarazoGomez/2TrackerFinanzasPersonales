import {
  RANGE_PRESETS,
  presetTitle,
  type RangePresetId,
} from '../lib/patrimonioSeries'
import './RangeSlider.css'

type Props = {
  value: RangePresetId
  onChange: (id: RangePresetId) => void
}

export function RangeSlider({ value, onChange }: Props) {
  const index = Math.max(
    0,
    RANGE_PRESETS.findIndex((preset) => preset.id === value),
  )
  const fill = (index / (RANGE_PRESETS.length - 1)) * 100

  return (
    <div className="range-slider">
      <div className="range-slider__head">
        <span>Periodo</span>
        <strong>{presetTitle(value)}</strong>
      </div>
      <input
        className="range-slider__input"
        type="range"
        min={0}
        max={RANGE_PRESETS.length - 1}
        step={1}
        value={index}
        aria-valuetext={RANGE_PRESETS[index]?.label}
        aria-label="Periodo del gráfico"
        style={{ ['--fill' as string]: `${fill}%` }}
        onChange={(e) => {
          const next = RANGE_PRESETS[Number(e.target.value)]
          if (next) onChange(next.id)
        }}
      />
      <div className="range-slider__labels" role="radiogroup" aria-label="Atajos de periodo">
        {RANGE_PRESETS.map((preset) => {
          const active = preset.id === value
          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={active}
              className={active ? 'is-active' : undefined}
              onClick={() => onChange(preset.id)}
            >
              {preset.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
