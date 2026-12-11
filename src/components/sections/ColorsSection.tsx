import { NumberSlider } from '../NumberSlider';
import { ToggleSwitch } from '../ToggleSwitch';
import { BoxParams, ComputedDimensions } from '../../types/cad';

interface ColorsSectionProps {
  params: BoxParams;
  dimensions: ComputedDimensions;
  onChange: (next: BoxParams) => void;
}

export function ColorsSection({
  params,
  dimensions,
  onChange,
}: ColorsSectionProps) {
  const { colors } = params;

  const updateColors = (patch: Partial<BoxParams['colors']>) => {
    onChange({
      ...params,
      colors: { ...colors, ...patch },
    });
  };

  return (
    <div className="section-stack">
      <div className="section-heading">
        <h2>Kolory (3MF / STL ZIP)</h2>
      </div>

      <div className="color-grid">
        <label className="color-item">
          <span>Korpus</span>
          <input
            type="color"
            value={colors.body}
            onChange={(e) => updateColors({ body: e.target.value })}
          />
        </label>
        <label className="color-item">
          <span>Dno</span>
          <input
            type="color"
            value={colors.bottom}
            onChange={(e) => updateColors({ bottom: e.target.value })}
          />
        </label>
        <label className="color-item">
          <span>Przegrody</span>
          <input
            type="color"
            value={colors.dividers}
            onChange={(e) => updateColors({ dividers: e.target.value })}
          />
        </label>
        <label className="color-item">
          <span>Pokrywka</span>
          <input
            type="color"
            value={colors.lid}
            onChange={(e) => updateColors({ lid: e.target.value })}
          />
        </label>
        <label className="color-item">
          <span>Wzór / uchwyt</span>
          <input
            type="color"
            value={colors.pattern}
            onChange={(e) => updateColors({ pattern: e.target.value })}
          />
        </label>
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
