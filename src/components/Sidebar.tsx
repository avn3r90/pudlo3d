import React from 'react';
import { AlertTriangle, Box, Download, FileBox } from 'lucide-react';
import type { BoxParams, ValidationResult } from '../types/cad';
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
              onClick={() => update('shape', 'round')}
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
        >
          <Download size={16} />
          Eksport STL
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!canExport}
          onClick={onExport3mf}
        >
          <FileBox size={16} />
          Eksport 3MF
        </button>
      </div>
    </aside>
  );
};
