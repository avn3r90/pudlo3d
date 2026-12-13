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
  | 'singlebox'
  | 'mini_drawer'
  | 'flat_pack';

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

const DEFAULT_READY = {
  activeModel: 'none' as ReadyModelId,
  disabledHooks: [] as string[],
  pullDrawer: {
    width: 85,
    depth: 58,
    height: 60,
    wallThickness: 2.0,
    clearance: 0.3,
    includeLockPin: true,
  },
  modularBin: {
    width: 60,
    depth: 34,
    height: 50,
    frontHeight: 28,
    wallThickness: 2.0,
    interlockSides: true,
  },
  compactBox: {
    width: 75,
    depth: 77,
    height: 50,
    cornerRadius: 8,
    wallThickness: 2.2,
    frontScoop: true,
  },
  singlebox: {
    width: 119.5,
    depth: 40,
    height: 96,
    wallThickness: 2.2,
    clearance: 0.3,
  },
  miniDrawer: {
    width: 39,
    depth: 60,
    height: 39,
    wallThickness: 1.8,
    clearance: 0.3,
  },
  flatPack: {
    width: 45,
    depth: 60,
    height: 60,
    wallThickness: 2.4,
    clearance: 0.25,
  },
};

const READY_ITEMS: Array<{ id: ReadyModelId; label: string }> = [
  { id: 'none', label: 'Brak' },
  { id: 'tilt_drawer', label: 'Szufladka uchylna' },
  { id: 'pull_drawer', label: 'Szufladka wysuwana' },
  { id: 'modular_bin', label: 'Pojemnik modułowy' },
  { id: 'compact_box', label: 'Pojemnik kompaktowy' },
  { id: 'singlebox', label: 'Pudełko z klapką' },
  { id: 'mini_drawer', label: 'Mini-szufladka 40 mm' },
  { id: 'flat_pack', label: 'Składane na płasko' },
];

