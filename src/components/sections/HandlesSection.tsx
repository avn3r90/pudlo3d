import React from 'react';
import type {
  BoxParams,
  ComputedDimensions,
  LidHandleSettings,
  LidHandleShape,
} from '../../types/cad';
import { NumberSlider } from '../NumberSlider';
import { ToggleSwitch } from '../ToggleSwitch';
import { HandleThumbnail } from './VisualThumbnails';

interface HandlesSectionProps {
  params: BoxParams;
  dimensions: ComputedDimensions;
  simpleMode: boolean;
  onChange: (next: BoxParams) => void;
}

const HANDLE_SHAPES: { value: LidHandleShape; label: string }[] = [
  { value: 'arch', label: 'Łuk / Mostek' },
  { value: 'bar', label: 'Pałąk prosty' },
  { value: 'knob', label: 'Gałka okrągła' },
  { value: 'cylinder', label: 'Walec pionowy' },
  { value: 'hex_knob', label: 'Gałka 6-kąt' },
  { value: 'cone', label: 'Stożek (bez podpór)' },
  { value: 'chamfer_bar', label: 'Listwa 45°' },
  { value: 'tab', label: 'Wypustka' },
  { value: 'ring', label: 'Pierścień' },
  { value: 't_handle', label: 'Uchwyt T' },
  { value: 'recess', label: 'Wgłębienie (płasko)' },
];

export const HandlesSection: React.FC<HandlesSectionProps> = ({
  params,
  dimensions,
  simpleMode,
  onChange,
}) => {
  const updateHandle = <K extends keyof LidHandleSettings>(
    key: K,
    value: LidHandleSettings[K]
  ) => {
    onChange({
      ...params,
      lidHandle: {
        ...params.lidHandle,
        [key]: value,
      },
    });
  };

  return (
    <div className="section-body">
      <div className="section-heading">
        <h2>Uchwyty</h2>
        <ToggleSwitch
          label="Włącz uchwyt na pokrywce"
          checked={params.lidHandle.enabled}
          disabled={params.lidType === 'none'}
          onChange={(v) => updateHandle('enabled', v)}
        />
      </div>

      {params.lidType === 'none' ? (
        <p className="hint-text">
          Aby dodać uchwyt, najpierw wybierz typ pokrywki w sekcji{' '}
          <strong>Pokrywka</strong>.
        </p>
      ) : !params.lidHandle.enabled ? (
        <p className="hint-text">
          Włącz uchwyt na pokrywce, aby wybrać jeden z 11 kształtów oraz dopasować
          jego wymiary i położenie.
        </p>
      ) : (
        <>
          <div
            className="svg-tile-grid"
            role="radiogroup"
            aria-label="Kształt uchwytu"
          >
            {HANDLE_SHAPES.map((opt) => {
              const active = params.lidHandle.shape === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`svg-tile${active ? ' active' : ''}`}
                  onClick={() => {
                    const nextHeight =
                      opt.value === 'recess'
                        ? Math.min(
                            params.lidHandle.height,
                            Math.max(
                              0.6,
                              Math.round((params.lidThickness - 0.8) * 10) / 10
                            )
                          )
                        : params.lidHandle.shape === 'recess' &&
                            params.lidHandle.height < 4
                          ? 12
                          : params.lidHandle.height;
                    onChange({
                      ...params,
                      lidHandle: {
                        ...params.lidHandle,
                        shape: opt.value,
                        height: nextHeight,
                      },
                    });
                  }}
                >
                  <HandleThumbnail shape={opt.value} />
                  <span className="svg-tile-label">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <NumberSlider
            label="Szerokość / Średnica uchwytu"
            value={params.lidHandle.width}
            min={8}
            max={Math.max(20, Math.round(dimensions.lidOuterWidth - 6))}
            step={1}
            onChange={(v) => updateHandle('width', v)}
          />

          <NumberSlider
            label="Grubość / Głębokość (Y)"
            value={params.lidHandle.depth}
            min={4}
            max={40}
            step={0.5}
            onChange={(v) => updateHandle('depth', v)}
          />

          <NumberSlider
            label={
              params.lidHandle.shape === 'recess'
                ? 'Głębokość wgłębienia'
                : 'Wysokość uchwytu'
            }
            value={params.lidHandle.height}
            min={params.lidHandle.shape === 'recess' ? 0.6 : 3}
            max={params.lidHandle.shape === 'recess' ? 5 : 40}
            step={params.lidHandle.shape === 'recess' ? 0.2 : 1}
            onChange={(v) => updateHandle('height', v)}
          />

          {!simpleMode && (
            <>
              <NumberSlider
                label="Przesunięcie X (0 = środek)"
                value={params.lidHandle.offsetX}
                min={-Math.max(10, Math.round(dimensions.lidOuterWidth / 2 - 8))}
                max={Math.max(10, Math.round(dimensions.lidOuterWidth / 2 - 8))}
                step={1}
                onChange={(v) => updateHandle('offsetX', v)}
              />

              <NumberSlider
                label="Przesunięcie Y (0 = środek)"
                value={params.lidHandle.offsetY}
                min={-Math.max(10, Math.round(dimensions.lidOuterDepth / 2 - 8))}
                max={Math.max(10, Math.round(dimensions.lidOuterDepth / 2 - 8))}
                step={1}
                onChange={(v) => updateHandle('offsetY', v)}
              />
            </>
          )}

          <p className="hint-text">
            Możesz także złapać i przeciągać uchwyt bezpośrednio na pokrywce w
            podglądzie 3D (z przyciąganiem do środka).
          </p>
        </>
      )}
    </div>
  );
};
