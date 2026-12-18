import React from 'react';
import type {
  BoxParams,
  PatternFaces,
  PatternMode,
  PatternType,
  PatternZone,
} from '../../types/cad';
import { NumberSlider } from '../NumberSlider';
import { ToggleSwitch } from '../ToggleSwitch';
import { PatternThumbnail } from './VisualThumbnails';

interface PatternsSectionProps {
  params: BoxParams;
  simpleMode: boolean;
  onChange: (next: BoxParams) => void;
}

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
  { value: 'braid', label: 'Warkocz (plecionka)' },
  { value: 'waves', label: 'Fale' },
  { value: 'louvers', label: 'Lamelki' },
  { value: 'bricks', label: 'Cegiełki' },
  { value: 'gradient_dots', label: 'Gradient kropek' },
  { value: 'bubbles', label: 'Bąbelki' },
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

export const PatternsSection: React.FC<PatternsSectionProps> = ({
  params,
  simpleMode,
  onChange,
}) => {
  const update = <K extends keyof BoxParams>(key: K, value: BoxParams[K]) => {
    onChange({ ...params, [key]: value });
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
    <div className="section-body">
      <h2 className="section-heading">Wzory na ścianach</h2>

      <div className="svg-tile-grid" role="radiogroup" aria-label="Wzór na ścianach">
        {PATTERN_OPTIONS.map((opt) => {
          const active = params.patternType === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              className={`svg-tile${active ? ' active' : ''}`}
              onClick={() => update('patternType', opt.value)}
            >
              <PatternThumbnail type={opt.value} />
              <span className="svg-tile-label">{opt.label}</span>
            </button>
          );
        })}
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

          {params.patternMode === 'emboss' && (
            <ToggleSwitch
              label="Osobny kolor wzoru (3MF)"
              checked={Boolean(params.patternEmbossSeparateColor)}
              onChange={(v) => update('patternEmbossSeparateColor', v)}
            />
          )}

          {params.patternMode === 'deboss' && (
            <ToggleSwitch
              label="Wypełnij wyżłobienie kolorem (wkładka 3MF)"
              checked={params.patternInlay}
              onChange={(v) => update('patternInlay', v)}
            />
          )}

          <div className="face-grid">
            {FACE_LABELS.map((f) => {
              const disabled =
                (f.key === 'lid' && params.lidType === 'none') ||
                (params.shape === 'round' &&
                  (f.key === 'front' ||
                    f.key === 'back' ||
                    f.key === 'left' ||
                    f.key === 'right'));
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

          <div className="sub-group">
            <span className="field-label">Strefa wzoru</span>
            <div className="segmented-3">
              {(
                [
                  { value: 'full', label: 'Cała ściana' },
                  { value: 'top', label: 'Górna część' },
                  { value: 'bottom', label: 'Dolna część' },
                ] as { value: PatternZone; label: string }[]
              ).map((z) => (
                <button
                  key={z.value}
                  type="button"
                  className={params.patternZone === z.value ? 'active' : ''}
                  onClick={() => update('patternZone', z.value)}
                >
                  {z.label}
                </button>
              ))}
            </div>
            <ToggleSwitch
              label="Zaokrąglij oczka (miękkie krawędzie)"
              checked={params.patternSoften}
              onChange={(v) => update('patternSoften', v)}
            />
            <ToggleSwitch
              label="Odwróć wzór (Pozytyw ↔ Negatyw)"
              checked={params.patternInvert}
              onChange={(v) => update('patternInvert', v)}
            />
          </div>

          {params.patternLayoutMode === 'count' && (
            <div className="sub-group">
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
                  onClick={() => onChange({ ...params, patternOffsetX: 0, patternOffsetY: 0 })}
                >
                  Wyśrodkuj wzór
                </button>
              )}
            </div>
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
            <div className="sub-group">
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

              <ToggleSwitch
                label="Połącz margines lewy i prawy"
                checked={params.patternLinkLR}
                onChange={(linked) =>
                  onChange({
                    ...params,
                    patternLinkLR: linked,
                    patternRightMargin: linked
                      ? params.patternLeftMargin
                      : params.patternRightMargin,
                  })
                }
              />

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

              <ToggleSwitch
                label="Połącz margines góra i dół"
                checked={params.patternLinkTB}
                onChange={(linked) =>
                  onChange({
                    ...params,
                    patternLinkTB: linked,
                    patternTopMargin: linked
                      ? params.patternBottomMargin
                      : params.patternTopMargin,
                  })
                }
              />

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
            </div>
          )}
        </>
      )}
    </div>
  );
};
