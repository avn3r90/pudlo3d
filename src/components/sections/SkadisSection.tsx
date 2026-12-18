import { NumberSlider } from '../NumberSlider';
import { ToggleSwitch } from '../ToggleSwitch';
import { SkadisEditor2D } from '../SkadisEditor2D';
import { BoxParams, ComputedDimensions, SkadisMountMode } from '../../types/cad';

interface SkadisSectionProps {
  params: BoxParams;
  dimensions: ComputedDimensions;
  simpleMode: boolean;
  onChange: (next: BoxParams) => void;
}

export function SkadisSection({
  params,
  dimensions,
  simpleMode,
  onChange,
}: SkadisSectionProps) {
  const { skadis } = params;

  const updateSkadis = (patch: Partial<BoxParams['skadis']>) => {
    onChange({
      ...params,
      skadis: { ...skadis, ...patch },
    });
  };

  return (
    <div className="section-stack">
      <div className="section-heading">
        <h2>Haczyki IKEA Skadis</h2>
        <ToggleSwitch
          label="Włącz haczyki IKEA Skadis"
          checked={skadis.enabled}
          onChange={(enabled) => updateSkadis({ enabled })}
        />
      </div>

      {!skadis.enabled ? (
        <p className="hint-text">
          Włącz zaczepy Skadis, aby zamontować pudełko na tablicy perforowanej
          IKEA Skadis.
        </p>
      ) : (
        <>
          <div className="sub-group">
            <span className="field-label">Sposób montażu</span>
            <div className="segmented segmented-2">
              {(
                [
                  { id: 'slide_in', label: 'Zsuwane (bez podpór)' },
                  { id: 'integrated', label: 'Zintegrowane' },
                ] as Array<{ id: SkadisMountMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={skadis.mountMode === m.id ? 'active' : ''}
                  onClick={() => updateSkadis({ mountMode: m.id })}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <p className="hint-text">
              {skadis.mountMode === 'slide_in'
                ? 'Zaczepy drukują się osobno na płasko i wsuwają w prowadnicę z tyłu pudełka — zero podpór.'
                : 'Zaczepy są połączone z tylną ścianką pudełka (wymagają podpór pod haczykami).'}
            </p>
          </div>

          <SkadisEditor2D
            params={params}
            dimensions={dimensions}
            onToggleSlot={(slotId) => {
              const current = skadis.disabledSlots ?? [];
              const next = current.includes(slotId)
                ? current.filter((id) => id !== slotId)
                : [...current, slotId];
              updateSkadis({ disabledSlots: next });
            }}
            onResetAll={() => updateSkadis({ disabledSlots: [] })}
          />

          {!simpleMode && (
            <>
              <NumberSlider
                label="Liczba rzędów"
                value={skadis.rows}
                min={1}
                max={4}
                step={1}
                unit="szt."
                onChange={(rows) => updateSkadis({ rows })}
              />
              <NumberSlider
                label="Szerokość otworu tablicy"
                value={skadis.slotWidth}
                min={3}
                max={10}
                step={0.2}
                onChange={(slotWidth) => updateSkadis({ slotWidth })}
              />
              <NumberSlider
                label="Wysokość otworu tablicy"
                value={skadis.slotHeight}
                min={8}
                max={25}
                step={0.5}
                onChange={(slotHeight) => updateSkadis({ slotHeight })}
              />
              <NumberSlider
                label="Grubość płyty Skadis"
                value={skadis.boardThickness}
                min={3}
                max={10}
                step={0.2}
                onChange={(boardThickness) => updateSkadis({ boardThickness })}
              />
              <NumberSlider
                label="Raster poziomy (X)"
                value={skadis.spacingX}
                min={20}
                max={60}
                step={1}
                onChange={(spacingX) => updateSkadis({ spacingX })}
              />
              <NumberSlider
                label="Raster pionowy (Y)"
                value={skadis.spacingY}
                min={20}
                max={60}
                step={1}
                onChange={(spacingY) => updateSkadis({ spacingY })}
              />
              <NumberSlider
                label="Luz zaczepu"
                value={skadis.clearance}
                min={0}
                max={1.5}
                step={0.05}
                onChange={(clearance) => updateSkadis({ clearance })}
              />
            </>
          )}

          <ToggleSwitch
            label="Wspornik skośny przy 1 haku (-20 mm)"
            checked={skadis.staggeredSupport !== false}
            onChange={(staggeredSupport) => updateSkadis({ staggeredSupport })}
          />
        </>
      )}
    </div>
  );
}
