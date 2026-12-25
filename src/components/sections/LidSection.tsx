import React from 'react';
import type {
  BoxParams,
  LidSide,
  LidType,
  LidVentilationDirection,
  LidVentilationLayout,
  LidVentilationSettings,
  LidVentilationShape,
  ToleranceTestTarget,
} from '../../types/cad';
import { NumberSlider } from '../NumberSlider';
import { ToggleSwitch } from '../ToggleSwitch';
import { ToleranceTesterCard } from './ToleranceTesterCard';
import { LidThumbnail } from './VisualThumbnails';
import { VisualToggleCard } from './VisualToggleCard';

interface LidSectionProps {
  params: BoxParams;
  simpleMode: boolean;
  onChange: (next: BoxParams) => void;
  onDownloadToleranceTest?: (target: ToleranceTestTarget) => void;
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

export const LidSection: React.FC<LidSectionProps> = ({
  params,
  simpleMode,
  onChange,
  onDownloadToleranceTest,
}) => {
  const update = <K extends keyof BoxParams>(key: K, value: BoxParams[K]) => {
    onChange({ ...params, [key]: value });
  };

  const vent: LidVentilationSettings = params.lidVentilation ?? {
    enabled: false,
    shape: 'slots',
    direction: 'x',
    layout: 'full',
    width: 1.5,
    slotLength: 0,
    countPerRow: 3,
    rows: 6,
    gap: 3.0,
    margin: 4,
  };

  const updateVent = (patch: Partial<LidVentilationSettings>) => {
    onChange({
      ...params,
      lidVentilation: { ...vent, ...patch },
    });
  };

  return (
    <div className="section-body">
      <h2 className="section-heading">Pokrywka</h2>

      <div className="svg-tile-grid" role="radiogroup" aria-label="Typ pokrywki">
        {LID_OPTIONS.map((opt) => {
          const disabled =
            ((opt.value === 'sliding' ||
              opt.value === 'sliding_dovetail' ||
              opt.value === 'hinge') &&
              params.shape === 'round') ||
            (opt.value === 'screw' && params.shape === 'rect');
          const active = params.lidType === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              className={`svg-tile${active ? ' active' : ''}`}
              onClick={() => update('lidType', opt.value)}
            >
              <LidThumbnail type={opt.value} />
              <span className="svg-tile-label">{opt.label}</span>
            </button>
          );
        })}
      </div>

      {params.lidType !== 'none' && !simpleMode && (
        <div className="sub-group">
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

          {onDownloadToleranceTest && (
            <ToleranceTesterCard
              target="lid"
              clearance={params.lidClearance}
              onDownload={onDownloadToleranceTest}
            />
          )}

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
            <>
              <ToggleSwitch
                label={
                  params.lidType === 'hinge'
                    ? 'Przedni zatrzask (bez śrubek)'
                    : 'Zapadka zatrzaskowa (blokada)'
                }
                checked={params.lidDetent}
                onChange={(v) => update('lidDetent', v)}
              />
              <div className="sub-group">
                <span className="field-label">
                  {params.lidType === 'hinge'
                    ? 'Strona zatrzasku (zawias po przeciwnej)'
                    : 'Strona wsuwania pokrywki'}
                </span>
                <div className="segmented-2">
                  {(
                    [
                      { value: 'front', label: 'Przód (-Y)' },
                      { value: 'back', label: 'Tył (+Y)' },
                      { value: 'left', label: 'Lewo (-X)' },
                      { value: 'right', label: 'Prawo (+X)' },
                    ] as { value: LidSide; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={(params.lidSide ?? 'front') === opt.value ? 'active' : ''}
                      onClick={() => update('lidSide', opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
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
        </div>
      )}

      {params.shape === 'rect' &&
        !params.split5Parts &&
        (params.lidType === 'inset' || params.lidType === 'overfit') && (
          <div className="sub-group">
            <VisualToggleCard
              kind="snap_fit"
              title="Zatrzask klikający (Snap-fit)"
              description="Dodaje małe sprężyste wypusty po bokach pokrywki, żeby zamykała się na wyczuwalny klik."
              checked={params.snapFitEnabled}
              onChange={(v) => update('snapFitEnabled', v)}
            />
          </div>
        )}

      {params.lidType !== 'none' && (
        <div className="sub-group">
          <VisualToggleCard
            kind="qr_code"
            title="Kod QR na pokrywce"
            description="Generuje wypukły kod QR (w 3MF jako osobny kolor filamentu) do oznaczenia zawartości lub linku."
            checked={params.qrCode.enabled}
            onChange={(enabled) =>
              onChange({
                ...params,
                qrCode: { ...params.qrCode, enabled },
              })
            }
          />
          {params.qrCode.enabled && (
            <>
              <label className="field-label" htmlFor="qr-text-input">
                Tekst lub link kodu QR
              </label>
              <input
                id="qr-text-input"
                type="text"
                className="text-input"
                placeholder="np. Śruby M3 lub URL..."
                value={params.qrCode.text}
                onChange={(e) =>
                  onChange({
                    ...params,
                    qrCode: { ...params.qrCode, text: e.target.value },
                  })
                }
              />
              <NumberSlider
                label="Rozmiar kodu QR"
                value={params.qrCode.sizeMm}
                min={16}
                max={60}
                step={1}
                onChange={(sizeMm) =>
                  onChange({
                    ...params,
                    qrCode: { ...params.qrCode, sizeMm },
                  })
                }
              />
              <NumberSlider
                label="Wysokość reliefu QR"
                value={params.qrCode.heightMm}
                min={0.4}
                max={1.8}
                step={0.1}
                onChange={(heightMm) =>
                  onChange({
                    ...params,
                    qrCode: { ...params.qrCode, heightMm },
                  })
                }
              />
            </>
          )}
        </div>
      )}

      {params.lidType !== 'none' && (
        <div className="sub-group">
          <ToggleSwitch
            label="Otwory wentylacyjne w pokrywce"
            checked={vent.enabled}
            onChange={(enabled) => updateVent({ enabled })}
          />
          <p className="param-hint">
            {params.lidHandle.enabled
              ? 'Otwory automatycznie omijają strefę zamontowanego uchwytu.'
              : 'Dodaje paski (od 0,5 mm) lub drobne dziurki na powierzchni pokrywki.'}
          </p>

          {vent.enabled && (
            <>
              <div className="sub-group">
                <span className="field-label">Kształt otworów</span>
                <div className="segmented-2">
                  {(
                    [
                      { value: 'slots', label: 'Paski (szczeliny)' },
                      { value: 'holes', label: 'Drobne dziurki' },
                    ] as { value: LidVentilationShape; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={vent.shape === opt.value ? 'active' : ''}
                      onClick={() => updateVent({ shape: opt.value })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {vent.shape === 'slots' && (
                <div className="sub-group">
                  <span className="field-label">Kierunek pasków</span>
                  <div className="segmented-3">
                    {(
                      [
                        { value: 'x', label: 'Poziomo (X)' },
                        { value: 'y', label: 'Pionowo (Y)' },
                        { value: 'diag45', label: 'Skos 45°' },
                      ] as { value: LidVentilationDirection; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={vent.direction === opt.value ? 'active' : ''}
                        onClick={() => updateVent({ direction: opt.value })}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="sub-group">
                <span className="field-label">Rozmieszczenie</span>
                <div className="segmented-3">
                  {(
                    [
                      { value: 'full', label: 'Cała pokrywka' },
                      { value: 'center', label: 'Centrum' },
                      { value: 'sides', label: 'Po bokach' },
                    ] as { value: LidVentilationLayout; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={vent.layout === opt.value ? 'active' : ''}
                      onClick={() => updateVent({ layout: opt.value })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <NumberSlider
                label={vent.shape === 'slots' ? 'Szerokość paska' : 'Średnica dziurki'}
                value={vent.width}
                min={0.5}
                max={8.0}
                step={0.1}
                onChange={(width) => updateVent({ width })}
              />

              {vent.shape === 'slots' && (
                <NumberSlider
                  label="Długość paska (0 = auto)"
                  value={vent.slotLength}
                  min={0}
                  max={80}
                  step={1}
                  onChange={(slotLength) => updateVent({ slotLength })}
                />
              )}

              <NumberSlider
                label="Ilość w rzędzie"
                value={vent.countPerRow}
                min={1}
                max={20}
                step={1}
                unit=" szt."
                onChange={(countPerRow) => updateVent({ countPerRow })}
              />

              <NumberSlider
                label="Liczba rzędów"
                value={vent.rows}
                min={1}
                max={20}
                step={1}
                unit=" szt."
                onChange={(rows) => updateVent({ rows })}
              />

              <NumberSlider
                label="Odstęp między otworami"
                value={vent.gap}
                min={1.0}
                max={15.0}
                step={0.5}
                onChange={(gap) => updateVent({ gap })}
              />

              <NumberSlider
                label="Margines od krawędzi"
                value={vent.margin}
                min={2}
                max={25}
                step={1}
                onChange={(margin) => updateVent({ margin })}
              />
            </>
          )}
        </div>
      )}

    </div>
  );
};
