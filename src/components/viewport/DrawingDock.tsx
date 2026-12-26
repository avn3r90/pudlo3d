import React from 'react';
import { Download, FileArchive, FileBox } from 'lucide-react';
import type { BedSize, ComputedDimensions } from '../../types/cad';

interface DrawingDockProps {
  dimensions: ComputedDimensions;
  hasLid: boolean;
  volumeCm3: number;
  estGramsPla: number;
  bedSize: BedSize;
  onBedSizeChange: (size: BedSize) => void;
  isMobile: boolean;
  projectName: string;
  onProjectNameChange?: (name: string) => void;
  canExport: boolean;
  exportBlockedReason: string | null;
  onExportStl?: () => void;
  onExportStlZip?: () => void;
  onExport3mf?: () => void;
}

export const DrawingDock: React.FC<DrawingDockProps> = ({
  dimensions,
  hasLid,
  volumeCm3,
  estGramsPla,
  bedSize,
  onBedSizeChange,
  isMobile,
  projectName,
  onProjectNameChange,
  canExport,
  exportBlockedReason,
  onExportStl,
  onExportStlZip,
  onExport3mf,
}) => (
  <div className="viewport-drawing-dock">
    <table className="drawing-table" aria-label="Tabelka wymiarowa projektu">
      <tbody>
        {onProjectNameChange && (
          <tr>
            <th>Projekt</th>
            <td>
              <input
                type="text"
                className="table-project-input"
                placeholder={`pudlo3d_${dimensions.outerWidth}x${dimensions.outerDepth}x${dimensions.outerHeight}`}
                value={projectName}
                onChange={(e) => onProjectNameChange(e.target.value)}
                aria-label="Nazwa projektu"
              />
            </td>
          </tr>
        )}
        <tr>
          <th>Gabaryt</th>
          <td>
            {dimensions.outerWidth} × {dimensions.outerDepth} × {dimensions.outerHeight} mm
          </td>
        </tr>
        <tr>
          <th>Wnętrze</th>
          <td>
            {dimensions.innerWidth} × {dimensions.innerDepth} × {dimensions.innerHeight} mm
          </td>
        </tr>
        {hasLid && (
          <tr>
            <th>Pokrywka</th>
            <td>
              {dimensions.lidOuterWidth} × {dimensions.lidOuterDepth} ×{' '}
              {dimensions.lidOuterHeight} mm
            </td>
          </tr>
        )}
        <tr>
          <th>Objętość / PLA</th>
          <td>
            {volumeCm3.toFixed(1)} cm³ (~{estGramsPla.toFixed(0)} g)
          </td>
        </tr>
        <tr>
          <th>Stół</th>
          <td>
            <select
              className="bed-select table-bed-select"
              value={bedSize}
              onChange={(e) => onBedSizeChange(e.target.value as BedSize)}
              title="Rozmiar stołu drukarki"
              aria-label="Rozmiar stołu drukarki"
            >
              <option value="180">180 × 180 mm (A1 mini)</option>
              <option value="220">220 × 220 mm (Ender / Neptune)</option>
              <option value="256">256 × 256 mm (Centauri Carbon 2)</option>
              <option value="none">Bez limitu</option>
            </select>
          </td>
        </tr>
      </tbody>
    </table>

    {!isMobile && onExportStl && onExportStlZip && onExport3mf && (
      <div className="drawing-export-bar">
        <button
          type="button"
          className="btn-secondary"
          disabled={!canExport}
          title={exportBlockedReason ?? 'Pobierz jeden plik STL'}
          onClick={onExportStl}
        >
          <Download size={14} />
          <span>STL</span>
        </button>
        <button
          type="button"
          className="btn-secondary"
          disabled={!canExport}
          title={exportBlockedReason ?? 'Pobierz archiwum ZIP z plikami STL per kolor'}
          onClick={onExportStlZip}
        >
          <FileArchive size={14} />
          <span>STL ZIP</span>
        </button>
        <button
          type="button"
          className="btn-primary"
          disabled={!canExport}
          title={exportBlockedReason ?? 'Pobierz wielokolorowy plik 3MF do slicera'}
          onClick={onExport3mf}
        >
          <FileBox size={14} />
          <span>3MF</span>
        </button>
      </div>
    )}
  </div>
);
