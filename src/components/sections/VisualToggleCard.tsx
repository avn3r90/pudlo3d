import React from 'react';
import { ToggleSwitch } from '../ToggleSwitch';

export type VisualExplainKind = 'bottom_chamfer' | 'stacking_lip' | 'finger_scoop';

interface VisualToggleCardProps {
  kind: VisualExplainKind;
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}

const ExplainSvg: React.FC<{ kind: VisualExplainKind }> = ({ kind }) => {
  return (
    <svg
      viewBox="0 0 88 52"
      className="visual-toggle-svg"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {kind === 'bottom_chamfer' && (
        <>
          {/* Print bed line */}
          <line x1="4" y1="44" x2="84" y2="44" />
          {/* Left: normal sharp corner with elephant foot bulge */}
          <path d="M10 10 V40 C10 43 7 44 6 44 H32 V10" />
          <line x1="20" y1="36" x2="10" y2="42" />
          {/* Arrow */}
          <path d="M39 27 H49 M46 24 L49 27 L46 30" />
          {/* Right: chamfered corner */}
          <path d="M56 10 V38 L62 44 H80 V10" />
        </>
      )}

      {kind === 'stacking_lip' && (
        <>
          {/* Lower box top */}
          <path d="M12 28 V48 H76 V28" />
          <path d="M18 28 V42 H70 V28" />
          {/* Upper box with stepped stacking bottom dropping inside */}
          <path d="M12 6 V21 L19 26 V32 H69 V26 L76 21 V6" />
        </>
      )}

      {kind === 'finger_scoop' && (
        <>
          {/* Compartment cross-section with curved/sloped front floor ramp */}
          <path d="M10 10 V44 H78 V10" />
          <path d="M16 14 V38 H72 V14" />
          {/* Front scoop ramp */}
          <path d="M16 24 L32 38" />
          {/* Small screw / item sliding up */}
          <circle cx="29" cy="31" r="3" />
          <path d="M35 28 L46 18 M41 18 H46 V23" />
        </>
      )}
    </svg>
  );
};

export const VisualToggleCard: React.FC<VisualToggleCardProps> = ({
  kind,
  title,
  description,
  checked,
  disabled = false,
  onChange,
}) => {
  return (
    <div className={`visual-toggle-card${checked ? ' active' : ''}`}>
      <div className="row-inline">
        <span className="field-label">{title}</span>
        <ToggleSwitch
          label={title}
          checked={checked}
          disabled={disabled}
          onChange={onChange}
        />
      </div>
      <div className="visual-toggle-body">
        <ExplainSvg kind={kind} />
        <p className="hint-text">{description}</p>
      </div>
    </div>
  );
};
