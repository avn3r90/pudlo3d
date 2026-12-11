import React, { useEffect, useRef, useState } from 'react';
import { FolderOpen, Moon, MoreHorizontal, Plus, Save, Sun, Trash2 } from 'lucide-react';
import type { BoxParams, ComputedDimensions } from '../../types/cad';
import {
  PRESETS,
  type PresetItem,
  loadCustomPresets,
  mergeWithDefaultParams,
  saveCustomPresets,
} from '../../utils/presets';

interface ProjectMenuProps {
  params: BoxParams;
  dimensions: ComputedDimensions;
  isMobile?: boolean;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  onChange: (next: BoxParams) => void;
  onSaveJson: () => void;
}

export const ProjectMenu: React.FC<ProjectMenuProps> = ({
  params,
  dimensions,
  isMobile = false,
  theme = 'dark',
  onToggleTheme,
  onChange,
  onSaveJson,
}) => {
  const [open, setOpen] = useState(false);
  const [customPresets, setCustomPresets] = useState<PresetItem[]>(() => loadCustomPresets());
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [isAddingPreset, setIsAddingPreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const handleSaveCustomPreset = () => {
    const trimmed = newPresetName.trim();
    if (!trimmed) return;
    const id = `custom_${Date.now()}`;
    const newItem: PresetItem = {
      id,
      name: trimmed,
      description: `${dimensions.outerWidth}×${dimensions.outerDepth}×${dimensions.outerHeight} mm`,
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
      setOpen(false);
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : 'Nie udało się wczytać pliku JSON.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="project-menu-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`mini-btn ${open ? 'active-outline' : ''}${isMobile ? ' icon-btn' : ''}`}
        aria-expanded={open}
        aria-label={isMobile ? 'Menu projektu i motywu' : 'Projekt i presety'}
        title={isMobile ? 'Projekt, presety i motyw' : 'Projekt i presety'}
        onClick={() => setOpen((o) => !o)}
      >
        {isMobile ? <MoreHorizontal size={16} /> : 'Projekt'}
      </button>

      {open && (
        <div className="project-popover" role="dialog" aria-label="Presety i projekt">
          <div className="project-popover-title">Presety i projekt</div>

          {isMobile && onToggleTheme && (
            <button
              type="button"
              className="btn-secondary project-theme-row"
              onClick={onToggleTheme}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              <span>{theme === 'dark' ? 'Jasny motyw' : 'Ciemny motyw'}</span>
            </button>
          )}

          <div className="row-inline">
            <select
              className="preset-select"
              aria-label="Wybierz preset"
              value={selectedPresetId}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedPresetId(val);
                const found =
                  PRESETS.find((p) => p.id === val) ?? customPresets.find((p) => p.id === val);
                if (found) {
                  setJsonError(null);
                  onChange(found.params);
                  setOpen(false);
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
                className="mini-btn btn-danger-outline"
                onClick={handleDeleteSelectedPreset}
                aria-label="Usuń wybrany własny preset"
                title="Usuń wybrany własny preset"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>

          {!isAddingPreset ? (
            <button
              type="button"
              className="mini-btn icon-btn full-width"
              onClick={() => setIsAddingPreset(true)}
            >
              <Plus size={13} /> Zapisz obecne ustawienia jako preset
            </button>
          ) : (
            <div className="row-inline">
              <input
                type="text"
                className="preset-input"
                placeholder="Nazwa presetu…"
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveCustomPreset();
                  if (e.key === 'Escape') setIsAddingPreset(false);
                }}
                autoFocus
              />
              <button type="button" className="mini-btn active-outline" onClick={handleSaveCustomPreset}>
                Zapisz
              </button>
              <button type="button" className="mini-btn" onClick={() => setIsAddingPreset(false)}>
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
              className="sr-only-input"
              onChange={handleJsonUpload}
            />
          </div>

          {jsonError && <div className="alert alert-error">{jsonError}</div>}
        </div>
      )}
    </div>
  );
};
