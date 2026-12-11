import React from 'react';
import type { BoxParams, ComputedDimensions } from '../../types/cad';
import { makeEvenSplits } from '../../utils/validation';
import { DividerEditor2D } from '../DividerEditor2D';
import { NumberSlider } from '../NumberSlider';
import { ToggleSwitch } from '../ToggleSwitch';
import { VisualToggleCard } from './VisualToggleCard';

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

          <NumberSlider
            label="Wysokość przegródek"
            value={params.dividerHeightPercent ?? 100}
            min={10}
            max={100}
            step={5}
            unit="%"
            hint={`~${Math.round(
              (Math.max(2, dimensions.innerHeight - (params.lidType !== 'none' ? params.lidThickness + 1 : 0)) *
                (params.dividerHeightPercent ?? 100)) /
                100
            )} mm (100% = pełna wysokość wnętrza)`}
            onChange={(v) => update('dividerHeightPercent', v)}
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
    </div>
  );
};
