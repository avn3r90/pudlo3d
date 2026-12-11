import React, { useRef, useState } from 'react';

interface DividerEditor2DProps {
  innerWidth: number;
  innerDepth: number;
  dividerThickness: number;
  colSplits: number[];
  rowSplits: number[];
  onChangeSplits: (colSplits: number[], rowSplits: number[]) => void;
  onResetEven: () => void;
}

type DragTarget =
  | { axis: 'col'; index: number }
  | { axis: 'row'; index: number }
  | null;

export const DividerEditor2D: React.FC<DividerEditor2DProps> = ({
  innerWidth,
  innerDepth,
  dividerThickness,
  colSplits,
  rowSplits,
  onChangeSplits,
  onResetEven,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragTarget, setDragTarget] = useState<DragTarget>(null);

  const safeW = Math.max(10, innerWidth);
  const safeD = Math.max(10, innerDepth);
  const maxBox = 240;
  const scale = Math.min(maxBox / safeW, 160 / safeD);
  const viewW = Math.max(60, safeW * scale);
  const viewH = Math.max(40, safeD * scale);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTarget || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const minCellMm = 4 + dividerThickness;

    if (dragTarget.axis === 'col') {
      const rawFrac = (e.clientX - rect.left) / rect.width;
      const prev = dragTarget.index > 0 ? colSplits[dragTarget.index - 1] : 0;
      const next = dragTarget.index < colSplits.length - 1 ? colSplits[dragTarget.index + 1] : 1;
      const minFrac = prev + minCellMm / safeW;
      const maxFrac = next - minCellMm / safeW;

      // Przyciąganie co 1 mm
      const snappedMm = Math.round(rawFrac * safeW);
      const clamped = Math.min(maxFrac, Math.max(minFrac, snappedMm / safeW));
      const updated = [...colSplits];
      updated[dragTarget.index] = Math.round(clamped * 1000) / 1000;
      onChangeSplits(updated, rowSplits);
    } else {
      // W SVG oś Y rośnie w dół, w CAD oś Y rośnie do góry (odwracamy)
      const rawFrac = 1 - (e.clientY - rect.top) / rect.height;
      const prev = dragTarget.index > 0 ? rowSplits[dragTarget.index - 1] : 0;
      const next = dragTarget.index < rowSplits.length - 1 ? rowSplits[dragTarget.index + 1] : 1;
      const minFrac = prev + minCellMm / safeD;
      const maxFrac = next - minCellMm / safeD;

      const snappedMm = Math.round(rawFrac * safeD);
      const clamped = Math.min(maxFrac, Math.max(minFrac, snappedMm / safeD));
      const updated = [...rowSplits];
      updated[dragTarget.index] = Math.round(clamped * 1000) / 1000;
      onChangeSplits(colSplits, updated);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragTarget) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setDragTarget(null);
    }
  };

  const colEdges = [0, ...colSplits, 1];
  const rowEdges = [0, ...rowSplits, 1];

  return (
    <div className="divider-editor">
      <div className="divider-editor-header">
        <span className="param-hint">Przeciągnij linie (rzut z góry, skok 1 mm)</span>
        <button type="button" className="mini-btn" onClick={onResetEven}>
          Wyrównaj
        </button>
      </div>
      <div className="divider-svg-wrap">
        <svg
          ref={svgRef}
          width={viewW}
          height={viewH}
          viewBox={`0 0 ${viewW} ${viewH}`}
          className="divider-svg"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <rect
            x={0}
            y={0}
            width={viewW}
            height={viewH}
            fill="#0f172a"
            stroke="#475569"
            strokeWidth={2}
            rx={4}
          />

          {/* Etykiety wymiarów komór */}
          {colEdges.slice(0, -1).map((c0, ci) =>
            rowEdges.slice(0, -1).map((r0, ri) => {
              const c1 = colEdges[ci + 1];
              const r1 = rowEdges[ri + 1];
              const cellW = Math.round((c1 - c0) * safeW - dividerThickness);
              const cellD = Math.round((r1 - r0) * safeD - dividerThickness);
              const cx = ((c0 + c1) / 2) * viewW;
              const cy = (1 - (r0 + r1) / 2) * viewH;
              return (
                <text
                  key={`cell-${ci}-${ri}`}
                  x={cx}
                  y={cy}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#94a3b8"
                  fontSize={10}
                  style={{ pointerEvents: 'none', userSelect: 'none' }}
                >
                  {cellW}×{cellD}
                </text>
              );
            })
          )}

          {/* Pionowe przegrody (kolumny) */}
          {colSplits.map((frac, idx) => {
            const x = frac * viewW;
            const active = dragTarget?.axis === 'col' && dragTarget.index === idx;
            return (
              <g key={`col-${idx}`}>
                <line
                  x1={x}
                  y1={0}
                  x2={x}
                  y2={viewH}
                  stroke={active ? '#34d399' : '#10b981'}
                  strokeWidth={Math.max(2, dividerThickness * scale)}
                />
                <line
                  x1={x}
                  y1={0}
                  x2={x}
                  y2={viewH}
                  stroke="transparent"
                  strokeWidth={12}
                  style={{ cursor: 'ew-resize' }}
                  onPointerDown={(e) => {
                    e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId);
                    setDragTarget({ axis: 'col', index: idx });
                  }}
                />
              </g>
            );
          })}

          {/* Poziome przegrody (rzędy) */}
          {rowSplits.map((frac, idx) => {
            const y = (1 - frac) * viewH;
            const active = dragTarget?.axis === 'row' && dragTarget.index === idx;
            return (
              <g key={`row-${idx}`}>
                <line
                  x1={0}
                  y1={y}
                  x2={viewW}
                  y2={y}
                  stroke={active ? '#34d399' : '#10b981'}
                  strokeWidth={Math.max(2, dividerThickness * scale)}
                />
                <line
                  x1={0}
                  y1={y}
                  x2={viewW}
                  y2={y}
                  stroke="transparent"
                  strokeWidth={12}
                  style={{ cursor: 'ns-resize' }}
                  onPointerDown={(e) => {
                    e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId);
                    setDragTarget({ axis: 'row', index: idx });
                  }}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
