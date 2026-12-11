import React from 'react';
import type { BoxParams, ComputedDimensions } from '../../types/cad';
import { makeEvenSplits } from '../../utils/validation';
import { DividerEditor2D } from '../DividerEditor2D';
import { NumberSlider } from '../NumberSlider';
import { ToggleSwitch } from '../ToggleSwitch';
import { VisualToggleCard } from './VisualToggleCard';
import { BUILTIN_CONTOUR_PRESETS } from '../../utils/contourVectorize';

interface DividersSectionProps {
  params: BoxParams;
  dimensions: ComputedDimensions;
  simpleMode: boolean;
  onChange: (next: BoxParams) => void;
}

export const DividersSection: React.FC<DividersSectionProps> = ({
  params,
  dimensions,
  simpleMode,
  onChange,
}) => {
  const update = <K extends keyof BoxParams>(key: K, value: BoxParams[K]) => {
    onChange({ ...params, [key]: value });
  };

  const handleColsChange = (cols: number) => {
    const clamped = Math.max(1, Math.min(8, Math.round(cols)));
    onChange({
      ...params,
      dividerCols: clamped,
      colSplits: makeEvenSplits(clamped),
    });
  };

  const handleRowsChange = (rows: number) => {
    const clamped = Math.max(1, Math.min(8, Math.round(rows)));
    onChange({
      ...params,
      dividerRows: clamped,
      rowSplits: makeEvenSplits(clamped),
    });
  };

  return (
    <div className="section-body">
      <h2 className="section-heading">Organizer z przegrodami</h2>

      <ToggleSwitch
        label="Włącz przegrody organizera"
        checked={params.dividersEnabled}
        onChange={(v) => update('dividersEnabled', v)}
      />

      {params.dividersEnabled && (
        <>
          <NumberSlider
            label="Liczba kolumn"
            value={params.dividerCols}
            min={1}
            max={8}
            step={1}
            unit="szt."
            onChange={handleColsChange}
          />

          <NumberSlider
            label="Liczba rzędów"
            value={params.dividerRows}
            min={1}
            max={8}
            step={1}
            unit="szt."
            onChange={handleRowsChange}
          />

          {!simpleMode && (
            <NumberSlider
              label="Grubość przegród"
              value={params.dividerThickness}
              min={0.8}
              max={5.0}
              step={0.2}
              onChange={(v) => update('dividerThickness', v)}
            />
          )}

          {(params.dividerCols > 1 || params.dividerRows > 1) && (
            <>
              {params.shape === 'rect' && (
                <VisualToggleCard
                  kind="finger_scoop"
                  title="Łatwe wyjmowanie drobiazgów"
                  description="Dodaje łagodną rampę z przodu na dnie każdej komory, żeby wygodnie wysuwać śrubki palcem."
                  checked={params.dividerFingerScoop}
                  onChange={(v) => update('dividerFingerScoop', v)}
                />
              )}
              <DividerEditor2D
                innerWidth={dimensions.innerWidth}
                innerDepth={dimensions.innerDepth}
                dividerThickness={params.dividerThickness}
                colSplits={params.colSplits}
                rowSplits={params.rowSplits}
                onChangeSplits={(colSplits, rowSplits) =>
                  onChange({ ...params, colSplits, rowSplits })
                }
                onResetEven={() =>
                  onChange({
                    ...params,
                    colSplits: makeEvenSplits(params.dividerCols),
                    rowSplits: makeEvenSplits(params.dividerRows),
                  })
                }
              />
            </>
          )}
        </>
      )}

      {!params.split5Parts && (
        <div className="sub-group">
          <VisualToggleCard
            kind="insert_cutout"
            title="Wkładka na kształt przedmiotu"
            description="Wgraj obrys SVG lub wyraźne zdjęcie przedmiotu na jasnym tle — wytniemy dopasowane gniazdo we wkładce."
            checked={params.insertCutout.enabled}
            onChange={(enabled) =>
              onChange({
                ...params,
                insertCutout: { ...params.insertCutout, enabled },
              })
            }
          />

          {params.insertCutout.enabled && (
            <>
              <div className="row-inline">
                <label className="btn-secondary" htmlFor="insert-contour-upload">
                  Wgraj SVG / zdjęcie
                </label>
                <input
                  id="insert-contour-upload"
                  type="file"
                  accept="image/*,.svg"
                  className="sr-only-input"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        onChange({
                          ...params,
                          insertCutout: {
                            ...params.insertCutout,
                            imageDataUrl: reader.result,
                          },
                        });
                      }
                    };
                    reader.readAsDataURL(file);
                    e.target.value = '';
                  }}
                />
              </div>

              <div className="face-grid">
                {BUILTIN_CONTOUR_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`mini-btn${
                      params.insertCutout.imageDataUrl === preset.svgDataUrl
                        ? ' active'
                        : ''
                    }`}
                    onClick={() =>
                      onChange({
                        ...params,
                        insertCutout: {
                          ...params.insertCutout,
                          imageDataUrl: preset.svgDataUrl,
                        },
                      })
                    }
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <NumberSlider
                label="Rzeczywista długość przedmiotu"
                value={params.insertCutout.targetLengthMm}
                min={16}
                max={Math.max(30, Math.round(dimensions.innerWidth - 6))}
                step={1}
                onChange={(targetLengthMm) =>
                  onChange({
                    ...params,
                    insertCutout: { ...params.insertCutout, targetLengthMm },
                  })
                }
              />

              <NumberSlider
                label="Głębokość wycięcia"
                value={params.insertCutout.depthMm}
                min={2}
                max={Math.max(4, Math.round(dimensions.innerHeight - 3))}
                step={0.5}
                onChange={(depthMm) =>
                  onChange({
                    ...params,
                    insertCutout: { ...params.insertCutout, depthMm },
                  })
                }
              />

              <NumberSlider
                label="Luz wokół przedmiotu"
                value={params.insertCutout.clearanceMm}
                min={0.1}
                max={1.5}
                step={0.05}
                onChange={(clearanceMm) =>
                  onChange({
                    ...params,
                    insertCutout: { ...params.insertCutout, clearanceMm },
                  })
                }
              />

              <ToggleSwitch
                label="Wycięcie na palec pośrodku"
                checked={params.insertCutout.fingerNotch}
                onChange={(fingerNotch) =>
                  onChange({
                    ...params,
                    insertCutout: { ...params.insertCutout, fingerNotch },
                  })
                }
              />
            </>
          )}
        </div>
      )}
    </div>
  );
};
