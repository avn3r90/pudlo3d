import { NumberSlider } from '../NumberSlider';
import { ToggleSwitch } from '../ToggleSwitch';
import { BoxParams } from '../../types/cad';

interface SkadisPresetsSectionProps {
  params: BoxParams;
  simpleMode: boolean;
  onChange: (next: BoxParams) => void;
}

const DEFAULT_TILT = {
  enabled: false,
  width: 104.6,
  depth: 58,
  height: 86,
  wallThickness: 2.0,
  clearance: 0.4,
  tiltAngleDeg: 38,
  includeLockPin: true,
};

export function SkadisPresetsSection({
  params,
  simpleMode,
  onChange,
}: SkadisPresetsSectionProps) {
  const tilt = params.skadisTiltDrawer ?? DEFAULT_TILT;

  const updateTilt = (patch: Partial<typeof DEFAULT_TILT>) => {
    onChange({
      ...params,
      skadisTiltDrawer: { ...tilt, ...patch },
    });
  };

  return (
    <div className="section-stack">
      <div className="section-heading">
        <h2>Skadis — gotowce</h2>
      </div>

      <p className="hint-text">
        Gotowe, parametryczne modele pod tablicę IKEA SKÅDIS wykorzystujące
        skalibrowane haczyki (4,60 × 5,00 × 4,80 mm).
      </p>

      <div className="sub-group">
        <div className="section-heading">
          <h3>Szufladka uchylna (Tilt Drawer)</h3>
          <ToggleSwitch
            label="Włącz szufladkę uchylną Skadis"
            checked={tilt.enabled}
            onChange={(enabled) => updateTilt({ enabled })}
          />
        </div>

        {!tilt.enabled ? (
          <p className="hint-text">
            Generuje obudowę z haczykami SKÅDIS, uchylną szufladkę z zawiasem
            bez podpór i ogranicznikiem wychyłu oraz opcjonalny klin blokujący.
            W widoku „Rozłożone” zobaczysz otwartą szufladkę pod kątem.
          </p>
        ) : (
          <>
            <NumberSlider
              label="Szerokość obudowy"
              value={tilt.width}
              min={50}
              max={240}
              step={0.2}
              onChange={(width) => updateTilt({ width })}
              hint="Domyślnie 104,6 mm (pasuje do siatki SKÅDIS co 20 mm)."
            />

            <NumberSlider
              label="Głębokość obudowy"
              value={tilt.depth}
              min={35}
              max={120}
              step={1}
              onChange={(depth) => updateTilt({ depth })}
            />

            <NumberSlider
              label="Wysokość obudowy"
              value={tilt.height}
              min={45}
              max={160}
              step={1}
              onChange={(height) => updateTilt({ height })}
            />

            {!simpleMode && (
              <>
                <NumberSlider
                  label="Grubość ścianek"
                  value={tilt.wallThickness}
                  min={1.4}
                  max={4.0}
                  step={0.2}
                  onChange={(wallThickness) => updateTilt({ wallThickness })}
                />

                <NumberSlider
                  label="Luz pasowania szufladki"
                  value={tilt.clearance}
                  min={0.2}
                  max={1.0}
                  step={0.05}
                  onChange={(clearance) => updateTilt({ clearance })}
                  hint="0,4 mm zapewnia swobodne uchylanie bez zacinania."
                />

                <NumberSlider
                  label="Kąt uchylenia (podgląd Rozłożone)"
                  value={tilt.tiltAngleDeg}
                  min={15}
                  max={55}
                  step={1}
                  unit="°"
                  onChange={(tiltAngleDeg) => updateTilt({ tiltAngleDeg })}
                />
              </>
            )}

            <ToggleSwitch
              label="Klin blokujący SKÅDIS (zapobiega wypięciu)"
              checked={tilt.includeLockPin}
              onChange={(includeLockPin) => updateTilt({ includeLockPin })}
            />
          </>
        )}
      </div>
    </div>
  );
}
