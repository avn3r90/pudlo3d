import React, { useId, useState } from 'react';

interface NumberSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  hint?: string;
  onChange: (value: number) => void;
}

export const NumberSlider: React.FC<NumberSliderProps> = ({
  label,
  value,
  min,
  max,
  step = 0.5,
  unit = 'mm',
  hint,
  onChange,
}) => {
  const inputId = useId();
  const [hintOpen, setHintOpen] = useState(false);
  const isLongHint = Boolean(hint && hint.length > 44);

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const parsed = parseFloat(e.target.value);
    if (!Number.isNaN(parsed)) {
      onChange(parsed);
    }
  };

  return (
    <div className="param-row">
      <div className="param-header">
        <div className="param-label-wrap">
          <label htmlFor={inputId} className="param-label">
            {label}
          </label>
          {isLongHint && (
            <button
              type="button"
              className={`hint-toggle-btn${hintOpen ? ' active' : ''}`}
              aria-expanded={hintOpen}
              aria-label={`Podpowiedź: ${label}`}
              title="Pokaż podpowiedź"
              onClick={() => setHintOpen((o) => !o)}
            >
              ?
            </button>
          )}
        </div>
        <div className="param-input-wrap">
          <input
            id={inputId}
            type="number"
            className="param-number"
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={handleNumberChange}
          />
          <span className="param-unit">{unit}</span>
        </div>
      </div>
      <div className="caliper-wrap">
        <input
          type="range"
          aria-label={label}
          className="param-slider"
          value={Math.min(max, Math.max(min, value))}
          min={min}
          max={max}
          step={step}
          onChange={(e) => onChange(parseFloat(e.target.value))}
        />
      </div>
      {hint && (!isLongHint || hintOpen) && (
        <span className="param-hint">{hint}</span>
      )}
    </div>
  );
};
