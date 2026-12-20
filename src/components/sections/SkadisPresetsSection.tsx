import { NumberSlider } from '../NumberSlider';
import { ToggleSwitch } from '../ToggleSwitch';
import { SkadisEditor2D } from '../SkadisEditor2D';
import { BoxParams } from '../../types/cad';
import { computeDimensions } from '../../utils/validation';
import { computeSkadisBackGrid } from '../../utils/skadisLayout';

interface SkadisPresetsSectionProps {
  params: BoxParams;
  simpleMode: boolean;
  onChange: (next: BoxParams) => void;
}

type ReadyModelId =
  | 'none'
  | 'tilt_drawer'
  | 'pull_drawer'
  | 'modular_bin'
  | 'compact_box'
  | 'mini_drawer'
  | 'storage_tower';

const DEFAULT_READY = {
  activeModel: 'none' as ReadyModelId,
  disabledHooks: [] as string[],
  tiltDrawer: {
    width: 104.6,
    depth: 58,
    height: 86,
    wallThickness: 2.2,
    clearance: 0.4,
    tiltAngleDeg: 32,
    antiLiftLock: true,
    compartments: 1,
    dividerHeightPercent: 100,
  },
  pullDrawer: {
    width: 85,
    depth: 58,
    height: 60,
    wallThickness: 2.0,
    clearance: 0.3,
    includeLockPin: true,
    compartments: 1,
    dividerHeightPercent: 100,
  },
  modularBin: {
    width: 60,
    depth: 34,
    height: 50,
    frontHeight: 28,
    wallThickness: 2.0,
    interlockSides: true,
    compartments: 1,
    dividerHeightPercent: 100,
  },
  compactBox: {
    width: 75,
    depth: 77,
    height: 50,
    cornerRadius: 8,
    wallThickness: 2.2,
    frontScoop: false,
    compartments: 1,
    dividerHeightPercent: 100,
  },
  miniDrawer: {
    width: 39,
    depth: 60,
    height: 39,
    wallThickness: 1.8,
    clearance: 0.3,
    compartments: 1,
    dividerHeightPercent: 100,
  },
  storageTower: {
    side: 'left' as 'left' | 'right',
    levels: 4,
    width: 92,
    depth: 58,
    levelHeight: 20,
    wallThickness: 2.0,
    clearance: 0.3,
    includeDivider: false,
    compartments: 1,
    dividerHeightPercent: 100,
    includeLabel: true,
    antiLiftLock: false,
  },
};

const READY_ITEMS: Array<{ id: ReadyModelId; label: string }> = [
  { id: 'none', label: 'Brak' },
  { id: 'tilt_drawer', label: 'Szufladka uchylna' },
  { id: 'pull_drawer', label: 'Szufladka wysuwana' },
  { id: 'modular_bin', label: 'Pojemnik modułowy' },
  { id: 'compact_box', label: 'Pojemnik kompaktowy' },
  { id: 'mini_drawer', label: 'Mini-szufladka 40 mm' },
  { id: 'storage_tower', label: 'Wieża obrotowa' },
];

