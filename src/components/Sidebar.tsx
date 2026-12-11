import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  Box,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileArchive,
  FileBox,
  FolderOpen,
  Grid3X3,
  Layers,
  Moon,
  Palette,
  Plus,
  Save,
  Sun,
  Trash2,
  Type,
} from 'lucide-react';
import type {
  BedSize,
  BoxParams,
  ColorSettings,
  LidHandleSettings,
  LidHandleShape,
  LidType,
  PatternFaces,
  PatternMode,
  PatternType,
  ScoopFaces,
  SkadisSettings,
  Split5JointType,
  TextAlignX,
  TextAlignY,
  TextEngraveSettings,
  TextFace,
  ValidationResult,
} from '../types/cad';
import { QUICK_SYMBOLS, TEXT_FONTS } from '../utils/textVectorize';
import {
  PRESETS,
  type PresetItem,
  loadCustomPresets,
  mergeWithDefaultParams,
  saveCustomPresets,
} from '../utils/presets';
import { makeEvenSplits } from '../utils/validation';
import { CollapsibleCard } from './CollapsibleCard';
import { DividerEditor2D } from './DividerEditor2D';
import { NumberSlider } from './NumberSlider';
import { SkadisEditor2D } from './SkadisEditor2D';

interface SidebarProps {
  version: string;
  params: BoxParams;
  bedSize: BedSize;
  validation: ValidationResult;
  canExport: boolean;
  isMobile: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenMobilePreview: () => void;
  onChange: (next: BoxParams) => void;
  onExportStl: () => void;
  onExportStlZip: () => void;
  onExport3mf: () => void;
  onSaveJson: () => void;
}

const LID_OPTIONS: { value: LidType; label: string }[] = [
  { value: 'none', label: 'Brak' },
  { value: 'inset', label: 'Na rancie' },
  { value: 'overfit', label: 'Nakładana' },
  { value: 'sliding', label: 'Wsuwana' },
  { value: 'sliding_dovetail', label: 'Jaskółczy ogon' },
  { value: 'screw', label: 'Gwint (okrągłe)' },
  { value: 'hinge', label: 'Zawias (bez śrubek)' },
];

const HANDLE_SHAPES: { value: LidHandleShape; label: string }[] = [
  { value: 'arch', label: 'Łuk / Mostek' },
  { value: 'bar', label: 'Pałąk prosty' },
  { value: 'knob', label: 'Gałka okrągła' },
  { value: 'hex_knob', label: 'Gałka 6-kąt' },
  { value: 'cone', label: 'Stożek (bez podpór)' },
  { value: 'chamfer_bar', label: 'Listwa 45°' },
  { value: 'tab', label: 'Wypustka' },
  { value: 'ring', label: 'Pierścień' },
  { value: 't_handle', label: 'Uchwyt T' },
  { value: 'recess', label: 'Wgłębienie (płasko)' },
];

const PATTERN_OPTIONS: { value: PatternType; label: string }[] = [
  { value: 'none', label: 'Brak' },
  { value: 'honeycomb', label: 'Plaster miodu' },
  { value: 'squares', label: 'Kwadraty' },
  { value: 'diamonds', label: 'Romby' },
  { value: 'circles', label: 'Koła (plaster)' },
  { value: 'dots', label: 'Proste oczka' },
  { value: 'slots', label: 'Szczeliny' },
  { value: 'stripes', label: 'Paski' },
  { value: 'triangles', label: 'Trójkąty' },
  { value: 'stars', label: 'Gwiazdki' },
  { value: 'chevron', label: 'Jodełka' },
  { value: 'plus', label: 'Krzyżyki' },
  { value: 'octagons', label: 'Ośmiokąty' },
  { value: 'hearts', label: 'Serca' },
  { value: 'knurl', label: 'Radełkowanie' },
  { value: 'basket_mesh', label: 'Drobna plecionka' },
];

const PATTERN_MODE_OPTIONS: { value: PatternMode; label: string }[] = [
  { value: 'through', label: 'Na wylot' },
  { value: 'emboss', label: 'Wypukły' },
  { value: 'deboss', label: 'Wyżłobiony' },
];

const FACE_LABELS: { key: keyof PatternFaces; label: string }[] = [
  { key: 'front', label: 'Przód' },
  { key: 'back', label: 'Tył' },
  { key: 'left', label: 'Lewa' },
  { key: 'right', label: 'Prawa' },
  { key: 'bottom', label: 'Dno' },
  { key: 'lid', label: 'Pokrywka' },
];

const WIZARD_STEPS = [
  '1. Wymiary',
  '2. Pokrywka',
  '3. Przegrody',
  '4. Wzory',
  '5. Skadis i Kolory',
];

