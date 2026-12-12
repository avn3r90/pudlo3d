import React from 'react';
import type { LidHandleShape, LidType, PatternType } from '../../types/cad';

export const LidThumbnail: React.FC<{ type: LidType }> = ({ type }) => {
  return (
    <svg
      viewBox="0 0 48 32"
      className="svg-thumb"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {type === 'none' && (
        <>
          <path d="M8 10 V28 H40 V10" />
          <path d="M12 10 V24 H36 V10" />
          <line x1="8" y1="10" x2="12" y2="10" />
          <line x1="36" y1="10" x2="40" y2="10" />
        </>
      )}

      {type === 'inset' && (
        <>
          <path d="M8 8 V28 H40 V8" />
          <path d="M12 15 V24 H36 V15" />
          <path d="M12 15 L15 18 V15" />
          <path d="M36 15 L33 18 V15" />
          <rect x="13" y="8" width="22" height="5" />
        </>
      )}

      {type === 'overfit' && (
        <>
          <path d="M11 14 V28 H37 V14" />
          <path d="M15 14 V24 H33 V14" />
          <path d="M6 16 V7 H42 V16 H38 V11 H10 V16 Z" />
        </>
      )}

      {type === 'sliding' && (
        <>
          <path d="M8 8 V28 H40 V8" />
          <path d="M12 15 V24 H36 V15" />
          <path d="M12 8 H16 V11 H12 V15" />
          <path d="M36 8 H32 V11 H36 V15" />
          <rect x="13" y="10" width="22" height="4" />
          <path d="M21 6 L24 3 L27 6" />
        </>
      )}

      {type === 'sliding_dovetail' && (
        <>
          <path d="M8 8 V28 H40 V8" />
          <path d="M12 16 V24 H36 V16" />
          <path d="M12 8 H16 L13 15 H12" />
          <path d="M36 8 H32 L35 15 H36" />
          <polygon points="15,9 33,9 35,14 13,14" />
        </>
      )}

      {type === 'screw' && (
        <>
          <path d="M10 15 V28 H38 V15" />
          <path d="M14 15 V24 H34 V15" />
          <path d="M13 15 V10 H35 V15" />
          <line x1="12" y1="12" x2="15" y2="11" />
          <line x1="33" y1="13" x2="36" y2="12" />
          <path d="M8 14 V6 H40 V14" />
        </>
      )}

      {type === 'hinge' && (
        <>
          <path d="M10 12 V28 H38 V12" />
          <path d="M14 12 V24 H34 V12" />
          <circle cx="9" cy="11" r="2.5" />
          <path d="M11 9 L37 5 L38 9 L12 12" />
        </>
      )}
    </svg>
  );
};

export const HandleThumbnail: React.FC<{ shape: LidHandleShape }> = ({
  shape,
}) => {
  return (
    <svg
      viewBox="0 0 48 30"
      className="svg-thumb"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Lid base surface */}
      <line x1="4" y1="24" x2="44" y2="24" />

      {shape === 'arch' && (
        <>
          <path d="M11 24 V14 C11 7 37 7 37 14 V24" />
          <path d="M16 24 V15 C16 11 32 11 32 15 V24" />
        </>
      )}

      {shape === 'bar' && (
        <>
          <rect x="11" y="9" width="26" height="5" />
          <rect x="13" y="14" width="4" height="10" />
          <rect x="31" y="14" width="4" height="10" />
        </>
      )}

      {shape === 'knob' && (
        <>
          <circle cx="24" cy="11" r="6" />
          <path d="M21 17 V24 M27 17 V24" />
        </>
      )}

      {shape === 'cylinder' && (
        <>
          <path d="M17 24 V9 A7 2.5 0 0 1 31 9 V24" />
          <ellipse cx="24" cy="9" rx="7" ry="2.5" />
        </>
      )}

      {shape === 'hex_knob' && (
        <>
          <polygon points="24,5 31,9 31,15 24,19 17,15 17,9" />
          <path d="M21 18 V24 M27 18 V24" />
        </>
      )}

      {shape === 'cone' && <polygon points="15,24 19,10 29,10 33,24" />}

      {shape === 'chamfer_bar' && (
        <polygon points="11,24 16,12 32,12 37,24" />
      )}

      {shape === 'tab' && <path d="M16 24 V12 C16 8 32 8 32 12 V24" />}

      {shape === 'ring' && (
        <>
          <circle cx="24" cy="13" r="8" />
          <circle cx="24" cy="13" r="4" />
          <line x1="21" y1="21" x2="21" y2="24" />
          <line x1="27" y1="21" x2="27" y2="24" />
        </>
      )}

      {shape === 't_handle' && (
        <>
          <rect x="11" y="8" width="26" height="5" />
          <rect x="21" y="13" width="6" height="11" />
        </>
      )}

      {shape === 'recess' && (
        <>
          <path d="M4 24 H13 V28 H35 V24 H44" />
        </>
      )}
    </svg>
  );
};

