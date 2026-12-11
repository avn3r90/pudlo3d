import React from 'react';
import type {
  BoxParams,
  ComputedDimensions,
  LidHandleSettings,
  LidHandleShape,
  LidType,
  ToleranceTestTarget,
} from '../../types/cad';
import { NumberSlider } from '../NumberSlider';
import { ToggleSwitch } from '../ToggleSwitch';
import { ToleranceTesterCard } from './ToleranceTesterCard';
import { HandleThumbnail, LidThumbnail } from './VisualThumbnails';
import { VisualToggleCard } from './VisualToggleCard';

interface LidSectionProps {
  params: BoxParams;
  dimensions: ComputedDimensions;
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

export const LidSection: React.FC<LidSectionProps> = ({
  params,
  dimensions,
  simpleMode,
  onChange,
  onDownloadToleranceTest,
}) => {
  const update = <K extends keyof BoxParams>(key: K, value: BoxParams[K]) => {
    onChange({ ...params, [key]: value });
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
            <ToggleSwitch
              label={
                params.lidType === 'hinge'
                  ? 'Przedni zatrzask (bez śrubek)'
                  : 'Zapadka zatrzaskowa (blokada)'
              }
              checked={params.lidDetent}
              onChange={(v) => update('lidDetent', v)}
            />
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
              kind="magnets"
              title="Magnesy w narożnikach"
              description="Wycina okrągłe gniazda w 4 narożnikach pudełka i pokrywki pod wklejane magnesy neodymowe."
              checked={params.magnetsEnabled}
              onChange={(v) => update('magnetsEnabled', v)}
            />

            {params.magnetsEnabled && (
              <>
                <NumberSlider
                  label="Średnica magnesu"
                  value={params.magnetDiameter}
                  min={3}
                  max={12}
                  step={1}
                  onChange={(v) => update('magnetDiameter', v)}
                />
                <NumberSlider
                  label="Grubość magnesu"
                  value={params.magnetThickness}
                  min={1}
                  max={5}
                  step={0.5}
                  onChange={(v) => update('magnetThickness', v)}
                />
              </>
            )}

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

      {params.lidType !== 'none' && onDownloadToleranceTest && (
        <ToleranceTesterCard
          target="lid"
          clearance={params.lidClearance}
          onDownload={onDownloadToleranceTest}
        />
      )}

      {params.lidType !== 'none' && (
        <div className="sub-group">
          <ToggleSwitch
            label="Uchwyt na pokrywce"
            checked={params.lidHandle.enabled}
            onChange={(v) => updateHandle('enabled', v)}
          />

          {params.lidHandle.enabled && (
            <>
              <div
                className="svg-tile-grid"
                role="radiogroup"
                aria-label="Kształt uchwytu"
              >
                {HANDLE_SHAPES.map((opt) => {
                  const active = params.lidHandle.shape === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`svg-tile${active ? ' active' : ''}`}
                      onClick={() => {
                        const nextHeight =
                          opt.value === 'recess'
                            ? Math.min(
                                params.lidHandle.height,
                                Math.max(
                                  0.6,
                                  Math.round((params.lidThickness - 0.8) * 10) / 10
                                )
                              )
                            : params.lidHandle.shape === 'recess' &&
                                params.lidHandle.height < 4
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
                      <HandleThumbnail shape={opt.value} />
                      <span className="svg-tile-label">{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <NumberSlider
                label="Szerokość / Średnica uchwytu"
                value={params.lidHandle.width}
                min={8}
                max={Math.max(20, Math.round(dimensions.lidOuterWidth - 6))}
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
                    min={-Math.max(10, Math.round(dimensions.lidOuterWidth / 2 - 8))}
                    max={Math.max(10, Math.round(dimensions.lidOuterWidth / 2 - 8))}
                    step={1}
                    onChange={(v) => updateHandle('offsetX', v)}
                  />

                  <NumberSlider
                    label="Przesunięcie Y (0 = środek)"
                    value={params.lidHandle.offsetY}
                    min={-Math.max(10, Math.round(dimensions.lidOuterDepth / 2 - 8))}
                    max={Math.max(10, Math.round(dimensions.lidOuterDepth / 2 - 8))}
                    step={1}
                    onChange={(v) => updateHandle('offsetY', v)}
                  />
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