export function SkadisPresetsSection({
  params,
  simpleMode,
  onChange,
}: SkadisPresetsSectionProps) {
  const ready = params.skadisReady ?? DEFAULT_READY;
  const activeModel: ReadyModelId = ready.activeModel;
  const disabledHooks = ready.disabledHooks ?? [];

  const selectModel = (model: ReadyModelId) => {
    onChange({
      ...params,
      skadisReady: {
        ...ready,
        activeModel: model,
        disabledHooks: [],
      },
    });
  };

  const toggleReadyHook = (slotId: string) => {
    const exists = disabledHooks.includes(slotId);
    const nextDisabled = exists
      ? disabledHooks.filter((id) => id !== slotId)
      : [...disabledHooks, slotId];
    onChange({
      ...params,
      skadisReady: {
        ...ready,
        activeModel,
        disabledHooks: nextDisabled,
      },
    });
  };

  const resetReadyHooks = () => {
    onChange({
      ...params,
      skadisReady: {
        ...ready,
        activeModel,
        disabledHooks: [],
      },
    });
  };

  const updatePull = (patch: Partial<typeof DEFAULT_READY.pullDrawer>) => {
    onChange({
      ...params,
      skadisReady: {
        ...ready,
        activeModel: 'pull_drawer',
        pullDrawer: { ...ready.pullDrawer, ...patch },
      },
    });
  };

  const updateModular = (patch: Partial<typeof DEFAULT_READY.modularBin>) => {
    onChange({
      ...params,
      skadisReady: {
        ...ready,
        activeModel: 'modular_bin',
        modularBin: { ...ready.modularBin, ...patch },
      },
    });
  };

  const updateCompact = (patch: Partial<typeof DEFAULT_READY.compactBox>) => {
    onChange({
      ...params,
      skadisReady: {
        ...ready,
        activeModel: 'compact_box',
        compactBox: { ...ready.compactBox, ...patch },
      },
    });
  };

  const tiltCfg = ready.tiltDrawer ?? DEFAULT_READY.tiltDrawer;
  const updateTilt = (patch: Partial<typeof DEFAULT_READY.tiltDrawer>) => {
    onChange({
      ...params,
      skadisReady: {
        ...ready,
        activeModel: 'tilt_drawer',
        tiltDrawer: { ...tiltCfg, ...patch },
      },
    });
  };

  const miniDrawerCfg = ready.miniDrawer ?? DEFAULT_READY.miniDrawer;
  const updateMiniDrawer = (patch: Partial<typeof DEFAULT_READY.miniDrawer>) => {
    onChange({
      ...params,
      skadisReady: {
        ...ready,
        activeModel: 'mini_drawer',
        miniDrawer: { ...miniDrawerCfg, ...patch },
      },
    });
  };

  const towerCfg = ready.storageTower ?? DEFAULT_READY.storageTower;
  const updateTower = (patch: Partial<typeof DEFAULT_READY.storageTower>) => {
    onChange({
      ...params,
      skadisReady: {
        ...ready,
        activeModel: 'storage_tower',
        storageTower: { ...towerCfg, ...patch },
      },
    });
  };

  const renderCompartmentControls = (
    compartments: number | undefined,
    dividerHeightPercent: number | undefined,
    onChange: (patch: { compartments?: number; dividerHeightPercent?: number }) => void
  ) => {
    const count = compartments ?? 1;
    return (
      <>
        <NumberSlider
          label="Przegródki (komory)"
          value={count}
          min={1}
          max={6}
          step={1}
          unit=" szt."
          onChange={(v) => onChange({ compartments: v })}
        />
        {count > 1 && (
          <NumberSlider
            label="Wysokość przegródek"
            value={dividerHeightPercent ?? 100}
            min={40}
            max={100}
            step={5}
            unit="%"
            onChange={(v) => onChange({ dividerHeightPercent: v })}
          />
        )}
      </>
    );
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
        <span className="field-label">Wybierz model SKÅDIS</span>
        <div className="segmented-2">
          {READY_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={activeModel === item.id ? 'active' : ''}
              onClick={() => selectModel(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {activeModel === 'none' && (
        <p className="hint-text">
          Wybierz jeden z gotowych modeli powyżej, aby wygenerować go na stole
          z pełną parametryzacją wymiarów.
        </p>
      )}

      {activeModel === 'tilt_drawer' && (
        <div className="sub-group">
          <NumberSlider
            label="Szerokość"
            value={tiltCfg.width}
            min={50}
            max={240}
            step={0.2}
            onChange={(width) => updateTilt({ width })}
          />
          <NumberSlider
            label="Głębokość"
            value={tiltCfg.depth}
            min={40}
            max={120}
            step={1}
            onChange={(depth) => updateTilt({ depth })}
          />
          <NumberSlider
            label="Wysokość"
            value={tiltCfg.height}
            min={55}
            max={160}
            step={1}
            onChange={(height) => updateTilt({ height })}
          />
          {!simpleMode && (
            <>
              <NumberSlider
                label="Grubość ścianek"
                value={tiltCfg.wallThickness}
                min={1.0}
                max={4.0}
                step={0.2}
                onChange={(wallThickness) => updateTilt({ wallThickness })}
              />
              <NumberSlider
                label="Luz pasowania"
                value={tiltCfg.clearance}
                min={0.2}
                max={1.0}
                step={0.05}
                onChange={(clearance) => updateTilt({ clearance })}
              />
              <NumberSlider
                label="Kąt uchylenia (podgląd Rozłożone)"
                value={tiltCfg.tiltAngleDeg}
                min={15}
                max={38}
                step={1}
                unit="°"
                onChange={(tiltAngleDeg) => updateTilt({ tiltAngleDeg })}
              />
            </>
          )}
          <ToggleSwitch
            label="Blokada przed uniesieniem (dolny zatrzask SKÅDIS)"
            checked={tiltCfg.antiLiftLock !== false}
            onChange={(antiLiftLock) => updateTilt({ antiLiftLock })}
          />
          {renderCompartmentControls(tiltCfg.compartments, tiltCfg.dividerHeightPercent, updateTilt)}
        </div>
      )}

      {activeModel === 'pull_drawer' && (
        <div className="sub-group">
          <NumberSlider
            label="Szerokość obudowy"
            value={ready.pullDrawer.width}
            min={50}
            max={200}
            step={1}
            onChange={(width) => updatePull({ width })}
          />
          <NumberSlider
            label="Głębokość obudowy"
            value={ready.pullDrawer.depth}
            min={35}
            max={120}
            step={1}
            onChange={(depth) => updatePull({ depth })}
          />
          <NumberSlider
            label="Wysokość obudowy"
            value={ready.pullDrawer.height}
            min={40}
            max={150}
            step={1}
            onChange={(height) => updatePull({ height })}
          />
          {!simpleMode && (
            <>
              <NumberSlider
                label="Grubość ścianek"
                value={ready.pullDrawer.wallThickness}
                min={1.0}
                max={4.0}
                step={0.2}
                onChange={(wallThickness) => updatePull({ wallThickness })}
              />
              <NumberSlider
                label="Luz pasowania szufladki"
                value={ready.pullDrawer.clearance}
                min={0.15}
                max={0.8}
                step={0.05}
                onChange={(clearance) => updatePull({ clearance })}
              />
            </>
          )}
          <ToggleSwitch
            label="Klin blokujący SKÅDIS"
            checked={ready.pullDrawer.includeLockPin}
            onChange={(includeLockPin) => updatePull({ includeLockPin })}
          />
          {renderCompartmentControls(
            ready.pullDrawer.compartments,
            ready.pullDrawer.dividerHeightPercent,
            updatePull
          )}
        </div>
      )}

      {activeModel === 'modular_bin' && (
        <div className="sub-group">
          <NumberSlider
            label="Szerokość modułu (co 20 mm)"
            value={ready.modularBin.width}
            min={40}
            max={160}
            step={20}
            onChange={(width) => updateModular({ width })}
            hint="Standardowe moduły: 40, 60 lub 80 mm."
          />
          <NumberSlider
            label="Głębokość"
            value={ready.modularBin.depth}
            min={24}
            max={100}
            step={1}
            onChange={(depth) => updateModular({ depth })}
          />
          <NumberSlider
            label="Wysokość"
            value={ready.modularBin.height}
            min={30}
            max={120}
            step={1}
            onChange={(height) => updateModular({ height })}
          />
          {!simpleMode && (
            <NumberSlider
              label="Grubość ścianek"
              value={ready.modularBin.wallThickness}
              min={1.0}
              max={3.5}
              step={0.2}
              onChange={(wallThickness) => updateModular({ wallThickness })}
            />
          )}
          <ToggleSwitch
            label="Boczne łączenie modułów (jaskółczy ogon)"
            checked={ready.modularBin.interlockSides}
            onChange={(interlockSides) => updateModular({ interlockSides })}
          />
          {renderCompartmentControls(
            ready.modularBin.compartments,
            ready.modularBin.dividerHeightPercent,
            updateModular
          )}
        </div>
      )}

      {activeModel === 'compact_box' && (
        <div className="sub-group">
          <NumberSlider
            label="Szerokość"
            value={ready.compactBox.width}
            min={45}
            max={200}
            step={1}
            onChange={(width) => updateCompact({ width })}
          />
          <NumberSlider
            label="Głębokość"
            value={ready.compactBox.depth}
            min={35}
            max={140}
            step={1}
            onChange={(depth) => updateCompact({ depth })}
          />
          <NumberSlider
            label="Wysokość"
            value={ready.compactBox.height}
            min={30}
            max={140}
            step={1}
            onChange={(height) => updateCompact({ height })}
          />
          <NumberSlider
            label="Zaokrąglenie narożników"
            value={ready.compactBox.cornerRadius}
            min={1}
            max={20}
            step={0.5}
            onChange={(cornerRadius) => updateCompact({ cornerRadius })}
          />
          {!simpleMode && (
            <NumberSlider
              label="Grubość ścianek"
              value={ready.compactBox.wallThickness}
              min={1.0}
              max={4.0}
              step={0.2}
              onChange={(wallThickness) => updateCompact({ wallThickness })}
            />
          )}
          <ToggleSwitch
            label="Wycięcie uchwytowe na froncie"
            checked={ready.compactBox.frontScoop}
            onChange={(frontScoop) => updateCompact({ frontScoop })}
          />
          {renderCompartmentControls(
            ready.compactBox.compartments,
            ready.compactBox.dividerHeightPercent,
            updateCompact
          )}
        </div>
      )}

      {activeModel === 'mini_drawer' && (
        <div className="sub-group">
          <NumberSlider
            label="Szerokość (1 kolumna = 39 mm)"
            value={miniDrawerCfg.width}
            min={30}
            max={120}
            step={1}
            onChange={(width) => updateMiniDrawer({ width })}
          />
          <NumberSlider
            label="Głębokość"
            value={miniDrawerCfg.depth}
            min={35}
            max={100}
            step={1}
            onChange={(depth) => updateMiniDrawer({ depth })}
          />
          <NumberSlider
            label="Wysokość"
            value={miniDrawerCfg.height}
            min={30}
            max={100}
            step={1}
            onChange={(height) => updateMiniDrawer({ height })}
          />
          {!simpleMode && (
            <>
              <NumberSlider
                label="Grubość ścianek"
                value={miniDrawerCfg.wallThickness}
                min={1.0}
                max={3.5}
                step={0.2}
                onChange={(wallThickness) => updateMiniDrawer({ wallThickness })}
              />
              <NumberSlider
                label="Luz szufladki"
                value={miniDrawerCfg.clearance}
                min={0.15}
                max={0.8}
                step={0.05}
                onChange={(clearance) => updateMiniDrawer({ clearance })}
              />
            </>
          )}
          {renderCompartmentControls(
            miniDrawerCfg.compartments,
            miniDrawerCfg.dividerHeightPercent,
            updateMiniDrawer
          )}
        </div>
      )}

      {activeModel === 'storage_tower' && (
        <div className="sub-group">
          <div className="sub-group">
            <span className="field-label">Strona otwierania</span>
            <div className="segmented-2">
              <button
                type="button"
                className={towerCfg.side === 'left' ? 'active' : ''}
                onClick={() => updateTower({ side: 'left' })}
              >
                Lewo
              </button>
              <button
                type="button"
                className={towerCfg.side === 'right' ? 'active' : ''}
                onClick={() => updateTower({ side: 'right' })}
              >
                Prawo
              </button>
            </div>
          </div>
          <NumberSlider
            label="Liczba poziomów (pięter)"
            value={towerCfg.levels}
            min={1}
            max={6}
            step={1}
            unit="szt."
            onChange={(levels) => updateTower({ levels })}
          />
          <NumberSlider
            label="Szerokość wzdłuż tablicy"
            value={towerCfg.width}
            min={55}
            max={160}
            step={1}
            onChange={(width) => updateTower({ width })}
          />
          <NumberSlider
            label="Głębokość od tablicy"
            value={towerCfg.depth}
            min={40}
            max={110}
            step={1}
            onChange={(depth) => updateTower({ depth })}
          />
          <NumberSlider
            label="Wysokość szufladki"
            value={towerCfg.levelHeight}
            min={14}
            max={40}
            step={1}
            onChange={(levelHeight) => updateTower({ levelHeight })}
          />
          {!simpleMode && (
            <>
              <NumberSlider
                label="Grubość ścianek"
                value={towerCfg.wallThickness}
                min={1.0}
                max={3.5}
                step={0.2}
                onChange={(wallThickness) => updateTower({ wallThickness })}
              />
              <NumberSlider
                label="Luz osi obrotu"
                value={towerCfg.clearance}
                min={0.15}
                max={0.8}
                step={0.05}
                onChange={(clearance) => updateTower({ clearance })}
              />
            </>
          )}
          {renderCompartmentControls(
            towerCfg.compartments ?? (towerCfg.includeDivider ? 2 : 1),
            towerCfg.dividerHeightPercent,
            (patch) =>
              updateTower({
                ...patch,
                includeDivider:
                  patch.compartments !== undefined
                    ? patch.compartments > 1
                    : towerCfg.includeDivider,
              })
          )}
          <ToggleSwitch
            label="Plakietka / etykieta na froncie"
            checked={towerCfg.includeLabel}
            onChange={(includeLabel) => updateTower({ includeLabel })}
          />
          <ToggleSwitch
            label="Dolny zatrzask anty-uniesieniowy (anti-lift)"
            checked={Boolean(towerCfg.antiLiftLock)}
            onChange={(antiLiftLock) => updateTower({ antiLiftLock })}
          />
        </div>
      )}

      {activeModel !== 'none' && (() => {
        const backDims = (() => {
          switch (activeModel) {
            case 'tilt_drawer':
              return {
                w: tiltCfg.width,
                h: tiltCfg.height,
                wall: tiltCfg.wallThickness,
                bottom: tiltCfg.wallThickness,
                r: 0,
              };
            case 'pull_drawer':
              return {
                w: ready.pullDrawer.width,
                h: ready.pullDrawer.height,
                wall: ready.pullDrawer.wallThickness,
                bottom: ready.pullDrawer.wallThickness,
                r: 0,
              };
            case 'modular_bin':
              return {
                w: ready.modularBin.width,
                h: ready.modularBin.height,
                wall: ready.modularBin.wallThickness,
                bottom: ready.modularBin.wallThickness,
                r: 0,
              };
            case 'compact_box':
              return {
                w: ready.compactBox.width,
                h: ready.compactBox.height,
                wall: ready.compactBox.wallThickness,
                bottom: ready.compactBox.wallThickness,
                r: ready.compactBox.cornerRadius,
              };
            case 'mini_drawer':
              return {
                w: miniDrawerCfg.width,
                h: miniDrawerCfg.height,
                wall: miniDrawerCfg.wallThickness,
                bottom: miniDrawerCfg.wallThickness,
                r: 0,
              };
            case 'storage_tower':
              return {
                w: towerCfg.width,
                h:
                  towerCfg.wallThickness * 2 +
                  towerCfg.levels * towerCfg.levelHeight +
                  (towerCfg.levels + 1) * towerCfg.clearance,
                wall: towerCfg.wallThickness,
                bottom: towerCfg.wallThickness,
                r: 0,
              };
          }
        })();

        const slots = computeSkadisBackGrid(
          backDims.w,
          backDims.h,
          backDims.wall,
          backDims.bottom,
          params.skadis.spacingX,
          params.skadis.spacingY,
          params.skadis.slotHeight,
          disabledHooks,
          backDims.r
        );

        return (
          <div className="sub-group">
            <SkadisEditor2D
              params={params}
              dimensions={computeDimensions(params)}
              slotsOverride={slots}
              wallWidth={backDims.w}
              wallHeight={backDims.h}
              bottomThickness={backDims.bottom}
              disabledCount={disabledHooks.length}
              onToggleSlot={toggleReadyHook}
              onResetAll={resetReadyHooks}
            />
          </div>
        );
      })()}
    </div>
  );
}
