import React from 'react';
import { AlertTriangle, Box, Download, FileBox, Grid3X3, Layers } from 'lucide-react';
import type {
  BoxParams,
  LidType,
  PatternFaces,
  PatternMode,
  PatternType,
  ValidationResult,
} from '../types/cad';
import { makeEvenSplits } from '../utils/validation';
import { DividerEditor2D } from './DividerEditor2D';
import { NumberSlider } from './NumberSlider';

interface SidebarProps {
  version: string;
  params: BoxParams;
  validation: ValidationResult;
  canExport: boolean;
  onChange: (next: BoxParams) => void;
  onExportStl: () => void;
  onExport3mf: () => void;
}

const LID_OPTIONS: { value: LidType; label: string }[] = [
  { value: 'none', label: 'Brak' },
  { value: 'inset', label: 'Na rancie' },
  { value: 'overfit', label: 'Nakładana' },
  { value: 'sliding', label: 'Wsuwana' },
];

const PATTERN_OPTIONS: { value: PatternType; label: string }[] = [
  { value: 'none', label: 'Brak' },
  { value: 'honeycomb', label: 'Plaster miodu' },
  { value: 'squares', label: 'Kwadraty' },
  { value: 'diamonds', label: 'Romby' },
  { value: 'circles', label: 'Koła' },
  { value: 'slots', label: 'Szczeliny' },
];

const PATTERN_MODE_OPTIONS: { value: PatternMode; label: string }[] = [
  { value: 'through', label: 'Na wylot' },
  { value: 'emboss', label: 'Wypukły' },
  { value: 'deboss', label: 'Wklęsły' },
];

const FACE_LABELS: { key: keyof PatternFaces; label: string }[] = [
  { key: 'front', label: 'Przód' },
  { key: 'back', label: 'Tył' },
  { key: 'left', label: 'Lewa' },
  { key: 'right', label: 'Prawa' },
  { key: 'bottom', label: 'Dno' },
  { key: 'lid', label: 'Pokrywka' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  version,
  params,
  validation,
  canExport,
  onChange,
  onExportStl,
  onExport3mf,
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

  const toggleFace = (face: keyof PatternFaces) => {
    onChange({
      ...params,
      patternFaces: {
        ...params.patternFaces,
        [face]: !params.patternFaces[face],
      },
    });
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="brand">
          <Box size={20} color="#3b82f6" />
          <h1 className="brand-title">pudlo3d</h1>
        </div>
        <span className="version-badge">v{version}</span>
      </div>

      <div className="sidebar-scroll">
        <div className="section-card">
          <h2 className="section-title">Kształt i tryb wymiarów</h2>

          <div className="segmented">
            <button
              type="button"
              className={params.shape === 'rect' ? 'active' : ''}
              onClick={() => update('shape', 'rect')}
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
                  lidType: params.lidType === 'sliding' ? 'inset' : params.lidType,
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
        </div>

        <div className="section-card">
          <h2 className="section-title">Wymiary pudełka</h2>

          <NumberSlider
            label={params.shape === 'round' ? 'Średnica' : 'Szerokość (X)'}
            value={params.width}
            min={20}
            max={300}
            step={1}
            onChange={(v) => update('width', v)}
          />

          {params.shape === 'rect' && (
            <NumberSlider
              label="Głębokość (Y)"
              value={params.depth}
              min={20}
              max={300}
              step={1}
              onChange={(v) => update('depth', v)}
            />
          )}

          <NumberSlider
            label="Wysokość (Z)"
            value={params.height}
            min={10}
            max={250}
            step={1}
            onChange={(v) => update('height', v)}
          />
        </div>

        <div className="section-card">
          <h2 className="section-title">Ścianki i narożniki</h2>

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

        <div className="section-card">
          <h2 className="section-title">Pokrywka</h2>

          <div className="segmented-4">
            {LID_OPTIONS.map((opt) => {
              const disabled = opt.value === 'sliding' && params.shape === 'round';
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

          {params.lidType !== 'none' && (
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

              {params.lidType === 'overfit' && (
                <NumberSlider
                  label="Wysokość kołnierza"
                  value={params.lidSkirtHeight}
                  min={4}
                  max={40}
                  step={1}
                  onChange={(v) => update('lidSkirtHeight', v)}
                />
              )}
            </>
          )}
        </div>

        <div className="section-card">
          <div className="section-toggle-row">
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Layers size={14} /> Organizer z przegrodami
            </h2>
            <label className="switch-label">
              <input
                type="checkbox"
                checked={params.dividersEnabled}
                onChange={(e) => update('dividersEnabled', e.target.checked)}
              />
              <span>{params.dividersEnabled ? 'Włączone' : 'Wyłączone'}</span>
            </label>
          </div>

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
                label="Grubość przegród"
                value={params.dividerThickness}
                min={0.8}
                max={5.0}
                step={0.2}
                onChange={(v) => update('dividerThickness', v)}
              />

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
        </div>

        <div className="section-card">
          <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Grid3X3 size={14} /> Wzory na ścianach
          </h2>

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

              <NumberSlider
                label="Rozmiar oczka"
                value={params.patternCellSize}
                min={3}
                max={30}
                step={0.5}
                hint={
                  params.patternType === 'honeycomb'
                    ? 'Domyślnie wierzchołkiem do góry — druk bez podpór.'
                    : undefined
                }
                onChange={(v) => update('patternCellSize', v)}
              />

              <NumberSlider
                label="Grubość żeberek"
                value={params.patternRibWidth}
                min={0.8}
                max={10}
                step={0.2}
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

              <NumberSlider
                label="Margines od krawędzi"
                value={params.patternEdgeMargin}
                min={1}
                max={30}
                step={1}
                onChange={(v) => update('patternEdgeMargin', v)}
              />

              <NumberSlider
                label="Margines od dna"
                value={params.patternBottomMargin}
                min={1}
                max={30}
                step={1}
                onChange={(v) => update('patternBottomMargin', v)}
              />

              <NumberSlider
                label="Margines od góry"
                value={params.patternTopMargin}
                min={1}
                max={30}
                step={1}
                onChange={(v) => update('patternTopMargin', v)}
              />
            </>
          )}
        </div>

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

      <div className="sidebar-footer">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!canExport}
          onClick={onExportStl}
          title="Eksport w pozycji gotowej do druku"
        >
          <Download size={16} />
          Eksport STL
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!canExport}
          onClick={onExport3mf}
          title="Eksport w pozycji gotowej do druku"
        >
          <FileBox size={16} />
          Eksport 3MF
        </button>
      </div>
    </aside>
  );
};
