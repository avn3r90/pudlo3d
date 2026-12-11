import React from 'react';
import type { BoxParams } from '../../types/cad';
import { NumberSlider } from '../NumberSlider';
import { VisualToggleCard } from './VisualToggleCard';

interface AddonsSectionProps {
  params: BoxParams;
  onChange: (next: BoxParams) => void;
}

export const AddonsSection: React.FC<AddonsSectionProps> = ({
  params,
  onChange,
}) => {
  const update = <K extends keyof BoxParams>(key: K, value: BoxParams[K]) => {
    onChange({ ...params, [key]: value });
  };

  const magnetsSupported =
    params.shape === 'rect' &&
    !params.split5Parts &&
    (params.lidType === 'inset' || params.lidType === 'overfit');

  return (
    <div className="section-body">
      <div className="section-heading">
        <h2>Dodatki</h2>
      </div>

      <div className="sub-group">
        <VisualToggleCard
          kind="magnets"
          title="Magnesy w narożnikach"
          description="Wycina okrągłe gniazda w 4 narożnikach pudełka i pokrywki pod wklejane magnesy neodymowe."
          checked={params.magnetsEnabled}
          disabled={!magnetsSupported}
          onChange={(v) => update('magnetsEnabled', v)}
        />

        {!magnetsSupported && (
          <p className="hint-text">
            Magnesy w narożnikach są dostępne dla pudełek prostokątnych (bez
            podziału na 5 części) z pokrywką <strong>Na rancie</strong> lub{' '}
            <strong>Nakładaną</strong>.
          </p>
        )}

        {magnetsSupported && params.magnetsEnabled && (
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
      </div>

      <div className="sub-group">
        <VisualToggleCard
          kind="nfc_pocket"
          title="Kieszonka na tag NFC pod dnem"
          description="Wycina płytką wnękę od spodu pudełka na naklejkę NFC (np. do szybkiego skanowania telefonem)."
          checked={params.nfcPocketEnabled}
          disabled={params.split5Parts}
          onChange={(v) => update('nfcPocketEnabled', v)}
        />

        {params.split5Parts && (
          <p className="hint-text">
            Kieszonka NFC jest wyłączona w trybie podziału pudełka na 5 części.
          </p>
        )}

        {!params.split5Parts && params.nfcPocketEnabled && (
          <NumberSlider
            label="Średnica tagu NFC"
            value={params.nfcDiameter}
            min={14}
            max={36}
            step={1}
            onChange={(v) => update('nfcDiameter', v)}
          />
        )}
      </div>
    </div>
  );
};
