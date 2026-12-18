import React from 'react';
import type { BoxParams, ComputedDimensions } from '../types/cad';
import { computeSkadisGridSlots, SkadisSlot } from '../utils/skadisLayout';

interface SkadisEditor2DProps {
  params: BoxParams;
  dimensions: ComputedDimensions;
  onToggleSlot: (slotId: string) => void;
  onResetAll: () => void;
  slotsOverride?: SkadisSlot[];
  wallWidth?: number;
  wallHeight?: number;
  bottomThickness?: number;
  disabledCount?: number;
}

export const SkadisEditor2D: React.FC<SkadisEditor2DProps> = ({
  params,
  dimensions,
  onToggleSlot,
  onResetAll,
  slotsOverride,
  wallWidth,
  wallHeight,
  bottomThickness,
  disabledCount,
}) => {
  const slots = slotsOverride ?? computeSkadisGridSlots(params, dimensions);
  const activeCount = slots.filter((s) => s.enabled).length;
  const effectiveDisabledCount = disabledCount ?? params.skadis.disabledSlots.length;

  const wallW = Math.max(20, wallWidth ?? dimensions.outerWidth);
  const wallH = Math.max(20, wallHeight ?? dimensions.outerHeight);
  const effBottom = bottomThickness ?? params.bottomThickness;
  const scale = Math.min(250 / wallW, 150 / wallH);
  const viewW = Math.max(60, wallW * scale);
  const viewH = Math.max(45, wallH * scale);

  const hookDrawW = Math.max(6, (params.skadis.slotWidth + 6) * scale);
  const hookDrawH = Math.max(10, 14 * scale);

  const enabledSlots = slots.filter((s) => s.enabled);
  const topEnabledSlots = enabledSlots.filter((s) => s.row === 0);
  const staggeredSupports: Array<{ x: number; z: number }> = [];
  if (params.skadis.staggeredSupport !== false && topEnabledSlots.length === 1) {
    const top = topEnabledSlots[0];
    const supportZ = top.z - 20;
    const halfLimit = wallW / 2 - 2.4;
    if (supportZ >= effBottom + 6) {
      for (const dx of [-20, 20]) {
        const px = top.x + dx;
        if (Math.abs(px) <= halfLimit) {
          staggeredSupports.push({ x: px, z: supportZ });
        }
      }
    }
  }

  return (
    <div className="divider-editor">
      <div className="divider-editor-header">
        <span className="param-hint">
          Tylna ściana na płasko ({activeCount}/{slots.length} aktywnych
          {staggeredSupports.length > 0 ? ` + ${staggeredSupports.length} ze skosa` : ''}) — kliknij haczyk:
        </span>
        {effectiveDisabledCount > 0 && (
          <button type="button" className="mini-btn" onClick={onResetAll}>
            Wszystkie
          </button>
        )}
      </div>

      <div className="divider-svg-wrap">
        <svg
          width={viewW}
          height={viewH}
          viewBox={`0 0 ${viewW} ${viewH}`}
          className="divider-svg"
        >
          <rect
            x={0}
            y={0}
            width={viewW}
            height={viewH}
            fill="#0f172a"
            stroke="#475569"
            strokeWidth={2}
            rx={3}
          />

          {/* Linia dna */}
          <line
            x1={0}
            y1={viewH - effBottom * scale}
            x2={viewW}
            y2={viewH - effBottom * scale}
            stroke="#334155"
            strokeDasharray="3 3"
            strokeWidth={1}
          />

          {slots.map((slot) => {
            const cx = (slot.x + wallW / 2) * scale;
            const cy = (wallH - slot.z) * scale;
            return (
              <g
                key={slot.id}
                style={{ cursor: 'pointer' }}
                onClick={() => onToggleSlot(slot.id)}
              >
                <title>
                  {slot.enabled
                    ? `Rząd ${slot.row + 1}, kol. ${slot.col + 1} — kliknij, aby usunąć`
                    : `Rząd ${slot.row + 1}, kol. ${slot.col + 1} (usunięty) — kliknij, aby przywrócić`}
                </title>
                <rect
                  x={cx - hookDrawW / 2}
                  y={cy - 2 * scale}
                  width={hookDrawW}
                  height={hookDrawH}
                  rx={2}
                  fill={slot.enabled ? 'rgba(59, 130, 246, 0.35)' : 'transparent'}
                  stroke={slot.enabled ? '#60a5fa' : '#475569'}
                  strokeWidth={slot.enabled ? 1.8 : 1.2}
                  strokeDasharray={slot.enabled ? undefined : '3 2'}
                />
                <circle
                  cx={cx}
                  cy={cy + hookDrawH / 2 - 2 * scale}
                  r={2.5}
                  fill={slot.enabled ? '#93c5fd' : '#475569'}
                />
              </g>
            );
          })}
          {staggeredSupports.map((sup, idx) => {
            const cx = (sup.x + wallW / 2) * scale;
            const cy = (wallH - sup.z) * scale;
            const pegR = Math.max(3, 2.5 * scale);
            return (
              <g key={`staggered-${idx}`}>
                <title>
                  Wspornik ze skosa (-20 mm w dół, {sup.x >= 0 ? '+20' : '-20'} mm w bok)
                </title>
                <circle
                  cx={cx}
                  cy={cy}
                  r={pegR + 2}
                  fill="rgba(16, 185, 129, 0.28)"
                  stroke="#10b981"
                  strokeWidth={1.5}
                  strokeDasharray="2 2"
                />
                <circle cx={cx} cy={cy} r={Math.max(2, pegR * 0.6)} fill="#34d399" />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
