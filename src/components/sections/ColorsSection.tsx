import { useState } from 'react';
import { NumberSlider } from '../NumberSlider';
import { ToggleSwitch } from '../ToggleSwitch';
import { BoxParams, ComputedDimensions } from '../../types/cad';

interface ColorsSectionProps {
  params: BoxParams;
  dimensions: ComputedDimensions;
  onChange: (next: BoxParams) => void;
}

type ColorTargetKey = 'body' | 'bottom' | 'dividers' | 'lid' | 'pattern';

const COLOR_TARGETS: Array<{ key: ColorTargetKey; label: string }> = [
  { key: 'body', label: 'Korpus' },
  { key: 'bottom', label: 'Dno' },
  { key: 'dividers', label: 'Przegrody' },
  { key: 'lid', label: 'Pokrywka' },
  { key: 'pattern', label: 'Wzór / uchwyt' },
];

const FILAMENT_SWATCHES: Array<{
  id: string;
  label: string;
  cssToken: string;
  fallback: string;
}> = [
  { id: 'white', label: 'Biały PLA', cssToken: '--pla-white', fallback: '#F4F4F0' },
  { id: 'black', label: 'Czarny PLA', cssToken: '--pla-black', fallback: '#22252A' },
  { id: 'gray', label: 'Szary PLA', cssToken: '--pla-gray', fallback: '#8F9794' },
  { id: 'wood', label: 'Drewno PLA', cssToken: '--pla-wood', fallback: '#B8693D' },
  { id: 'red', label: 'Czerwony PLA', cssToken: '--pla-red', fallback: '#C83E37' },
  { id: 'yellow', label: 'Żółty PLA', cssToken: '--pla-yellow', fallback: '#E0A82E' },
  { id: 'green', label: 'Zielony PLA', cssToken: '--pla-green', fallback: '#2F7A57' },
];

export function ColorsSection({
  params,
  dimensions,
  onChange,
}: ColorsSectionProps) {
  const { colors } = params;
  const [activeTarget, setActiveTarget] = useState<ColorTargetKey>('body');

  const updateColors = (patch: Partial<BoxParams['colors']>) => {
    onChange({
      ...params,
      colors: { ...colors, ...patch },
    });
  };

  const applySwatch = (cssToken: string, fallback: string) => {
    const val =
      getComputedStyle(document.documentElement)
        .getPropertyValue(cssToken)
        .trim() || fallback;
    updateColors({ [activeTarget]: val });
  };

  return (
    <div className="section-stack">
      <div className="section-heading">
        <h2>Kolory (3MF / STL ZIP)</h2>
      </div>

      <div className="color-grid">
        {COLOR_TARGETS.map((item) => (
          <div
            key={item.key}
            className={`color-item${activeTarget === item.key ? ' is-target' : ''}`}
          >
            <button
              type="button"
              className="color-target-btn"
              onClick={() => setActiveTarget(item.key)}
              aria-pressed={activeTarget === item.key}
            >
              {item.label}
            </button>
            <input
              type="color"
              aria-label={`Kolor: ${item.label}`}
              value={colors[item.key]}
              onFocus={() => setActiveTarget(item.key)}
              onChange={(e) => updateColors({ [item.key]: e.target.value })}
            />
          </div>
        ))}
      </div>

      <div className="sub-group">
        <span className="field-label">
          Próbki filamentów ({COLOR_TARGETS.find((t) => t.key === activeTarget)?.label})
        </span>
        <div className="filament-swatch-row" role="group" aria-label="Próbki filamentów PLA">
          {FILAMENT_SWATCHES.map((sw) => (
            <button
              key={sw.id}
              type="button"
              className={`filament-swatch swatch-${sw.id}`}
              title={sw.label}
              aria-label={sw.label}
              onClick={() => applySwatch(sw.cssToken, sw.fallback)}
            />
          ))}
        </div>
      </div>

      <div className="sub-group">
        <div className="row-inline">
          <span className="field-label">Pasek dekoracyjny</span>
          <ToggleSwitch
            label="Włącz pasek dekoracyjny"
            checked={colors.stripeEnabled}
            onChange={(stripeEnabled) => updateColors({ stripeEnabled })}
          />
        </div>
        {colors.stripeEnabled && (
          <>
            <label className="color-item">
              <span>Kolor paska</span>
              <input
                type="color"
                value={colors.stripeColor}
                onChange={(e) => updateColors({ stripeColor: e.target.value })}
              />
            </label>
            <NumberSlider
              label="Położenie paska Z"
              value={colors.stripeZ}
              min={params.bottomThickness + 2}
              max={Math.max(10, dimensions.outerHeight - 4)}
              step={1}
              onChange={(stripeZ) => updateColors({ stripeZ })}
            />
            <NumberSlider
              label="Wysokość paska"
              value={colors.stripeHeight}
              min={1}
              max={30}
              step={0.5}
              onChange={(stripeHeight) => updateColors({ stripeHeight })}
            />
          </>
        )}
      </div>

      <div className="sub-group">
        <div className="row-inline">
          <span className="field-label">Dwukolorowe wnętrze (wkładka)</span>
          <ToggleSwitch
            label="Włącz dwukolorowe wnętrze"
            checked={colors.dualShellEnabled}
            onChange={(dualShellEnabled) => updateColors({ dualShellEnabled })}
          />
        </div>
        {colors.dualShellEnabled && (
          <>
            <label className="color-item">
              <span>Kolor wkładki (wnętrza)</span>
              <input
                type="color"
                value={colors.innerShellColor}
                onChange={(e) =>
                  updateColors({ innerShellColor: e.target.value })
                }
              />
            </label>
            <NumberSlider
              label="Luz pasowania wkładki"
              value={colors.dualShellClearance}
              min={0.05}
              max={0.6}
              step={0.05}
              onChange={(dualShellClearance) =>
                updateColors({ dualShellClearance })
              }
            />
            <div className="row-inline">
              <span className="field-label">Drukuj osłonkę osobno</span>
              <ToggleSwitch
                label="Drukuj osłonkę osobno"
                checked={colors.dualShellSeparatePrint}
                onChange={(dualShellSeparatePrint) =>
                  updateColors({ dualShellSeparatePrint })
                }
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
