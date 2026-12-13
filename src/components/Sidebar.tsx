import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileArchive,
  FileBox,
  Moon,
  Sun,
  XCircle,
} from 'lucide-react';
import {
  BedSize,
  BoxParams,
  ToleranceTestTarget,
  ValidationResult,
} from '../types/cad';
import { computeDimensions } from '../utils/validation';
import { FeatureSearch } from './sections/FeatureSearch';
import { ProjectMenu } from './sections/ProjectMenu';
import { DimensionsSection } from './sections/DimensionsSection';
import { LidSection } from './sections/LidSection';
import { HandlesSection } from './sections/HandlesSection';
import { DividersSection } from './sections/DividersSection';
import { PatternsSection } from './sections/PatternsSection';
import { TextEngraveSection } from './sections/TextEngraveSection';
import { SkadisSection } from './sections/SkadisSection';
import { SkadisPresetsSection } from './sections/SkadisPresetsSection';
import { AddonsSection } from './sections/AddonsSection';
import { ClipsSection } from './sections/ClipsSection';
import { ColorsSection } from './sections/ColorsSection';
import { SectionId } from './sections/types';

interface SidebarProps {
  version: string;
  params: BoxParams;
  bedSize: BedSize;
  validation: ValidationResult;
  canExport: boolean;
  isMobile: boolean;
  activeSection: SectionId;
  onActiveSectionChange: (next: SectionId) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenMobilePreview: () => void;
  onChange: (next: BoxParams) => void;
  onExportStl: () => void;
  onExportStlZip: () => void;
  onExport3mf: () => void;
  onDownloadToleranceTest: (target: ToleranceTestTarget) => void;
  onSaveJson: () => void;
}