export const Sidebar: React.FC<SidebarProps> = ({
  version,
  params,
  bedSize,
  validation,
  canExport,
  isMobile,
  theme,
  onToggleTheme,
  onOpenMobilePreview,
  onChange,
  onExportStl,
  onExportStlZip,
  onExport3mf,
  onSaveJson,
}) => {
  const [simpleMode, setSimpleMode] = useState(false);
  const [wizardStep, setWizardStep] = useState(0);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [customPresets, setCustomPresets] = useState<PresetItem[]>(() => loadCustomPresets());
  const [selectedPresetId, setSelectedPresetId] = useState<string>('');
  const [isAddingPreset, setIsAddingPreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const update = <K extends keyof BoxParams>(key: K, value: BoxParams[K]) => {
    onChange({ ...params, [key]: value });
  };

  const updateColor = <K extends keyof ColorSettings>(key: K, value: ColorSettings[K]) => {
    onChange({
      ...params,
      colors: {
        ...params.colors,
        [key]: value,
      },
    });
  };

  const updateSkadis = <K extends keyof SkadisSettings>(key: K, value: SkadisSettings[K]) => {
    onChange({
      ...params,
      skadis: {
        ...params.skadis,
        [key]: value,
      },
    });
  };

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

  const updateText = <K extends keyof TextEngraveSettings>(
    key: K,
    value: TextEngraveSettings[K]
  ) => {
    onChange({
      ...params,
      textEngrave: {
        ...params.textEngrave,
        [key]: value,
      },
    });
  };

  const toggleSkadisSlot = (slotId: string) => {
    const exists = params.skadis.disabledSlots.includes(slotId);
    const nextDisabled = exists
      ? params.skadis.disabledSlots.filter((id) => id !== slotId)
      : [...params.skadis.disabledSlots, slotId];
    updateSkadis('disabledSlots', nextDisabled);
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

  const toggleFace = (face: keyof PatternFaces) => {
    onChange({
      ...params,
      patternFaces: {
        ...params.patternFaces,
        [face]: !params.patternFaces[face],
      },
    });
  };

  const handleSaveCustomPreset = () => {
    const trimmed = newPresetName.trim();
    if (!trimmed) return;
    const id = `custom_${Date.now()}`;
    const newItem: PresetItem = {
      id,
      name: trimmed,
      description: `${validation.dimensions.outerWidth}×${validation.dimensions.outerDepth}×${validation.dimensions.outerHeight} mm`,
      params: JSON.parse(JSON.stringify(params)) as BoxParams,
    };
    const nextList = [...customPresets, newItem];
    setCustomPresets(nextList);
    saveCustomPresets(nextList);
    setSelectedPresetId(id);
    setNewPresetName('');
    setIsAddingPreset(false);
  };

  const handleDeleteSelectedPreset = () => {
    if (!selectedPresetId.startsWith('custom_')) return;
    const nextList = customPresets.filter((p) => p.id !== selectedPresetId);
    setCustomPresets(nextList);
    saveCustomPresets(nextList);
    setSelectedPresetId('');
  };

  const handleJsonUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const merged = mergeWithDefaultParams(parsed);
      setJsonError(null);
      onChange(merged);
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : 'Nie udało się wczytać pliku JSON.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="brand">
          <Box size={20} color="#3b82f6" />
          <h1 className="brand-title">pudlo3d</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="mini-btn"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Przełącz na jasny motyw' : 'Przełącz na ciemny motyw'}
            style={{ display: 'inline-flex', alignItems: 'center', padding: '4px 7px' }}
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <button
            type="button"
            className={`mini-btn ${simpleMode ? '' : 'active-outline'}`}
            onClick={() => setSimpleMode(!simpleMode)}
            title="Przełącz widok prosty / zaawansowany"
          >
            {simpleMode ? 'Tryb prosty' : 'Zaawansowany'}
          </button>
          <span className="version-badge">v{version}</span>
        </div>
      </div>

      <div className="sidebar-scroll">
        {isMobile && (
          <div className="wizard-steps-bar">
            {WIZARD_STEPS.map((label, idx) => (
              <button
                key={label}
                type="button"
                className={`wizard-pill ${wizardStep === idx ? 'active' : ''}`}
                onClick={() => setWizardStep(idx)}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {(!isMobile || wizardStep === 0) && (
        <CollapsibleCard title="Presety i projekt" defaultOpen={true}>
          <div style={{ display: 'flex', gap: 6 }}>
            <select
              className="preset-select"
              value={selectedPresetId}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedPresetId(val);
                const found =
                  PRESETS.find((p) => p.id === val) ?? customPresets.find((p) => p.id === val);
                if (found) {
                  setJsonError(null);
                  onChange(found.params);
                }
              }}
            >
              <option value="" disabled>
                Wybierz preset…
              </option>
              {customPresets.length > 0 && (
                <optgroup label="Twoje presety">
                  {customPresets.map((p) => (
                    <option key={p.id} value={p.id}>
                      ★ {p.name} ({p.description})
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Wbudowane presety">
                {PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.description}
                  </option>
                ))}
              </optgroup>
            </select>

            {selectedPresetId.startsWith('custom_') && (
              <button
                type="button"
                className="mini-btn"
                onClick={handleDeleteSelectedPreset}
                title="Usuń wybrany własny preset"
                style={{ color: '#fca5a5', borderColor: '#ef4444' }}
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>

          {!isAddingPreset ? (
            <button
              type="button"
              className="mini-btn icon-btn"
              style={{ width: '100%', padding: '6px 10px' }}
              onClick={() => setIsAddingPreset(true)}
            >
              <Plus size={13} /> Zapisz obecne ustawienia jako preset
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                type="text"
                className="preset-input"
                placeholder="Nazwa presetu (np. Na bity 1/4)"
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveCustomPreset();
                  if (e.key === 'Escape') setIsAddingPreset(false);
                }}
                autoFocus
              />
              <button
                type="button"
                className="mini-btn active-outline"
                onClick={handleSaveCustomPreset}
              >
                Zapisz
              </button>
              <button
                type="button"
                className="mini-btn"
                onClick={() => setIsAddingPreset(false)}
              >
                Anuluj
              </button>
            </div>
          )}

          <div className="segmented">
            <button type="button" onClick={onSaveJson} className="icon-btn">
              <Save size={13} /> Zapisz JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="icon-btn"
            >
              <FolderOpen size={13} /> Wczytaj JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={handleJsonUpload}
            />
          </div>

          {jsonError && (
            <div className="alert alert-error">
              <AlertTriangle size={15} style={{ flexShrink: 0 }} />
              <span>{jsonError}</span>
            </div>
          )}
        </CollapsibleCard>
        )}

        {(!isMobile || wizardStep === 0) && (
        <CollapsibleCard title="Kształt i wymiary" defaultOpen={true}>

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
            max={bedSize === 'none' ? 400 : Number(bedSize)}
            step={1}
            onChange={(v) => update('width', v)}
          />

          {params.shape === 'rect' && (
            <NumberSlider
              label="Głębokość (Y)"
              value={params.depth}
              min={20}
              max={bedSize === 'none' ? 400 : Number(bedSize)}
              step={1}
              onChange={(v) => update('depth', v)}
            />
          )}

          <NumberSlider
            label="Wysokość (Z)"
            value={params.height}
            min={10}
            max={bedSize === 'none' ? 300 : Number(bedSize)}
            step={1}
            onChange={(v) => update('height', v)}
          />

          {!simpleMode && (
            <>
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
            </>
          )}

          {params.shape === 'rect' && (
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, marginTop: 4, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="section-toggle-row">
                <span className="param-label">Wycięcie uchwytowe (koszyk)</span>
                <label className="switch-label">
                  <input
                    type="checkbox"
                    checked={params.scoopEnabled}
                    onChange={(e) => update('scoopEnabled', e.target.checked)}
                  />
                  <span>{params.scoopEnabled ? 'Tak' : 'Nie'}</span>
                </label>
              </div>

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
                <div className="section-toggle-row">
                  <span className="param-label">Pogrubiona górna krawędź</span>
                  <label className="switch-label">
                    <input
                      type="checkbox"
                      checked={params.topRimEnabled}
                      onChange={(e) => update('topRimEnabled', e.target.checked)}
                    />
                    <span>{params.topRimEnabled ? 'Tak' : 'Nie'}</span>
                  </label>
                </div>
              )}

              <div className="section-toggle-row">
                <span className="param-label">Rozdziel na 5 części (druk na płasko)</span>
                <label className="switch-label">
                  <input
                    type="checkbox"
                    checked={params.split5Parts}
                    onChange={(e) => update('split5Parts', e.target.checked)}
                  />
                  <span>{params.split5Parts ? 'Włącz' : 'Włącz'}</span>
                </label>
              </div>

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
                </>
              )}
            </div>
          )}
        </CollapsibleCard>
        )}

        {(!isMobile || wizardStep === 1) && (
        <CollapsibleCard title="Pokrywka" defaultOpen={true}>

          <div className="segmented-3">
            {LID_OPTIONS.map((opt) => {
              const disabled =
                ((opt.value === 'sliding' ||
                  opt.value === 'sliding_dovetail' ||
                  opt.value === 'hinge') &&
                  params.shape === 'round') ||
                (opt.value === 'screw' && params.shape === 'rect');
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={disabled}
                  className={params.lidType === opt.value ? 'active' : ''}
                  onClick={() => update('lidType', opt.value)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {params.lidType !== 'none' && !simpleMode && (
            <>
              <NumberSlider
                label="Grubość pokrywki"
                value={params.lidThickness}
                min={1.0}
                max={6.0}
                step={0.2}
                hint={
                  params.lidType === 'inset'
                    ? 'Wewnętrzny próg automatycznie dopasuje się, aby góra była na równo.'
                    : undefined
                }
                onChange={(v) => update('lidThickness', v)}
              />

              <NumberSlider
                label="Luz pasowania"
                value={params.lidClearance}
                min={0.05}
                max={0.8}
                step={0.05}
                hint="0,2 mm – standardowe pasowanie; 0,15 mm – ciasne; 0,3 mm – luźne."
                onChange={(v) => update('lidClearance', v)}
              />

              {params.lidType === 'inset' && (
                <NumberSlider
                  label="Szerokość wewnętrznego progu"
                  value={params.lidLipWidth}
                  min={0.8}
                  max={5.0}
                  step={0.2}
                  hint="Próg ma pod spodem skos 45° — drukuje się bez podpór."
                  onChange={(v) => update('lidLipWidth', v)}
                />
              )}

              {(params.lidType === 'sliding' ||
                params.lidType === 'sliding_dovetail' ||
                params.lidType === 'hinge') && (
                <div className="section-toggle-row">
                  <span className="param-label">
                    {params.lidType === 'hinge'
                      ? 'Przedni zatrzask (bez śrubek)'
                      : 'Zapadka zatrzaskowa (blokada)'}
                  </span>
                  <label className="switch-label">
                    <input
                      type="checkbox"
                      checked={params.lidDetent}
                      onChange={(e) => update('lidDetent', e.target.checked)}
                    />
                    <span>{params.lidDetent ? 'Tak' : 'Nie'}</span>
                  </label>
                </div>
              )}

              {(params.lidType === 'overfit' || params.lidType === 'screw') && (
                <NumberSlider
                  label={
                    params.lidType === 'screw' ? 'Wysokość gwintu zakrętki' : 'Wysokość kołnierza'
                  }
                  value={params.lidSkirtHeight}
                  min={5}
                  max={40}
                  step={1}
                  onChange={(v) => update('lidSkirtHeight', v)}
                />
              )}
            </>
          )}

          {params.lidType !== 'none' && (
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, marginTop: 4 }}>
              <div className="section-toggle-row" style={{ marginBottom: 8 }}>
                <span className="param-label" style={{ fontWeight: 600 }}>
                  Uchwyt na pokrywce
                </span>
                <label className="switch-label">
                  <input
                    type="checkbox"
                    checked={params.lidHandle.enabled}
                    onChange={(e) => updateHandle('enabled', e.target.checked)}
                  />
                  <span>{params.lidHandle.enabled ? 'Włączony' : 'Brak'}</span>
                </label>
              </div>

              {params.lidHandle.enabled && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="segmented-3">
                    {HANDLE_SHAPES.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={params.lidHandle.shape === opt.value ? 'active' : ''}
                        onClick={() => {
                          const nextHeight =
                            opt.value === 'recess'
                              ? Math.min(
                                  params.lidHandle.height,
                                  Math.max(0.6, Math.round((params.lidThickness - 0.8) * 10) / 10)
                                )
                              : params.lidHandle.shape === 'recess' && params.lidHandle.height < 4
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
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <NumberSlider
                    label="Szerokość / Średnica uchwytu"
                    value={params.lidHandle.width}
                    min={8}
                    max={Math.max(20, Math.round(validation.dimensions.lidOuterWidth - 6))}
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
                        min={-Math.max(10, Math.round(validation.dimensions.lidOuterWidth / 2 - 8))}
                        max={Math.max(10, Math.round(validation.dimensions.lidOuterWidth / 2 - 8))}
                        step={1}
                        onChange={(v) => updateHandle('offsetX', v)}
                      />

                      <NumberSlider
                        label="Przesunięcie Y (0 = środek)"
                        value={params.lidHandle.offsetY}
                        min={-Math.max(10, Math.round(validation.dimensions.lidOuterDepth / 2 - 8))}
                        max={Math.max(10, Math.round(validation.dimensions.lidOuterDepth / 2 - 8))}
                        step={1}
                        onChange={(v) => updateHandle('offsetY', v)}
                      />
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </CollapsibleCard>
        )}

        {(!isMobile || wizardStep === 2) && (
        <CollapsibleCard
          title={
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Layers size={14} /> Organizer z przegrodami
            </span>
          }
          defaultOpen={params.dividersEnabled}
        >
          <label className="switch-label switch-row">
            <input
              type="checkbox"
              checked={params.dividersEnabled}
              onChange={(e) => update('dividersEnabled', e.target.checked)}
            />
            <span>Włącz przegrody organizera</span>
          </label>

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
                <DividerEditor2D
                  innerWidth={validation.dimensions.innerWidth}
                  innerDepth={validation.dimensions.innerDepth}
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
              )}
            </>
          )}
        </CollapsibleCard>
        )}

        {(!isMobile || wizardStep === 3) && (
        <CollapsibleCard
          title={
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Grid3X3 size={14} /> Wzory na ścianach
            </span>
          }
          defaultOpen={params.patternType !== 'none'}
        >

          <div className="segmented-3">
            {PATTERN_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={params.patternType === opt.value ? 'active' : ''}
                onClick={() => update('patternType', opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {params.patternType !== 'none' && (
            <>
              <div className="segmented-3">
                {PATTERN_MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={params.patternMode === opt.value ? 'active' : ''}
                    onClick={() => update('patternMode', opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {params.patternMode === 'deboss' && (
                <div className="section-toggle-row">
                  <span className="param-hint">
                    Wyżłobienie w płaszczyźnie (opcjonalnie wypełnione drugim kolorem)
                  </span>
                  <label className="switch-label">
                    <input
                      type="checkbox"
                      checked={params.patternInlay}
                      onChange={(e) => update('patternInlay', e.target.checked)}
                    />
                    <span>Wkładka 3MF</span>
                  </label>
                </div>
              )}

              <div className="face-grid">
                {FACE_LABELS.map((f) => {
                  const disabled =
                    (f.key === 'lid' && params.lidType === 'none') ||
                    (params.shape === 'round' &&
                      (f.key === 'front' || f.key === 'back' || f.key === 'left' || f.key === 'right'));
                  const active = params.patternFaces[f.key] && !disabled;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      disabled={disabled}
                      className={`face-chip ${active ? 'active' : ''}`}
                      onClick={() => toggleFace(f.key)}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              <div className="segmented">
                <button
                  type="button"
                  className={params.patternLayoutMode === 'fill' ? 'active' : ''}
                  onClick={() => update('patternLayoutMode', 'fill')}
                >
                  Wypełnij ściankę
                </button>
                <button
                  type="button"
                  className={params.patternLayoutMode === 'count' ? 'active' : ''}
                  onClick={() => update('patternLayoutMode', 'count')}
                >
                  Ręczna ilość
                </button>
              </div>

              {params.patternLayoutMode === 'count' && (
                <>
                  <NumberSlider
                    label="Ilość w poziomie (X)"
                    value={params.patternCountX}
                    min={1}
                    max={12}
                    step={1}
                    unit="szt."
                    onChange={(v) => update('patternCountX', Math.round(v))}
                  />
                  <NumberSlider
                    label="Ilość w pionie (Y)"
                    value={params.patternCountY}
                    min={1}
                    max={12}
                    step={1}
                    unit="szt."
                    onChange={(v) => update('patternCountY', Math.round(v))}
                  />
                  <NumberSlider
                    label="Przesuń lewo / prawo"
                    value={params.patternOffsetX}
                    min={-80}
                    max={80}
                    step={1}
                    onChange={(v) => update('patternOffsetX', v)}
                  />
                  <NumberSlider
                    label="Przesuń góra / dół"
                    value={params.patternOffsetY}
                    min={-80}
                    max={80}
                    step={1}
                    onChange={(v) => update('patternOffsetY', v)}
                  />
                  {(params.patternOffsetX !== 0 || params.patternOffsetY !== 0) && (
                    <button
                      type="button"
                      className="mini-btn"
                      onClick={() =>
                        onChange({ ...params, patternOffsetX: 0, patternOffsetY: 0 })
                      }
                    >
                      Wyśrodkuj wzór
                    </button>
                  )}
                </>
              )}

              <NumberSlider
                label={
                  params.patternType === 'stripes' || params.patternType === 'slots'
                    ? 'Szerokość paska / szczeliny'
                    : 'Rozmiar oczka'
                }
                value={params.patternCellSize}
                min={0.4}
                max={30}
                step={0.05}
                hint={
                  params.patternType === 'honeycomb'
                    ? 'Domyślnie wierzchołkiem do góry — druk bez podpór.'
                    : undefined
                }
                onChange={(v) => update('patternCellSize', v)}
              />

              {!simpleMode && (
                <>
                  <NumberSlider
                    label="Grubość żeberek"
                    value={params.patternRibWidth}
                    min={0.4}
                    max={10}
                    step={0.05}
                    onChange={(v) => update('patternRibWidth', v)}
                  />

                  <NumberSlider
                    label="Kąt obrotu"
                    value={params.patternRotation}
                    min={-90}
                    max={90}
                    step={5}
                    unit="°"
                    onChange={(v) => update('patternRotation', v)}
                  />

                  {params.patternMode !== 'through' && (
                    <NumberSlider
                      label="Głębokość reliefu"
                      value={params.patternDepth}
                      min={0.2}
                      max={4.0}
                      step={0.2}
                      onChange={(v) => update('patternDepth', v)}
                    />
                  )}

                  <div className="section-toggle-row" style={{ marginTop: 4 }}>
                    <span className="param-label">Marginesy boczne</span>
                    <label className="switch-label">
                      <input
                        type="checkbox"
                        checked={params.patternLinkLR}
                        onChange={(e) => {
                          const linked = e.target.checked;
                          onChange({
                            ...params,
                            patternLinkLR: linked,
                            patternRightMargin: linked
                              ? params.patternLeftMargin
                              : params.patternRightMargin,
                          });
                        }}
                      />
                      <span>Połącz lewy/prawy</span>
                    </label>
                  </div>

                  {params.patternLinkLR ? (
                    <NumberSlider
                      label="Margines lewy i prawy"
                      value={params.patternLeftMargin}
                      min={1}
                      max={40}
                      step={1}
                      onChange={(v) =>
                        onChange({
                          ...params,
                          patternEdgeMargin: v,
                          patternLeftMargin: v,
                          patternRightMargin: v,
                        })
                      }
                    />
                  ) : (
                    <>
                      <NumberSlider
                        label="Margines lewy"
                        value={params.patternLeftMargin}
                        min={1}
                        max={40}
                        step={1}
                        onChange={(v) => update('patternLeftMargin', v)}
                      />
                      <NumberSlider
                        label="Margines prawy"
                        value={params.patternRightMargin}
                        min={1}
                        max={40}
                        step={1}
                        onChange={(v) => update('patternRightMargin', v)}
                      />
                    </>
                  )}

                  <div className="section-toggle-row" style={{ marginTop: 4 }}>
                    <span className="param-label">Marginesy góra / dół</span>
                    <label className="switch-label">
                      <input
                        type="checkbox"
                        checked={params.patternLinkTB}
                        onChange={(e) => {
                          const linked = e.target.checked;
                          onChange({
                            ...params,
                            patternLinkTB: linked,
                            patternTopMargin: linked
                              ? params.patternBottomMargin
                              : params.patternTopMargin,
                          });
                        }}
                      />
                      <span>Połącz góra/dół</span>
                    </label>
                  </div>

                  {params.patternLinkTB ? (
                    <NumberSlider
                      label="Margines od dna i góry"
                      value={params.patternBottomMargin}
                      min={1}
                      max={40}
                      step={1}
                      onChange={(v) =>
                        onChange({
                          ...params,
                          patternBottomMargin: v,
                          patternTopMargin: v,
                        })
                      }
                    />
                  ) : (
                    <>
                      <NumberSlider
                        label="Margines od dna"
                        value={params.patternBottomMargin}
                        min={1}
                        max={40}
                        step={1}
                        onChange={(v) => update('patternBottomMargin', v)}
                      />
                      <NumberSlider
                        label="Margines od góry"
                        value={params.patternTopMargin}
                        min={1}
                        max={40}
                        step={1}
                        onChange={(v) => update('patternTopMargin', v)}
                      />
                    </>
                  )}
                </>
              )}
            </>
          )}
        </CollapsibleCard>
        )}

        {(!isMobile || wizardStep === 3) && (
        <CollapsibleCard
          title={
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Type size={14} /> Grawerowanie napisów i ikon
            </span>
          }
          defaultOpen={params.textEngrave.enabled}
        >
          <label className="switch-label switch-row">
            <input
              type="checkbox"
              checked={params.textEngrave.enabled}
              onChange={(e) => updateText('enabled', e.target.checked)}
            />
            <span>Włącz grawerowanie napisów i ikon</span>
          </label>

          {params.textEngrave.enabled && (
            <>
              <input
                type="text"
                className="preset-input"
                value={params.textEngrave.text}
                placeholder="Wpisz tekst lub wstaw ikonę…"
                onChange={(e) => updateText('text', e.target.value)}
              />

              <div className="symbol-grid" title="Kliknij ikonę, aby dodać do tekstu">
                {QUICK_SYMBOLS.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    className="symbol-btn"
                    onClick={() => updateText('text', `${params.textEngrave.text}${sym}`)}
                  >
                    {sym}
                  </button>
                ))}
              </div>

              <select
                className="preset-select"
                value={params.textEngrave.fontId}
                onChange={(e) => updateText('fontId', e.target.value)}
              >
                {TEXT_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    Czcionka: {f.label}
                  </option>
                ))}
              </select>

              <div className="face-grid">
                {(
                  [
                    { value: 'front', label: 'Przód' },
                    { value: 'back', label: 'Tył' },
                    { value: 'left', label: 'Lewa' },
                    { value: 'right', label: 'Prawa' },
                    { value: 'bottom', label: 'Dno' },
                    { value: 'lid', label: 'Pokrywka' },
                  ] as { value: TextFace; label: string }[]
                ).map((f) => {
                  const disabled =
                    (f.value === 'lid' && params.lidType === 'none') ||
                    (params.shape === 'round' &&
                      (f.value === 'front' ||
                        f.value === 'back' ||
                        f.value === 'left' ||
                        f.value === 'right'));
                  return (
                    <button
                      key={f.value}
                      type="button"
                      disabled={disabled}
                      className={`face-chip ${params.textEngrave.face === f.value ? 'active' : ''}`}
                      onClick={() => updateText('face', f.value)}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              <div className="segmented-3">
                {(
                  [
                    { value: 'deboss', label: 'Wyżłobiony' },
                    { value: 'emboss', label: 'Wypukły' },
                    { value: 'through', label: 'Na wylot' },
                  ] as { value: PatternMode; label: string }[]
                ).map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    className={params.textEngrave.mode === m.value ? 'active' : ''}
                    onClick={() => updateText('mode', m.value)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <NumberSlider
                label="Rozmiar napisu"
                value={params.textEngrave.size}
                min={4}
                max={40}
                step={0.5}
                onChange={(v) => updateText('size', v)}
              />

              {params.textEngrave.mode !== 'through' && (
                <NumberSlider
                  label="Głębokość / wysokość reliefu"
                  value={params.textEngrave.depth}
                  min={0.4}
                  max={3.0}
                  step={0.2}
                  onChange={(v) => updateText('depth', v)}
                />
              )}

              <div className="segmented-3">
                {(
                  [
                    { value: 'left', label: 'Do lewej' },
                    { value: 'center', label: 'Środek X' },
                    { value: 'right', label: 'Do prawej' },
                  ] as { value: TextAlignX; label: string }[]
                ).map((a) => (
                  <button
                    key={a.value}
                    type="button"
                    className={params.textEngrave.alignX === a.value ? 'active' : ''}
                    onClick={() => updateText('alignX', a.value)}
                  >
                    {a.label}
                  </button>
                ))}
              </div>

              <div className="segmented-3">
                {(
                  [
                    { value: 'top', label: 'Do góry' },
                    { value: 'center', label: 'Środek Y' },
                    { value: 'bottom', label: 'Do dołu' },
                  ] as { value: TextAlignY; label: string }[]
                ).map((a) => (
                  <button
                    key={a.value}
                    type="button"
                    className={params.textEngrave.alignY === a.value ? 'active' : ''}
                    onClick={() => updateText('alignY', a.value)}
                  >
                    {a.label}
                  </button>
                ))}
              </div>

              {!simpleMode && (
                <>
                  <NumberSlider
                    label="Przesunięcie ręczne X"
                    value={params.textEngrave.offsetX}
                    min={-80}
                    max={80}
                    step={1}
                    onChange={(v) => updateText('offsetX', v)}
                  />
                  <NumberSlider
                    label="Przesunięcie ręczne Y"
                    value={params.textEngrave.offsetY}
                    min={-80}
                    max={80}
                    step={1}
                    onChange={(v) => updateText('offsetY', v)}
                  />
                </>
              )}
            </>
          )}
        </CollapsibleCard>
        )}

        {(!isMobile || wizardStep === 4) && (
        <CollapsibleCard
          title={
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Anchor size={14} /> Zaczepy IKEA Skadis
            </span>
          }
          defaultOpen={params.skadis.enabled}
        >
          <label className="switch-label switch-row">
            <input
              type="checkbox"
              disabled={params.shape === 'round'}
              checked={params.skadis.enabled}
              onChange={(e) => updateSkadis('enabled', e.target.checked)}
            />
            <span>Włącz zaczepy IKEA Skadis</span>
          </label>

          {params.skadis.enabled && (
            <>
              <div className="segmented">
                <button
                  type="button"
                  className={params.skadis.mountMode === 'slide_in' ? 'active' : ''}
                  onClick={() => updateSkadis('mountMode', 'slide_in')}
                >
                  Wsuwane (bez podpór)
                </button>
                <button
                  type="button"
                  className={params.skadis.mountMode === 'integrated' ? 'active' : ''}
                  onClick={() => updateSkadis('mountMode', 'integrated')}
                >
                  Zintegrowane
                </button>
              </div>

              <SkadisEditor2D
                params={params}
                dimensions={validation.dimensions}
                onToggleSlot={toggleSkadisSlot}
                onResetAll={() => updateSkadis('disabledSlots', [])}
              />

              {!simpleMode && (
                <>
                  <NumberSlider
                    label="Luz zaczepów"
                    value={params.skadis.clearance}
                    min={0.05}
                    max={0.6}
                    step={0.05}
                    onChange={(v) => updateSkadis('clearance', v)}
                  />

                  <NumberSlider
                    label="Szerokość otworu tablicy"
                    value={params.skadis.slotWidth}
                    min={3}
                    max={10}
                    step={0.5}
                    onChange={(v) => updateSkadis('slotWidth', v)}
                  />

                  <NumberSlider
                    label="Wysokość otworu tablicy"
                    value={params.skadis.slotHeight}
                    min={8}
                    max={25}
                    step={0.5}
                    onChange={(v) => updateSkadis('slotHeight', v)}
                  />

                  <NumberSlider
                    label="Grubość płyty Skadis"
                    value={params.skadis.boardThickness}
                    min={2}
                    max={10}
                    step={0.5}
                    onChange={(v) => updateSkadis('boardThickness', v)}
                  />

                  <NumberSlider
                    label="Raster poziomy (co 2. kol. +20)"
                    value={params.skadis.spacingX}
                    min={20}
                    max={80}
                    step={5}
                    onChange={(v) => updateSkadis('spacingX', v)}
                  />
                </>
              )}
            </>
          )}
        </CollapsibleCard>
        )}

        {(!isMobile || wizardStep === 4) && (
        <CollapsibleCard
          title={
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Palette size={14} /> Kolory (3MF / STL ZIP)
            </span>
          }
          defaultOpen={false}
        >

          <div className="color-grid">
            <label className="color-item">
              <span>Korpus</span>
              <input
                type="color"
                value={params.colors.body}
                onChange={(e) => updateColor('body', e.target.value)}
              />
            </label>

            <label className="color-item">
              <span>Dno</span>
              <input
                type="color"
                value={params.colors.bottom}
                onChange={(e) => updateColor('bottom', e.target.value)}
              />
            </label>

            {params.lidType !== 'none' && (
              <label className="color-item">
                <span>Pokrywka</span>
                <input
                  type="color"
                  value={params.colors.lid}
                  onChange={(e) => updateColor('lid', e.target.value)}
                />
              </label>
            )}

            {params.dividersEnabled && (
              <label className="color-item">
                <span>Przegrody</span>
                <input
                  type="color"
                  value={params.colors.dividers}
                  onChange={(e) => updateColor('dividers', e.target.value)}
                />
              </label>
            )}

            {params.patternType !== 'none' && params.patternMode !== 'through' && (
              <label className="color-item">
                <span>Wzór</span>
                <input
                  type="color"
                  value={params.colors.pattern}
                  onChange={(e) => updateColor('pattern', e.target.value)}
                />
              </label>
            )}
          </div>

          <div className="section-toggle-row" style={{ marginTop: 4 }}>
            <span className="param-label">Inny kolor wewnątrz (wkładka)</span>
            <label className="switch-label">
              <input
                type="checkbox"
                checked={params.colors.dualShellEnabled}
                onChange={(e) => updateColor('dualShellEnabled', e.target.checked)}
              />
              <span>{params.colors.dualShellEnabled ? 'Tak' : 'Nie'}</span>
            </label>
          </div>

          {params.colors.dualShellEnabled && (
            <>
              <div className="color-grid">
                <label className="color-item">
                  <span>Kolor wnętrza</span>
                  <input
                    type="color"
                    value={params.colors.innerShellColor}
                    onChange={(e) => updateColor('innerShellColor', e.target.value)}
                  />
                </label>
              </div>
              {!simpleMode && (
                <>
                  <NumberSlider
                    label="Luz wkładki (0 = AMS 3MF)"
                    value={params.colors.dualShellClearance}
                    min={0}
                    max={0.4}
                    step={0.05}
                    hint="0 mm dla druku wielokolorowego 3MF; 0,15–0,2 mm do wsuwania osobno bez AMS."
                    onChange={(v) => updateColor('dualShellClearance', v)}
                  />
                  <div className="section-toggle-row">
                    <span className="param-hint">Rozłóż wkładkę obok do druku (bez AMS)</span>
                    <label className="switch-label">
                      <input
                        type="checkbox"
                        checked={params.colors.dualShellSeparatePrint}
                        onChange={(e) => updateColor('dualShellSeparatePrint', e.target.checked)}
                      />
                      <span>Osobno</span>
                    </label>
                  </div>
                </>
              )}
            </>
          )}

          {!simpleMode && (
            <>
              <div className="section-toggle-row" style={{ marginTop: 4 }}>
                <span className="param-label">Pasek koloru na wysokości</span>
                <label className="switch-label">
                  <input
                    type="checkbox"
                    checked={params.colors.stripeEnabled}
                    onChange={(e) => updateColor('stripeEnabled', e.target.checked)}
                  />
                  <span>{params.colors.stripeEnabled ? 'Tak' : 'Nie'}</span>
                </label>
              </div>

              {params.colors.stripeEnabled && (
                <>
                  <div className="color-grid">
                    <label className="color-item">
                      <span>Kolor paska</span>
                      <input
                        type="color"
                        value={params.colors.stripeColor}
                        onChange={(e) => updateColor('stripeColor', e.target.value)}
                      />
                    </label>
                  </div>
                  <NumberSlider
                    label="Pozycja Z paska"
                    value={params.colors.stripeZ}
                    min={0}
                    max={Math.max(1, validation.dimensions.outerHeight - 1)}
                    step={0.5}
                    onChange={(v) => updateColor('stripeZ', v)}
                  />
                  <NumberSlider
                    label="Wysokość paska"
                    value={params.colors.stripeHeight}
                    min={0.6}
                    max={50}
                    step={0.5}
                    onChange={(v) => updateColor('stripeHeight', v)}
                  />
                </>
              )}
            </>
          )}
        </CollapsibleCard>
        )}

        {validation.errors.map((err, i) => (
          <div key={`err-${i}`} className="alert alert-error">
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{err}</span>
          </div>
        ))}

        {validation.warnings.map((warn, i) => (
          <div key={`warn-${i}`} className="alert alert-warn">
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{warn}</span>
          </div>
        ))}
      </div>

      {isMobile && (
        <div className="mobile-wizard-nav">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={wizardStep === 0}
            onClick={() => setWizardStep((s) => Math.max(0, s - 1))}
          >
            <ChevronLeft size={16} /> Wstecz
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onOpenMobilePreview}
          >
            <Eye size={16} /> Podgląd 3D
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={wizardStep === WIZARD_STEPS.length - 1}
            onClick={() => setWizardStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1))}
          >
            Dalej <ChevronRight size={16} />
          </button>
        </div>
      )}

      <div className="sidebar-footer-3">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!canExport}
          onClick={onExportStl}
          title="Jeden plik STL całości w pozycji do druku"
        >
          <Download size={15} />
          STL
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!canExport}
          onClick={onExportStlZip}
          title="Paczka ZIP z osobnymi plikami STL na każdy kolor"
        >
          <FileArchive size={15} />
          STL ZIP
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!canExport}
          onClick={onExport3mf}
          title="Wielokolorowy 3MF dla OrcaSlicer i ElegooSlicer"
        >
          <FileBox size={15} />
          3MF (kolor)
        </button>
      </div>
    </aside>
  );
};
