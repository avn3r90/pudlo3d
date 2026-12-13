import React from 'react';
import type { BoxParams, CornerClipMode, CornerClipSettings } from '../../types/cad';
import { NumberSlider } from '../NumberSlider';
import { VisualToggleCard } from './VisualToggleCard';

interface ClipsSectionProps {
  params: BoxParams;
  simpleMode: boolean;
  onChange: (next: BoxParams) => void;
}

export const ClipsSection: React.FC<ClipsSectionProps> = ({
  params,
  simpleMode,
  onChange,
}) => {
  const c = params.clips;

  const updateClips = (patch: Partial<CornerClipSettings>) => {
    onChange({
      ...params,
      clips: { ...c, ...patch },
    });
  };

  return (
    <div className="section-body">
      <div className="section-heading">
        <h2>Łączniki</h2>
      </div>

      <VisualToggleCard
        kind="clips"
        title="Nakładki spinające pudełka"
        description="Łącznik 4 rogów (układ 2×2) oraz łącznik środka 2 ścianek (układ 1×2) nakładane od góry — druk na płasko bez podpór."
        checked={c.enabled}
        onChange={(enabled) => updateClips({ enabled })}
      />

      {c.enabled && (
        <>
          <div className="sub-group">
            <span className="field-label">Rodzaj łącznika</span>
            <div className="segmented-3">
              {(
                [
                  { id: '4_corners', label: '4 rogi (2×2)' },
                  { id: '2_walls', label: '2 ścianki (1×2)' },
                  { id: 'both', label: 'Oba naraz' },
                ] as Array<{ id: CornerClipMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={c.mode === m.id ? 'active' : ''}
                  onClick={() => updateClips({ mode: m.id })}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="sub-group">
            <span className="field-label">Dopasowanie do pudełek</span>
            <div className="segmented-2">
              <button
                type="button"
                className={c.useBoxDims ? 'active' : ''}
                onClick={() => updateClips({ useBoxDims: true })}
              >
                Z pudełka ({params.wallThickness} / {params.cornerRadius} mm)
              </button>
              <button
                type="button"
                className={!c.useBoxDims ? 'active' : ''}
                onClick={() =>
                  updateClips({
                    useBoxDims: false,
                    targetWallThickness: params.wallThickness,
                    targetCornerRadius: params.cornerRadius,
                  })
                }
              >
                Własna grubość i róg
              </button>
            </div>
          </div>

          {!c.useBoxDims && (
            <div className="sub-group">
              <NumberSlider
                label="Grubość ścianki pudełek"
                value={c.targetWallThickness}
                min={0.8}
                max={6.0}
                step={0.1}
                onChange={(targetWallThickness) =>
                  updateClips({ targetWallThickness })
                }
              />
              <NumberSlider
                label="Zaokrąglenie narożników pudełek"
                value={c.targetCornerRadius}
                min={0}
                max={20}
                step={0.5}
                onChange={(targetCornerRadius) =>
                  updateClips({ targetCornerRadius })
                }
              />
            </div>
          )}

          <NumberSlider
            label="Wysokość zahaczenia"
            value={c.height}
            min={4}
            max={40}
            step={1}
            onChange={(height) => updateClips({ height })}
          />

          <NumberSlider
            label="Luz pasowania łącznika"
            value={c.clearance}
            min={0.05}
            max={0.8}
            step={0.05}
            hint="0,2 mm — standardowe pasowanie na wcisk; 0,15 mm — ciasne."
            onChange={(clearance) => updateClips({ clearance })}
          />

          {!simpleMode && (
            <>
              <NumberSlider
                label="Długość ramienia / szerokość"
                value={c.armLength}
                min={10}
                max={45}
                step={1}
                onChange={(armLength) => updateClips({ armLength })}
              />
              <NumberSlider
                label="Grubość ścianek łącznika"
                value={c.clipThickness}
                min={1.0}
                max={4.0}
                step={0.2}
                onChange={(clipThickness) => updateClips({ clipThickness })}
              />
            </>
          )}
        </>
      )}
    </div>
  );
};