const RAIL_SECTIONS: Array<{ id: SectionId; label: string }> = [
  { id: 'dimensions', label: 'Wymiary' },
  { id: 'lid', label: 'Pokrywka' },
  { id: 'handles', label: 'Uchwyty' },
  { id: 'dividers', label: 'Przegrody' },
  { id: 'patterns', label: 'Wzory' },
  { id: 'text', label: 'Napisy' },
  { id: 'skadis_presets', label: 'Skadis' },
  { id: 'skadis', label: 'Haczyki Skadis' },
  { id: 'addons', label: 'Dodatki' },
  { id: 'clips', label: 'Łączniki' },
  { id: 'colors', label: 'Kolory' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  version,
  params,
  bedSize,
  validation,
  canExport,
  isMobile,
  activeSection,
  onActiveSectionChange,
  theme,
  onToggleTheme,
  onOpenMobilePreview,
  onChange,
  onExportStl,
  onExportStlZip,
  onExport3mf,
  onDownloadToleranceTest,
  onSaveJson,
}) => {
  const [simpleMode, setSimpleMode] = useState(false);
  const [mobileExportOpen, setMobileExportOpen] = useState(false);
  const sectionContentRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMobile || !railRef.current) return;
    const activeTab = railRef.current.querySelector<HTMLElement>('[aria-selected="true"]');
    activeTab?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [activeSection, isMobile]);

  const dims = useMemo(() => computeDimensions(params), [params]);

  const handleSelectSection = (
    section: SectionId,
    requiresAdvanced?: boolean
  ) => {
    if (requiresAdvanced && simpleMode) {
      setSimpleMode(false);
    }
    onActiveSectionChange(section);
    if (sectionContentRef.current) {
      sectionContentRef.current.scrollTop = 0;
    }
  };

  const handleRailKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    const prevKey = isMobile ? 'ArrowLeft' : 'ArrowUp';
    const nextKey = isMobile ? 'ArrowRight' : 'ArrowDown';
    if (e.key !== prevKey && e.key !== nextKey) return;
    e.preventDefault();
    const delta = e.key === nextKey ? 1 : -1;
    const nextIdx = (idx + delta + RAIL_SECTIONS.length) % RAIL_SECTIONS.length;
    handleSelectSection(RAIL_SECTIONS[nextIdx].id);
    const parent = e.currentTarget.parentElement;
    const targetBtn = parent?.querySelectorAll<HTMLButtonElement>('.rail-btn')[nextIdx];
    targetBtn?.focus();
  };

  const sectionHasActive = (id: SectionId): boolean => {
    switch (id) {
      case 'lid':
        return params.lidType !== 'none';
      case 'handles':
        return params.lidType !== 'none' && params.lidHandle.enabled;
      case 'dividers':
        return params.dividersEnabled;
      case 'patterns':
        return params.patternType !== 'none';
      case 'text':
        return params.textEngrave.enabled;
      case 'skadis_presets':
        return Boolean(
          params.skadisTiltDrawer?.enabled ||
            (params.skadisReady && params.skadisReady.activeModel !== 'none')
        );
      case 'skadis':
        return params.skadis.enabled;
      case 'addons':
        return params.magnetsEnabled || params.nfcPocketEnabled;
      case 'clips':
        return params.clips.enabled;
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

          <ProjectMenu
            params={params}
            dimensions={dims}
            isMobile={isMobile}
            theme={theme}
            onToggleTheme={onToggleTheme}
            onChange={onChange}
            onSaveJson={onSaveJson}
          />

          {!isMobile && (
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
          )}
        </div>
      </header>

      <FeatureSearch onSelectFeature={handleSelectSection} />

      <div className="sidebar-body-grid">
        <div
          ref={railRef}
          className="section-rail"
          role="tablist"
          aria-label="Sekcje parametrów"
          aria-orientation={isMobile ? 'horizontal' : 'vertical'}
        >
          {RAIL_SECTIONS.map((sec, idx) => {
            const isActive = activeSection === sec.id;
            const hasActiveFeature = sectionHasActive(sec.id);
            return (
              <button
                key={sec.id}
                type="button"
                role="tab"
                id={`tab-${sec.id}`}
                aria-selected={isActive}
                aria-controls={`panel-${sec.id}`}
                className={`rail-btn${isActive ? ' active' : ''}${
                  hasActiveFeature ? ' has-feature' : ''
                }`}
                onClick={() => handleSelectSection(sec.id)}
                onKeyDown={(e) => handleRailKeyDown(e, idx)}
              >
                <span className="rail-btn-label">{sec.label}</span>
                {hasActiveFeature && (
                  <span className="rail-dot" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>

        <div
          className="section-content"
          ref={sectionContentRef}
          role="tabpanel"
          id={`panel-${activeSection}`}
          aria-labelledby={`tab-${activeSection}`}
        >
          {activeSection === 'dimensions' && (
            <DimensionsSection
              params={params}
              bedSize={bedSize}
              simpleMode={simpleMode}
              onChange={onChange}
              onDownloadToleranceTest={onDownloadToleranceTest}
            />
          )}
          {activeSection === 'lid' && (
            <LidSection
              params={params}
              simpleMode={simpleMode}
              onChange={onChange}
              onDownloadToleranceTest={onDownloadToleranceTest}
            />
          )}
          {activeSection === 'handles' && (
            <HandlesSection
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
          {activeSection === 'skadis_presets' && (
            <SkadisPresetsSection
              params={params}
              simpleMode={simpleMode}
              onChange={onChange}
            />
          )}
          {activeSection === 'skadis' && (
            <SkadisSection
              params={params}
              dimensions={dims}
              simpleMode={simpleMode}
              onChange={onChange}
            />
          )}
          {activeSection === 'addons' && (
            <AddonsSection params={params} onChange={onChange} />
          )}
          {activeSection === 'clips' && (
            <ClipsSection
              params={params}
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
        <footer className="sidebar-footer mobile-footer">
          {mobileExportOpen && (
            <div
              id="mobile-export-sheet"
              className="mobile-export-sheet"
              role="region"
              aria-label="Formaty eksportu"
            >
              <button
                type="button"
                className="btn-secondary"
                disabled={!canExport}
                title={exportBlockedReason ?? 'Pobierz jeden plik STL'}
                onClick={() => {
                  onExportStl();
                  setMobileExportOpen(false);
                }}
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
                onClick={() => {
                  onExportStlZip();
                  setMobileExportOpen(false);
                }}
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
                onClick={() => {
                  onExport3mf();
                  setMobileExportOpen(false);
                }}
              >
                <FileBox size={14} />
                <span>3MF</span>
              </button>
            </div>
          )}

          <div className="mobile-bottom-bar">
            <button
              type="button"
              className="btn-secondary"
              onClick={onOpenMobilePreview}
            >
              <Eye size={14} />
              <span>Podgląd 3D</span>
            </button>
            <button
              type="button"
              className="btn-primary"
              aria-expanded={mobileExportOpen}
              aria-controls="mobile-export-sheet"
              onClick={() => setMobileExportOpen((prev) => !prev)}
            >
              <Download size={14} />
              <span>Eksport</span>
              {mobileExportOpen ? (
                <ChevronDown size={14} />
              ) : (
                <ChevronUp size={14} />
              )}
            </button>
          </div>
        </footer>
      )}
    </aside>
  );
};
