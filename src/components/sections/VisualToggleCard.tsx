import React from 'react';
import { ToggleSwitch } from '../ToggleSwitch';

export type VisualExplainKind =
  | 'bottom_chamfer'
  | 'stacking_lip'
  | 'finger_scoop'
  | 'magnets'
  | 'snap_fit'
  | 'drawer_frame'
  | 'gridfinity'
  | 'insert_cutout'
  | 'qr_code'
  | 'nfc_pocket'
  | 'split5'
  | 'clips';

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

      {kind === 'magnets' && (
        <>
          {/* Corner pocket in box rim + lid with matching magnet */}
          <path d="M10 30 V48 H78 V30" />
          <rect x="20" y="30" width="14" height="8" />
          {/* Lid above with magnet */}
          <path d="M10 10 H78 V20 H10 Z" />
          <rect x="20" y="14" width="14" height="6" />
          {/* Attraction arrows */}
          <path d="M27 22 V28" />
          <path d="M48 16 H68 M48 36 H68" />
        </>
      )}

      {kind === 'snap_fit' && (
        <>
          {/* Box wall with shallow groove */}
          <path d="M20 12 V48 H34 V32 L30 28 L34 24 V12 Z" />
          {/* Lid edge with rounded snap bump clicking into groove */}
          <path d="M38 12 H74 V20 H44 V24 L37 28 L44 32 V40 H38 Z" />
          <path d="M46 28 H58 M49 25 L46 28 L49 31" />
        </>
      )}

      {kind === 'drawer_frame' && (
        <>
          {/* Outer shelf frame */}
          <rect x="12" y="6" width="54" height="40" />
          <line x1="12" y1="26" x2="66" y2="26" />
          {/* Lower drawer slightly pulled out */}
          <rect x="16" y="30" width="46" height="12" />
          <rect x="24" y="33" width="38" height="12" />
          <line x1="40" y1="39" x2="48" y2="39" />
          {/* Upper drawer inside */}
          <rect x="16" y="10" width="46" height="12" />
        </>
      )}

      {kind === 'gridfinity' && (
        <>
          {/* Gridfinity 2-unit stepped base */}
          <path d="M12 10 V24 L17 28 V36 L20 40 H38 L41 36 V28 H47 V36 L50 40 H68 L71 36 V28 L76 24 V10" />
          {/* Base grid mat */}
          <line x1="6" y1="44" x2="82" y2="44" />
          <line x1="44" y1="40" x2="44" y2="47" />
        </>
      )}

      {kind === 'insert_cutout' && (
        <>
          {/* Insert tray with wrench-like cutout */}
          <rect x="10" y="10" width="68" height="32" />
          <path d="M22 21 A5 5 0 1 0 22 31 L27 28 H61 L66 31 A5 5 0 1 0 66 21 L61 24 H27 Z" />
          <circle cx="44" cy="26" r="5" />
        </>
      )}

      {kind === 'qr_code' && (
        <>
          {/* Lid top with QR modules */}
          <rect x="26" y="8" width="36" height="36" />
          <rect x="30" y="12" width="10" height="10" />
          <rect x="48" y="12" width="10" height="10" />
          <rect x="30" y="30" width="10" height="10" />
          <rect x="46" y="28" width="4" height="4" />
          <rect x="53" y="34" width="5" height="5" />
        </>
      )}

      {kind === 'nfc_pocket' && (
        <>
          {/* Box bottom with recessed NFC tag pocket underneath */}
          <path d="M10 12 V38 H28 V34 H60 V38 H78 V12" />
          <path d="M16 12 V28 H72 V12" />
          <line x1="34" y1="44" x2="54" y2="44" />
          <path d="M44 44 V36" />
        </>
      )}

      {kind === 'split5' && (
        <>
          {/* Center bottom plate + 4 flat walls around it */}
          <rect x="30" y="16" width="28" height="20" />
          <rect x="30" y="5" width="28" height="8" />
          <rect x="30" y="39" width="28" height="8" />
          <rect x="13" y="16" width="14" height="20" />
          <rect x="61" y="16" width="14" height="20" />
          {/* Tiny joint notches */}
          <line x1="27" y1="22" x2="30" y2="22" />
          <line x1="58" y1="30" x2="61" y2="30" />
        </>
      )}

      {kind === 'clips' && (
        <>
          {/* Left: 4 corners cap (+) */}
          <rect x="8" y="8" width="14" height="14" rx="3" />
          <rect x="26" y="8" width="14" height="14" rx="3" />
          <rect x="8" y="26" width="14" height="14" rx="3" />
          <rect x="26" y="26" width="14" height="14" rx="3" />
          <path d="M18 24 H30 M24 18 V30" strokeWidth={2.2} />
          {/* Right: 2 walls center clip */}
          <rect x="52" y="10" width="12" height="28" rx="2" />
          <rect x="66" y="10" width="12" height="28" rx="2" />
          <rect x="60" y="19" width="10" height="10" />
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
      <ToggleSwitch
        label={title}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
      <div className="visual-toggle-body">
        <ExplainSvg kind={kind} />
        <p className="hint-text">{description}</p>
      </div>
    </div>
  );
};
