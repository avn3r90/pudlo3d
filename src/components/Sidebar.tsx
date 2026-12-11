import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Eye,
  FileArchive,
  FileBox,
  Moon,
  Sun,
  XCircle,
} from 'lucide-react';
import { BedSize, BoxParams, ValidationResult } from '../types/cad';
import { computeDimensions } from '../utils/validation';
import { FeatureSearch } from './sections/FeatureSearch';
import { ProjectMenu } from './sections/ProjectMenu';
import { DimensionsSection } from './sections/DimensionsSection';
import { LidSection } from './sections/LidSection';
import { DividersSection } from './sections/DividersSection';
import { PatternsSection } from './sections/PatternsSection';
import { TextEngraveSection } from './sections/TextEngraveSection';
import { SkadisSection } from './sections/SkadisSection';
import { ColorsSection } from './sections/ColorsSection';
import { SectionId } from './sections/types';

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

const RAIL_SECTIONS: Array<{ id: SectionId; label: string }> = [
  { id: 'dimensions', label: 'Wymiary' },
  { id: 'lid', label: 'Pokrywka' },
  { id: 'dividers', label: 'Przegrody' },
  { id: 'patterns', label: 'Wzory' },
  { id: 'text', label: 'Napisy' },
  { id: 'skadis', label: 'Skadis' },
  { id: 'colors', label: 'Kolory' },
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
  const [activeSection, setActiveSection] = useState<SectionId>('dimensions');
  const [simpleMode, setSimpleMode] = useState(false);
  const sectionContentRef = useRef<HTMLDivElement>(null);

  const dims = useMemo(() => computeDimensions(params), [params]);

  const handleSelectSection = (
    section: SectionId,
    requiresAdvanced?: boolean
  ) => {
    if (requiresAdvanced && simpleMode) {
      setSimpleMode(false);
    }
    setActiveSection(section);
    if (sectionContentRef.current) {
      sectionContentRef.current.scrollTop = 0;
    }
  };

  const sectionHasActive = (id: SectionId): boolean => {
    switch (id) {
      case 'lid':
        return params.lidType !== 'none';
      case 'dividers':
        return params.dividersEnabled;
      case 'patterns':
        return params.patternType !== 'none';
      case 'text':
        return params.textEngrave.enabled;
      case 'skadis':
        return params.skadis.enabled;
      case 'colors':
        return params.colors.stripeEnabled || params.colors.dualShellEnabled;
      default:
        return false;
    }
  };

  const exportBlockedReason = !canExport
    ? validation.errors[0] ??
      'Popraw błędy walidacji lub poczekaj na zakończenie generowania modelu.'
    : null;

  return (
    <aside className="sidebar" aria-label="Konfigurator pudełka">
      <header className="sidebar-header">
        <div className="brand">
          <span className="brand-title">pudlo3d</span>
          <span className="version-badge">v{version}</span>
        </div>

        <div className="header-actions">
          <ProjectMenu
            params={params}
            dimensions={dims}
            onChange={onChange}
            onSaveJson={onSaveJson}
          />

          <div
            className="segmented segmented-2 mode-switch"
            role="group"
            aria-label="Tryb interfejsu"
          >
            <button
              type="button"
              className={simpleMode ? 'active' : ''}
              aria-pressed={simpleMode}
              onClick={() => setSimpleMode(true)}
            >
              Prosty
            </button>
            <button
              type="button"
              className={!simpleMode ? 'active' : ''}
              aria-pressed={!simpleMode}
              onClick={() => setSimpleMode(false)}
            >
              Zaawansowany
            </button>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            title={
              theme === 'dark'
                ? 'Przełącz na jasny motyw'
                : 'Przełącz na ciemny motyw'
            }
            aria-label={
              theme === 'dark'
                ? 'Przełącz na jasny motyw'
                : 'Przełącz na ciemny motyw'
            }
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </header>

      <FeatureSearch onSelectFeature={handleSelectSection} />

      <div className="sidebar-body-grid">
        <nav className="section-rail" aria-label="Sekcje parametrów">
          {RAIL_SECTIONS.map((sec) => {
            const isActive = activeSection === sec.id;
            const hasActiveFeature = sectionHasActive(sec.id);
            return (
              <button
                key={sec.id}
                type="button"
                className={`rail-btn${isActive ? ' active' : ''}${
                  hasActiveFeature ? ' has-feature' : ''
                }`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleSelectSection(sec.id)}
              >
                <span className="rail-btn-label">{sec.label}</span>
                {hasActiveFeature && (
                  <span className="rail-dot" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="section-content" ref={sectionContentRef}>
          {activeSection === 'dimensions' && (
            <DimensionsSection
              params={params}
              bedSize={bedSize}
              simpleMode={simpleMode}
              onChange={onChange}
            />
          )}
          {activeSection === 'lid' && (
            <LidSection
              params={params}
              dimensions={dims}
              simpleMode={simpleMode}
              onChange={onChange}
            />
          )}
          {activeSection === 'dividers' && (
            <DividersSection
              params={params}
              dimensions={dims}
              simpleMode={simpleMode}
              onChange={onChange}
            />
          )}
          {activeSection === 'patterns' && (
            <PatternsSection
              params={params}
              simpleMode={simpleMode}
              onChange={onChange}
            />
          )}
          {activeSection === 'text' && (
            <TextEngraveSection params={params} onChange={onChange} />
          )}
          {activeSection === 'skadis' && (
            <SkadisSection
              params={params}
              dimensions={dims}
              simpleMode={simpleMode}
              onChange={onChange}
            />
          )}
          {activeSection === 'colors' && (
            <ColorsSection
              params={params}
              dimensions={dims}
              onChange={onChange}
            />
          )}
        </div>
      </div>

      {(validation.errors.length > 0 ||
        validation.warnings.length > 0 ||
        exportBlockedReason) && (
        <div className="validation-dock" role="status" aria-live="polite">
          {validation.errors.map((err, i) => (
            <div key={`err-${i}`} className="alert alert-error">
              <XCircle size={14} />
              <span>{err}</span>
            </div>
          ))}
          {validation.warnings.map((warn, i) => (
            <div key={`warn-${i}`} className="alert alert-warn">
              <AlertTriangle size={14} />
              <span>{warn}</span>
            </div>
          ))}
          {exportBlockedReason && validation.errors.length === 0 && (
            <div className="alert alert-error">
              <XCircle size={14} />
              <span>Eksport zablokowany: {exportBlockedReason}</span>
            </div>
          )}
        </div>
      )}

      {isMobile && (
        <footer className="sidebar-footer">
          <button
            type="button"
            className="btn-secondary mobile-preview-btn"
            onClick={onOpenMobilePreview}
          >
            <Eye size={14} />
            <span>Podgląd 3D</span>
          </button>
          <div className="export-row">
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
              title={
                exportBlockedReason ?? 'Pobierz archiwum ZIP z plikami STL per kolor'
              }
              onClick={onExportStlZip}
            >
              <FileArchive size={14} />
              <span>STL ZIP</span>
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={!canExport}
              title={
                exportBlockedReason ?? 'Pobierz wielokolorowy plik 3MF do slicera'
              }
              onClick={onExport3mf}
            >
              <FileBox size={14} />
              <span>3MF</span>
            </button>
          </div>
        </footer>
      )}
    </aside>
  );
};