export const PatternThumbnail: React.FC<{ type: PatternType }> = ({ type }) => {
  return (
    <svg
      viewBox="0 0 40 28"
      className="svg-thumb svg-thumb-pattern"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {type === 'none' && (
        <>
          <rect x="4" y="4" width="32" height="20" />
          <line x1="8" y1="20" x2="32" y2="8" />
        </>
      )}

      {type === 'honeycomb' && (
        <>
          <polygon points="12,4 17,7 17,13 12,16 7,13 7,7" />
          <polygon points="24,4 29,7 29,13 24,16 19,13 19,7" />
          <polygon points="18,13 23,16 23,22 18,25 13,22 13,16" />
          <polygon points="30,13 35,16 35,22 30,25 25,22 25,16" />
        </>
      )}

      {type === 'squares' && (
        <>
          <rect x="6" y="4" width="7" height="7" />
          <rect x="16.5" y="4" width="7" height="7" />
          <rect x="27" y="4" width="7" height="7" />
          <rect x="6" y="15" width="7" height="7" />
          <rect x="16.5" y="15" width="7" height="7" />
          <rect x="27" y="15" width="7" height="7" />
        </>
      )}

      {type === 'diamonds' && (
        <>
          <polygon points="12,4 17,9 12,14 7,9" />
          <polygon points="28,4 33,9 28,14 23,9" />
          <polygon points="20,13 25,18 20,23 15,18" />
        </>
      )}

      {type === 'circles' && (
        <>
          <circle cx="11" cy="9" r="4" />
          <circle cx="23" cy="9" r="4" />
          <circle cx="17" cy="19" r="4" />
          <circle cx="29" cy="19" r="4" />
        </>
      )}

      {type === 'dots' && (
        <>
          <circle cx="9" cy="7" r="1.8" />
          <circle cx="20" cy="7" r="1.8" />
          <circle cx="31" cy="7" r="1.8" />
          <circle cx="9" cy="14" r="1.8" />
          <circle cx="20" cy="14" r="1.8" />
          <circle cx="31" cy="14" r="1.8" />
          <circle cx="9" cy="21" r="1.8" />
          <circle cx="20" cy="21" r="1.8" />
          <circle cx="31" cy="21" r="1.8" />
        </>
      )}

      {type === 'slots' && (
        <>
          <rect x="7" y="4" width="4" height="20" rx="2" />
          <rect x="18" y="4" width="4" height="20" rx="2" />
          <rect x="29" y="4" width="4" height="20" rx="2" />
        </>
      )}

      {type === 'stripes' && (
        <>
          <line x1="6" y1="6" x2="34" y2="6" />
          <line x1="6" y1="11.5" x2="34" y2="11.5" />
          <line x1="6" y1="17" x2="34" y2="17" />
          <line x1="6" y1="22.5" x2="34" y2="22.5" />
        </>
      )}

      {type === 'triangles' && (
        <>
          <polygon points="11,5 16,13 6,13" />
          <polygon points="27,5 32,13 22,13" />
          <polygon points="19,15 24,23 14,23" />
        </>
      )}

      {type === 'stars' && (
        <>
          <polygon points="12,5 13.8,9 18,9.4 14.8,12.2 15.8,16.5 12,14.2 8.2,16.5 9.2,12.2 6,9.4 10.2,9" />
          <polygon points="28,11 29.8,15 34,15.4 30.8,18.2 31.8,22.5 28,20.2 24.2,22.5 25.2,18.2 22,15.4 26.2,15" />
        </>
      )}

      {type === 'chevron' && (
        <>
          <polyline points="6,10 13,5 20,10 27,5 34,10" />
          <polyline points="6,17 13,12 20,17 27,12 34,17" />
          <polyline points="6,24 13,19 20,24 27,19 34,24" />
        </>
      )}

      {type === 'plus' && (
        <>
          <path d="M11 6 V12 M8 9 H14" />
          <path d="M27 6 V12 M24 9 H30" />
          <path d="M19 15 V21 M16 18 H22" />
        </>
      )}

      {type === 'octagons' && (
        <>
          <polygon points="10,5 15,5 18,8 18,13 15,16 10,16 7,13 7,8" />
          <polygon points="26,12 31,12 34,15 34,20 31,23 26,23 23,20 23,15" />
        </>
      )}

      {type === 'hearts' && (
        <>
          <path d="M13 14 C8 10 8 6 11 6 C12.5 6 13 7.5 13 7.5 C13 7.5 13.5 6 15 6 C18 6 18 10 13 14 Z" />
          <path d="M27 22 C22 18 22 14 25 14 C26.5 14 27 15.5 27 15.5 C27 15.5 27.5 14 29 14 C32 14 32 18 27 22 Z" />
        </>
      )}

      {type === 'knurl' && (
        <>
          <line x1="6" y1="22" x2="22" y2="6" />
          <line x1="14" y1="22" x2="30" y2="6" />
          <line x1="22" y1="22" x2="34" y2="10" />
          <line x1="6" y1="6" x2="22" y2="22" />
          <line x1="14" y1="6" x2="30" y2="22" />
          <line x1="22" y1="6" x2="34" y2="18" />
        </>
      )}

      {type === 'basket_mesh' && (
        <>
          <rect x="6" y="4" width="6" height="4" rx="1" />
          <rect x="16" y="4" width="6" height="4" rx="1" />
          <rect x="26" y="4" width="6" height="4" rx="1" />
          <rect x="11" y="12" width="6" height="4" rx="1" />
          <rect x="21" y="12" width="6" height="4" rx="1" />
          <rect x="6" y="20" width="6" height="4" rx="1" />
          <rect x="16" y="20" width="6" height="4" rx="1" />
          <rect x="26" y="20" width="6" height="4" rx="1" />
        </>
      )}

      {type === 'braid' && (
        <>
          <line x1="7" y1="10" x2="15" y2="4" />
          <line x1="15" y1="4" x2="23" y2="10" />
          <line x1="23" y1="10" x2="31" y2="4" />
          <line x1="7" y1="18" x2="15" y2="12" />
          <line x1="15" y1="12" x2="23" y2="18" />
          <line x1="23" y1="18" x2="31" y2="12" />
          <line x1="7" y1="25" x2="15" y2="19" />
          <line x1="15" y1="19" x2="23" y2="25" />
          <line x1="23" y1="25" x2="31" y2="19" />
        </>
      )}

      {type === 'waves' && (
        <>
          <path d="M5 8 Q12 4 20 8 T35 8" />
          <path d="M5 15 Q12 11 20 15 T35 15" />
          <path d="M5 22 Q12 18 20 22 T35 22" />
        </>
      )}

      {type === 'louvers' && (
        <>
          <line x1="7" y1="4" x2="7" y2="24" />
          <line x1="12" y1="4" x2="12" y2="24" />
          <line x1="17" y1="4" x2="17" y2="24" />
          <line x1="22" y1="4" x2="22" y2="24" />
          <line x1="27" y1="4" x2="27" y2="24" />
          <line x1="32" y1="4" x2="32" y2="24" />
        </>
      )}

      {type === 'gradient_dots' && (
        <>
          <circle cx="10" cy="6" r="1.1" />
          <circle cx="20" cy="6" r="1.1" />
          <circle cx="30" cy="6" r="1.1" />
          <circle cx="10" cy="13" r="1.9" />
          <circle cx="20" cy="13" r="1.9" />
          <circle cx="30" cy="13" r="1.9" />
          <circle cx="10" cy="21" r="2.8" />
          <circle cx="20" cy="21" r="2.8" />
          <circle cx="30" cy="21" r="2.8" />
        </>
      )}

      {type === 'bricks' && (
        <>
          <rect x="5" y="4" width="12" height="5" />
          <rect x="20" y="4" width="12" height="5" />
          <rect x="11" y="12" width="12" height="5" />
          <rect x="26" y="12" width="9" height="5" />
          <rect x="5" y="20" width="12" height="5" />
          <rect x="20" y="20" width="12" height="5" />
        </>
      )}

      {type === 'bubbles' && (
        <>
          <circle cx="10" cy="8" r="3" />
          <circle cx="21" cy="7" r="1.8" />
          <circle cx="30" cy="10" r="3.5" />
          <circle cx="15" cy="18" r="4" />
          <circle cx="27" cy="20" r="2.2" />
          <circle cx="8" cy="21" r="1.7" />
        </>
      )}
    </svg>
  );
};
