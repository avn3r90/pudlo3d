import { NumberSlider } from '../NumberSlider';
import { ToggleSwitch } from '../ToggleSwitch';
import { BoxParams } from '../../types/cad';

interface SkadisPresetsSectionProps {
  params: BoxParams;
  simpleMode: boolean;
  onChange: (next: BoxParams) => void;
}

type ReadyModelId = 'none' | 'tilt_drawer' | 'pull_drawer' | 'modular_bin' | 'compact_box';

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
};

const READY_ITEMS: Array<{ id: ReadyModelId; label: string }> = [
  { id: 'none', label: 'Brak' },
  { id: 'tilt_drawer', label: 'Szufladka uchylna' },
  { id: 'pull_drawer', label: 'Szufladka wysuwana' },
  { id: 'modular_bin', label: 'Pojemnik modułowy' },
  { id: 'compact_box', label: 'Pojemnik kompaktowy' },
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
    </div>
  );
}