export function SkadisPresetsSection({
  params,
  simpleMode,
  onChange,
}: SkadisPresetsSectionProps) {
  const tilt = params.skadisTiltDrawer ?? DEFAULT_TILT;
  const ready = params.skadisReady ?? DEFAULT_READY;

  const activeModel: ReadyModelId = tilt.enabled
    ? 'tilt_drawer'
    : ready.activeModel;

  const selectModel = (model: ReadyModelId) => {
    onChange({
      ...params,
      skadisTiltDrawer: {
        ...tilt,
        enabled: model === 'tilt_drawer',
      },
      skadisReady: {
        ...ready,
        activeModel: model,
        disabledHooks: [],
      },
    });
  };

  const disabledHooks = ready.disabledHooks ?? [];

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

  const updateTilt = (patch: Partial<typeof DEFAULT_TILT>) => {
    onChange({
      ...params,
      skadisTiltDrawer: { ...tilt, ...patch },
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

  const singleboxCfg = ready.singlebox ?? DEFAULT_READY.singlebox;
  const miniDrawerCfg = ready.miniDrawer ?? DEFAULT_READY.miniDrawer;
  const flatPackCfg = ready.flatPack ?? DEFAULT_READY.flatPack;

  const updateSinglebox = (patch: Partial<typeof DEFAULT_READY.singlebox>) => {
    onChange({
      ...params,
      skadisReady: {
        ...ready,
        activeModel: 'singlebox',
        singlebox: { ...singleboxCfg, ...patch },
      },
    });
  };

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

  const updateFlatPack = (patch: Partial<typeof DEFAULT_READY.flatPack>) => {
    onChange({
      ...params,
      skadisReady: {
        ...ready,
        activeModel: 'flat_pack',
        flatPack: { ...flatPackCfg, ...patch },
      },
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
          Wybierz jeden z gotowych modeli powyżej, aby wygenerować go obok
          pudełka z pełną parametryzacją wymiarów.
        </p>
      )}

      {activeModel === 'tilt_drawer' && (
        <div className="sub-group">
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
                min={1.4}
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
            label="Wysokość tylnej ścianki"
            value={ready.modularBin.height}
            min={30}
            max={120}
            step={1}
            onChange={(height) => updateModular({ height })}
          />
          <NumberSlider
            label="Wysokość obniżonego frontu"
            value={ready.modularBin.frontHeight}
            min={15}
            max={Math.max(15, ready.modularBin.height - 6)}
            step={1}
            onChange={(frontHeight) => updateModular({ frontHeight })}
          />
          {!simpleMode && (
            <NumberSlider
              label="Grubość ścianek"
              value={ready.modularBin.wallThickness}
              min={1.4}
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
              min={1.4}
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
        </div>
      )}

      {activeModel === 'singlebox' && (
        <div className="sub-group">
          <NumberSlider
            label="Szerokość"
            value={singleboxCfg.width}
            min={60}
            max={200}
            step={0.5}
            onChange={(width) => updateSinglebox({ width })}
            hint="Domyślnie 119,5 mm (3 kolumny SKÅDIS)."
          />
          <NumberSlider
            label="Głębokość"
            value={singleboxCfg.depth}
            min={28}
            max={100}
            step={1}
            onChange={(depth) => updateSinglebox({ depth })}
          />
          <NumberSlider
            label="Wysokość całkowita"
            value={singleboxCfg.height}
            min={50}
            max={160}
            step={1}
            onChange={(height) => updateSinglebox({ height })}
          />
          {!simpleMode && (
            <>
              <NumberSlider
                label="Grubość ścianek"
                value={singleboxCfg.wallThickness}
                min={1.4}
                max={4.0}
                step={0.2}
                onChange={(wallThickness) => updateSinglebox({ wallThickness })}
              />
              <NumberSlider
                label="Luz klapki"
                value={singleboxCfg.clearance}
                min={0.15}
                max={0.8}
                step={0.05}
                onChange={(clearance) => updateSinglebox({ clearance })}
              />
            </>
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
                min={1.2}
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
        </div>
      )}

      {activeModel === 'flat_pack' && (
        <div className="sub-group">
          <NumberSlider
            label="Szerokość"
            value={flatPackCfg.width}
            min={35}
            max={160}
            step={1}
            onChange={(width) => updateFlatPack({ width })}
          />
          <NumberSlider
            label="Głębokość"
            value={flatPackCfg.depth}
            min={35}
            max={120}
            step={1}
            onChange={(depth) => updateFlatPack({ depth })}
          />
          <NumberSlider
            label="Wysokość"
            value={flatPackCfg.height}
            min={35}
            max={120}
            step={1}
            onChange={(height) => updateFlatPack({ height })}
          />
          {!simpleMode && (
            <NumberSlider
              label="Grubość ścianek"
              value={flatPackCfg.wallThickness}
              min={1.8}
              max={4.0}
              step={0.2}
              onChange={(wallThickness) => updateFlatPack({ wallThickness })}
            />
          )}
        </div>
      )}

      {activeModel !== 'none' && (() => {
        const backDims = (() => {
          switch (activeModel) {
            case 'tilt_drawer':
              return { w: tilt.width, h: tilt.height, wall: tilt.wallThickness, bottom: 14, r: 0 };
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
            case 'singlebox':
              return {
                w: singleboxCfg.width,
                h: singleboxCfg.height * 0.84,
                wall: singleboxCfg.wallThickness,
                bottom: singleboxCfg.wallThickness,
                r: 0,
              };
            case 'mini_drawer':
              return {
                w: miniDrawerCfg.width,
                h: miniDrawerCfg.height,
                wall: miniDrawerCfg.wallThickness,
                bottom: miniDrawerCfg.wallThickness,
                r: 0,
              };
            case 'flat_pack':
              return {
                w: flatPackCfg.width,
                h: flatPackCfg.height,
                wall: flatPackCfg.wallThickness,
                bottom: flatPackCfg.wallThickness,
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
