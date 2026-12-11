import React from 'react';
import type {
  BedSize,
  BoxParams,
  ScoopFaces,
  Split5JointType,
  ToleranceTestTarget,
} from '../../types/cad';
import { NumberSlider } from '../NumberSlider';
import { ToggleSwitch } from '../ToggleSwitch';
import { ToleranceTesterCard } from './ToleranceTesterCard';
import { VisualToggleCard } from './VisualToggleCard';

interface DimensionsSectionProps {
  params: BoxParams;
  bedSize: BedSize;
  simpleMode: boolean;
  onChange: (next: BoxParams) => void;
  onDownloadToleranceTest?: (target: ToleranceTestTarget) => void;
}

export const DimensionsSection: React.FC<DimensionsSectionProps> = ({
  params,
  bedSize,
  simpleMode,
  onChange,
  onDownloadToleranceTest,
}) => {
  const update = <K extends keyof BoxParams>(key: K, value: BoxParams[K]) => {
    onChange({ ...params, [key]: value });
  };

  const bedMax = bedSize === 'none' ? 400 : Number(bedSize);
  const bedMaxH = bedSize === 'none' ? 300 : Number(bedSize);

  return (
    <div className="section-body">
      <h2 className="section-heading">Kształt i wymiary</h2>

      <div className="segmented">
        <button
          type="button"
          className={params.shape === 'rect' ? 'active' : ''}
          onClick={() =>
            onChange({
              ...params,
              shape: 'rect',
              lidType: params.lidType === 'screw' ? 'inset' : params.lidType,
            })
          }
        >
          Prostokątne
        </button>
        <button
          type="button"
          className={params.shape === 'round' ? 'active' : ''}
          onClick={() =>
            onChange({
              ...params,
              shape: 'round',
              lidType:
                params.lidType === 'sliding' ||
                params.lidType === 'sliding_dovetail' ||
                params.lidType === 'hinge'
                  ? 'screw'
                  : params.lidType,
              skadis: { ...params.skadis, enabled: false },
            })
          }
        >
          Okrągłe
        </button>
      </div>

      <div className="segmented">
        <button
          type="button"
          className={params.dimensionMode === 'outer' ? 'active' : ''}
          onClick={() => update('dimensionMode', 'outer')}
        >
          Wymiar zewnętrzny
        </button>
        <button
          type="button"
          className={params.dimensionMode === 'inner' ? 'active' : ''}
          onClick={() => update('dimensionMode', 'inner')}
        >
          Wymiar wewnętrzny
        </button>
      </div>

      <NumberSlider
        label={params.shape === 'round' ? 'Średnica' : 'Szerokość (X)'}
        value={params.width}
        min={20}
        max={bedMax}
        step={1}
        onChange={(v) => update('width', v)}
      />

      {params.shape === 'rect' && (
        <NumberSlider
          label="Głębokość (Y)"
          value={params.depth}
          min={20}
          max={bedMax}
          step={1}
          onChange={(v) => update('depth', v)}
        />
      )}

      <NumberSlider
        label="Wysokość (Z)"
        value={params.height}
        min={10}
        max={bedMaxH}
        step={1}
        onChange={(v) => update('height', v)}
      />

      {!simpleMode && (
        <div className="sub-group">
          <NumberSlider
            label="Grubość ścianek"
            value={params.wallThickness}
            min={0.8}
            max={10}
            step={0.2}
            hint="Dla dyszy 0,4 mm zalecane 1,6–2,4 mm (4–6 obrysów)."
            onChange={(v) => update('wallThickness', v)}
          />

          <NumberSlider
            label="Grubość dna"
            value={params.bottomThickness}
            min={0.8}
            max={10}
            step={0.2}
            onChange={(v) => update('bottomThickness', v)}
          />

          {params.shape === 'rect' && (
            <NumberSlider
              label="Zaokrąglenie narożników"
              value={params.cornerRadius}
              min={0}
              max={40}
              step={0.5}
              onChange={(v) => update('cornerRadius', v)}
            />
          )}
        </div>
      )}

      {params.shape === 'rect' && (
        <div className="sub-group">
          <ToggleSwitch
            label="Wycięcie uchwytowe (koszyk)"
            checked={params.scoopEnabled}
            onChange={(v) => update('scoopEnabled', v)}
          />

          {params.scoopEnabled && (
            <>
              <div className="segmented-3">
                {(
                  [
                    { value: 'front', label: 'Przód' },
                    { value: 'front_back', label: 'Przód i Tył' },
                    { value: 'left_right', label: 'Boki' },
                  ] as { value: ScoopFaces; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={params.scoopFaces === opt.value ? 'active' : ''}
                    onClick={() => update('scoopFaces', opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <NumberSlider
                label="Szerokość wycięcia"
                value={params.scoopWidth}
                min={16}
                max={180}
                step={2}
                onChange={(v) => update('scoopWidth', v)}
              />
              <NumberSlider
                label="Głębokość wycięcia"
                value={params.scoopDepth}
                min={6}
                max={60}
                step={1}
                onChange={(v) => update('scoopDepth', v)}
              />
            </>
          )}

          {params.lidType === 'none' && (
            <ToggleSwitch
              label="Pogrubiona górna krawędź"
              checked={params.topRimEnabled}
              onChange={(v) => update('topRimEnabled', v)}
            />
          )}

          {!params.split5Parts && (
            <VisualToggleCard
              kind="bottom_chamfer"
              title="Gładki dół bez rozlania"
              description="Ścina dolną krawędź pod kątem 45° (0,45 mm), dzięki czemu pierwsza warstwa ze stołu nie haczy."
              checked={params.bottomChamferEnabled}
              onChange={(v) => update('bottomChamferEnabled', v)}
            />
          )}

          {params.lidType === 'none' && !params.split5Parts && (
            <VisualToggleCard
              kind="stacking_lip"
              title="Pudełko na pudełku (piętrowanie)"
              description="Profilowane dno wchodzi w górny otwór takiego samego pudełka poniżej — bez podpór."
              checked={params.stackingLipEnabled}
              onChange={(v) => update('stackingLipEnabled', v)}
            />
          )}

          <ToggleSwitch
            label="Rozdziel na 5 części (druk na płasko)"
            checked={params.split5Parts}
            onChange={(v) => update('split5Parts', v)}
          />

          {params.split5Parts && (
            <>
              <div className="segmented">
                {(
                  [
                    { value: 'tslot', label: 'Złącze T (T-slot)' },
                    { value: 'dovetail', label: 'Jaskółczy ogon' },
                  ] as { value: Split5JointType; label: string }[]
                ).map((j) => (
                  <button
                    key={j.value}
                    type="button"
                    className={params.split5JointType === j.value ? 'active' : ''}
                    onClick={() => update('split5JointType', j.value)}
                  >
                    {j.label}
                  </button>
                ))}
              </div>
              <NumberSlider
                label="Luz złączy (wzmocnione narożniki)"
                value={params.split5Clearance}
                min={0.05}
                max={0.4}
                step={0.05}
                hint="0,15 mm – ciasny wcisk bez kleju; 0,2 mm – łatwiejszy montaż."
                onChange={(v) => update('split5Clearance', v)}
              />
              {onDownloadToleranceTest && (
                <ToleranceTesterCard
                  target="split5"
                  clearance={params.split5Clearance}
                  onDownload={onDownloadToleranceTest}
                />
              )}
            </>
          )}

          {params.shape === 'rect' && !params.split5Parts && (
            <>
              <VisualToggleCard
                kind="gridfinity"
                title="Stopka Gridfinity (siatka 42 mm)"
                description="Dopasowuje rozmiar do standardowej kratki warsztatowej 42×42 mm i dodaje profilowane stopki bez podpór."
                checked={params.gridfinityEnabled}
                onChange={(v) => update('gridfinityEnabled', v)}
              />
              {params.gridfinityEnabled && (
                <>
                  <NumberSlider
                    label="Jednostki szerokości (×42 mm)"
                    value={params.gridfinityUnitsX}
                    min={1}
                    max={6}
                    step={1}
                    unit="j."
                    onChange={(v) => update('gridfinityUnitsX', v)}
                  />
                  <NumberSlider
                    label="Jednostki głębokości (×42 mm)"
                    value={params.gridfinityUnitsY}
                    min={1}
                    max={6}
                    step={1}
                    unit="j."
                    onChange={(v) => update('gridfinityUnitsY', v)}
                  />
                  <ToggleSwitch
                    label="Otwory na magnesy w stopkach (6×2 mm)"
                    checked={params.gridfinityMagnets}
                    onChange={(v) => update('gridfinityMagnets', v)}
                  />
                </>
              )}

              <VisualToggleCard
                kind="drawer_frame"
                title="Regał na szufladki"
                description="Generuje obok pudełka gotową obudowę z półkami pod wybraną liczbę takich szufladek."
                checked={params.drawerFrameEnabled}
                onChange={(v) => update('drawerFrameEnabled', v)}
              />
              {params.drawerFrameEnabled && (
                <>
                  <NumberSlider
                    label="Liczba kolumn szufladek"
                    value={params.drawerCols}
                    min={1}
                    max={4}
                    step={1}
                    unit="szt."
                    onChange={(v) => update('drawerCols', v)}
                  />
                  <NumberSlider
                    label="Liczba pięter (rzędów)"
                    value={params.drawerRows}
                    min={1}
                    max={6}
                    step={1}
                    unit="szt."
                    onChange={(v) => update('drawerRows', v)}
                  />
                  <NumberSlider
                    label="Luz wsuwania szufladki"
                    value={params.drawerClearance}
                    min={0.2}
                    max={1.2}
                    step={0.05}
                    onChange={(v) => update('drawerClearance', v)}
                  />
                </>
              )}
            </>
          )}

          {!params.split5Parts && (
            <>
              <VisualToggleCard
                kind="nfc_pocket"
                title="Kieszonka na tag NFC pod dnem"
                description="Wycina płytką wnękę od spodu pudełka na naklejkę NFC (np. do szybkiego skanowania telefonem)."
                checked={params.nfcPocketEnabled}
                onChange={(v) => update('nfcPocketEnabled', v)}
              />
              {params.nfcPocketEnabled && (
                <NumberSlider
                  label="Średnica tagu NFC"
                  value={params.nfcDiameter}
                  min={14}
                  max={36}
                  step={1}
                  onChange={(v) => update('nfcDiameter', v)}
                />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
