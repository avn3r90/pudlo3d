import { NumberSlider } from '../NumberSlider';
import { ToggleSwitch } from '../ToggleSwitch';
import {
  BoxParams,
  PatternMode,
  TextAlignX,
  TextAlignY,
  TextFace,
} from '../../types/cad';
import { QUICK_SYMBOLS, TEXT_FONTS } from '../../utils/textVectorize';

interface TextEngraveSectionProps {
  params: BoxParams;
  onChange: (next: BoxParams) => void;
}

const FACE_OPTIONS: Array<{ id: TextFace; label: string }> = [
  { id: 'front', label: 'Przód' },
  { id: 'back', label: 'Tył' },
  { id: 'left', label: 'Lewa' },
  { id: 'right', label: 'Prawa' },
  { id: 'bottom', label: 'Dno' },
  { id: 'lid', label: 'Pokrywka' },
];

export function TextEngraveSection({
  params,
  onChange,
}: TextEngraveSectionProps) {
  const { textEngrave } = params;

  const updateText = (patch: Partial<BoxParams['textEngrave']>) => {
    onChange({
      ...params,
      textEngrave: { ...textEngrave, ...patch },
    });
  };

  return (
    <div className="section-stack">
      <div className="section-heading">
        <h2>Grawerowanie napisów i ikon</h2>
        <ToggleSwitch
          label="Włącz grawerowanie napisów"
          checked={textEngrave.enabled}
          onChange={(enabled) => updateText({ enabled })}
        />
      </div>

      {!textEngrave.enabled ? (
        <p className="hint-text">
          Włącz grawerowanie, aby dodać napisy lub ikony na wybranej ściance lub
          pokrywce.
        </p>
      ) : (
        <>
          <div className="sub-group">
            <label className="field-label" htmlFor="engrave-text-input">
              Treść napisu
            </label>
            <input
              id="engrave-text-input"
              type="text"
              className="text-input"
              placeholder="Wpisz tekst lub wstaw ikonę..."
              value={textEngrave.text}
              onChange={(e) => updateText({ text: e.target.value })}
            />
            <div className="symbol-grid" aria-label="Szybkie symbole">
              {QUICK_SYMBOLS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  className="mini-btn symbol-btn"
                  title={`Wstaw ${sym}`}
                  onClick={() => updateText({ text: textEngrave.text + sym })}
                >
                  {sym}
                </button>
              ))}
            </div>
          </div>

          <div className="sub-group">
            <label className="field-label" htmlFor="engrave-font-select">
              Czcionka ({TEXT_FONTS.length} stylów)
            </label>
            <select
              id="engrave-font-select"
              className="select-input"
              value={textEngrave.fontId}
              onChange={(e) => updateText({ fontId: e.target.value })}
            >
              {TEXT_FONTS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sub-group">
            <span className="field-label">Płaszczyzna</span>
            <div className="face-grid">
              {FACE_OPTIONS.map((f) => {
                const disabled = f.id === 'lid' && params.lidType === 'none';
                return (
                  <button
                    key={f.id}
                    type="button"
                    disabled={disabled}
                    className={`mini-btn${textEngrave.face === f.id ? ' active' : ''}`}
                    onClick={() => updateText({ face: f.id })}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sub-group">
            <span className="field-label">Tryb</span>
            <div className="segmented segmented-3">
              {(['deboss', 'emboss', 'through'] as PatternMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={textEngrave.mode === mode ? 'active' : ''}
                  onClick={() => updateText({ mode })}
                >
                  {mode === 'deboss'
                    ? 'Wklęsły'
                    : mode === 'emboss'
                      ? 'Wypukły'
                      : 'Na wylot'}
                </button>
              ))}
            </div>
          </div>

          <NumberSlider
            label="Rozmiar czcionki"
            value={textEngrave.size}
            min={4}
            max={60}
            step={0.5}
            onChange={(size) => updateText({ size })}
          />

          {textEngrave.mode !== 'through' && (
            <NumberSlider
              label="Głębokość / wysokość reliefu"
              value={textEngrave.depth}
              min={0.2}
              max={4}
              step={0.1}
              onChange={(depth) => updateText({ depth })}
            />
          )}

          <div className="sub-group">
            <span className="field-label">Wyrównanie poziome</span>
            <div className="segmented segmented-3">
              {(['left', 'center', 'right'] as TextAlignX[]).map((ax) => (
                <button
                  key={ax}
                  type="button"
                  className={textEngrave.alignX === ax ? 'active' : ''}
                  onClick={() => updateText({ alignX: ax })}
                >
                  {ax === 'left'
                    ? 'Lewo'
                    : ax === 'center'
                      ? 'Środek'
                      : 'Prawo'}
                </button>
              ))}
            </div>
          </div>

          <div className="sub-group">
            <span className="field-label">Wyrównanie pionowe</span>
            <div className="segmented segmented-3">
              {(['top', 'center', 'bottom'] as TextAlignY[]).map((ay) => (
                <button
                  key={ay}
                  type="button"
                  className={textEngrave.alignY === ay ? 'active' : ''}
                  onClick={() => updateText({ alignY: ay })}
                >
                  {ay === 'top' ? 'Góra' : ay === 'center' ? 'Środek' : 'Dół'}
                </button>
              ))}
            </div>
          </div>

          <NumberSlider
            label="Margines od krawędzi"
            value={textEngrave.margin}
            min={1}
            max={30}
            step={0.5}
            onChange={(margin) => updateText({ margin })}
          />

          <NumberSlider
            label="Przesunięcie ręczne X"
            value={textEngrave.offsetX}
            min={-80}
            max={80}
            step={0.5}
            onChange={(offsetX) => updateText({ offsetX })}
          />

          <NumberSlider
            label="Przesunięcie ręczne Y"
            value={textEngrave.offsetY}
            min={-80}
            max={80}
            step={0.5}
            onChange={(offsetY) => updateText({ offsetY })}
          />
        </>
      )}
    </div>
  );
}
