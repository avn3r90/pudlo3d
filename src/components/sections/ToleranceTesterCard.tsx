import React from 'react';
import { Download } from 'lucide-react';
import type { ToleranceTestTarget } from '../../types/cad';

interface ToleranceTesterCardProps {
  target: ToleranceTestTarget;
  clearance: number;
  onDownload: (target: ToleranceTestTarget) => void;
}

export const ToleranceTesterCard: React.FC<ToleranceTesterCardProps> = ({
  target,
  clearance,
  onDownload,
}) => {
  const tight = Math.max(0.05, Math.round((clearance - 0.05) * 100) / 100);
  const current = Math.round(clearance * 100) / 100;
  const loose = Math.round((clearance + 0.05) * 100) / 100;
  const fieldName = target === 'split5' ? 'Luz złączy' : 'Luz pasowania';
  const titleText =
    target === 'split5'
      ? 'Test luzu złączy 5 części (~10 min)'
      : 'Test luzu pasowania pokrywki (~10 min)';

  return (
    <div className="tolerance-card">
      <div className="tolerance-header">
        <span className="field-label">{titleText}</span>
      </div>

      <div className="tolerance-visual-row">
        <svg
          viewBox="0 0 120 56"
          className="tolerance-svg"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Base strip with 3 sockets + 1, 2, 3 notches */}
          <path d="M6 26 H20 V38 H30 V26 H54 V38 H66 V26 H88 V38 H102 V26 H114 V50 H6 Z" />
          {/* Step notches at bottom edge: 1, 2, 3 */}
          <line x1="25" y1="47" x2="25" y2="50" />
          <line x1="58" y1="47" x2="58" y2="50" />
          <line x1="62" y1="47" x2="62" y2="50" />
          <line x1="91" y1="47" x2="91" y2="50" />
          <line x1="95" y1="47" x2="95" y2="50" />
          <line x1="99" y1="47" x2="99" y2="50" />

          {/* Sliding test key */}
          <path d="M51 6 H69 V14 H65 V22 H55 V14 H51 Z" />
          <path d="M60 17 V25 M57 22 L60 25 L63 22" />
        </svg>

        <p className="hint-text">
          Wydrukuj małą próbkę z 3 gniazdami (1, 2 lub 3 nacięcia na brzegu),
          sprawdź które pasuje najlepiej i wpisz tę wartość w polu{' '}
          <strong>„{fieldName}”</strong> powyżej.
        </p>
      </div>

      <div className="tolerance-pills" aria-label="Warianty luzu w próbce">
        <span className="tolerance-pill">
          1 nacięcie: {tight.toFixed(2)} mm
        </span>
        <span className="tolerance-pill active">
          2 nacięcia: {current.toFixed(2)} mm
        </span>
        <span className="tolerance-pill">
          3 nacięcia: {loose.toFixed(2)} mm
        </span>
      </div>

      <button
        type="button"
        className="btn-secondary tolerance-btn"
        onClick={() => onDownload(target)}
      >
        <Download size={14} />
        <span>Pobierz próbkę testową (STL)</span>
      </button>
    </div>
  );
};
