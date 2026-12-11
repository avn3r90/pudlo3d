import React from 'react';
import type { BoxParams, ComputedDimensions } from '../../types/cad';
import { BUILTIN_CONTOUR_PRESETS } from '../../utils/contourVectorize';
import { NumberSlider } from '../NumberSlider';
import { ToggleSwitch } from '../ToggleSwitch';
import { VisualToggleCard } from './VisualToggleCard';

interface InsertSectionProps {
  params: BoxParams;
  dimensions: ComputedDimensions;
  onChange: (next: BoxParams) => void;
}

export const InsertSection: React.FC<InsertSectionProps> = ({
  params,
  dimensions,
  onChange,
}) => {
  return (
    <div className="section-body">
      <div className="section-heading">
        <h2>Wkładka</h2>
      </div>

      {params.split5Parts ? (
        <p className="hint-text">
          Wkładka na kształt przedmiotu jest wyłączona w trybie podziału pudełka
          na 5 części.
        </p>
      ) : (
        <>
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
        </>
      )}
    </div>
  );
};
