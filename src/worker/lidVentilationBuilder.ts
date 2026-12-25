import type { CrossSection, Manifold, ManifoldToplevel } from 'manifold-3d';
import type { BoxParams, ComputedDimensions } from '../types/cad';

function makeRoundedSlot2D(
  api: ManifoldToplevel,
  length: number,
  width: number
): CrossSection {
  const { CrossSection } = api;
  const r = Math.max(0.25, width / 2);
  if (length <= width + 0.15) {
    return CrossSection.circle(r, 16);
  }
  const halfSpan = (length - width) / 2;
  const left = CrossSection.circle(r, 14).translate([-halfSpan, 0]);
  const right = CrossSection.circle(r, 14).translate([halfSpan, 0]);
  const slot = CrossSection.hull([left, right]);
  left.delete();
  right.delete();
  return slot;
}

/**
 * Buduje bryłę wycinającą otwory wentylacyjne (paski lub drobne dziurki) w pokrywce,
 * automatycznie omijając strefę uchwytu pokrywki, kodu QR oraz krawędzie/prowadnice.
 */
export function buildLidVentilationManifold(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions,
  lidTopZ: number
): Manifold | null {
  const vent = params.lidVentilation;
  if (!vent?.enabled || params.lidType === 'none') return null;

  const { CrossSection } = api;
  const edgePad = Math.max(4, params.wallThickness + 2.5) + Math.max(2, vent.margin);
  const areaW = dimensions.lidOuterWidth - 2 * edgePad;
  const areaD = dimensions.lidOuterDepth - 2 * edgePad;
  if (areaW < 4 || areaD < 4) return null;

  let safeZone: CrossSection =
    params.shape === 'round'
      ? CrossSection.circle(Math.max(2, Math.min(areaW, areaD) / 2), 48)
      : CrossSection.square([areaW, areaD], true);

  // Strefa ochronna wokół uchwytu pokrywki (żaden otwór nie koliduje z uchwytem)
  const handleExcl =
    params.lidHandle.enabled
      ? {
          x: params.lidHandle.offsetX,
          y: params.lidHandle.offsetY,
          hw: params.lidHandle.width / 2 + 4,
          hd: params.lidHandle.depth / 2 + 4,
        }
      : null;

  if (handleExcl) {
    const hBox = CrossSection.square([handleExcl.hw * 2, handleExcl.hd * 2], true).translate([
      handleExcl.x,
      handleExcl.y,
    ]);
    const next = safeZone.subtract(hBox);
    safeZone.delete();
    hBox.delete();
    safeZone = next;
  }

  if (params.qrCode?.enabled && params.qrCode.text.trim().length > 0) {
    const qrHalf = params.qrCode.sizeMm / 2 + 3;
    const qrBox = CrossSection.square([qrHalf * 2, qrHalf * 2], true);
    const next = safeZone.subtract(qrBox);
    safeZone.delete();
    qrBox.delete();
    safeZone = next;
  }

  const w = Math.max(0.5, Math.min(8, vent.width));
  const gap = Math.max(1.0, Math.min(15, vent.gap));
  const cols = Math.max(1, Math.min(20, Math.round(vent.countPerRow)));
  const rows = Math.max(1, Math.min(20, Math.round(vent.rows)));

  const overlapsHandle = (cx: number, cy: number, halfX: number, halfY: number): boolean => {
    if (!handleExcl) return false;
    return (
      Math.abs(cx - handleExcl.x) < halfX + handleExcl.hw &&
      Math.abs(cy - handleExcl.y) < halfY + handleExcl.hd
    );
  };

  const shapes: CrossSection[] = [];

  const addItem = (cx: number, cy: number, itemW: number, itemH: number, rotDeg = 0) => {
    if (vent.direction !== 'diag45' && overlapsHandle(cx, cy, itemW / 2, itemH / 2)) {
      return;
    }
    if (vent.shape === 'holes') {
      shapes.push(CrossSection.circle(w / 2, 16).translate([cx, cy]));
      return;
    }
    const baseLen = rotDeg === 90 ? itemH : itemW;
    const slot = makeRoundedSlot2D(api, baseLen, w);
    const oriented = rotDeg !== 0 ? slot.rotate(rotDeg) : slot;
    if (rotDeg !== 0) slot.delete();
    shapes.push(oriented.translate([cx, cy]));
    oriented.delete();
  };

  const isDiag = vent.shape === 'slots' && vent.direction === 'diag45';
  const isVert = vent.shape === 'slots' && vent.direction === 'y';
  const spanW = isDiag ? Math.hypot(areaW, areaD) : areaW;
  const spanD = isDiag ? Math.hypot(areaW, areaD) : areaD;

  if (vent.layout === 'sides') {
    const centerGap = Math.max(16, areaW * 0.28);
    const bandW = (areaW - centerGap) / 2;
    if (bandW >= w + 1) {
      const sideCols = Math.max(1, Math.floor(cols / 2));
      const cellW = bandW / sideCols;
      const cellH = areaD / rows;
      const slotLen =
        vent.shape === 'holes'
          ? w
          : isVert
            ? vent.slotLength > 0
              ? Math.min(vent.slotLength, Math.max(w, cellH - gap))
              : Math.max(w * 2, cellH - gap)
            : vent.slotLength > 0
              ? Math.min(vent.slotLength, Math.max(w, cellW - gap))
              : Math.max(w * 2, cellW - gap);

      const leftStart = -areaW / 2;
      const rightStart = centerGap / 2;

      for (const bandStart of [leftStart, rightStart]) {
        for (let r = 0; r < rows; r++) {
          const cy = -areaD / 2 + cellH * (r + 0.5);
          for (let c = 0; c < sideCols; c++) {
            const cx = bandStart + cellW * (c + 0.5);
            addItem(cx, cy, isVert ? w : slotLen, isVert ? slotLen : w, isVert ? 90 : 0);
          }
        }
      }
    }
  } else if (vent.layout === 'center') {
    const defaultLen = isVert
      ? Math.max(8, Math.min(areaD / rows - gap, 22))
      : Math.max(8, Math.min(areaW / cols - gap, 22));
    const slotLen =
      vent.shape === 'holes'
        ? w
        : vent.slotLength > 0
          ? vent.slotLength
          : defaultLen;
    const itemW = isVert ? w : slotLen;
    const itemH = isVert ? slotLen : w;
    const pitchX = itemW + gap;
    const pitchY = itemH + gap;
    const totalW = (cols - 1) * pitchX;
    const totalH = (rows - 1) * pitchY;

    for (let r = 0; r < rows; r++) {
      const cy = -totalH / 2 + r * pitchY;
      for (let c = 0; c < cols; c++) {
        const cx = -totalW / 2 + c * pitchX;
        addItem(cx, cy, itemW, itemH, isVert ? 90 : 0);
      }
    }
  } else {
    // 'full' — równomierna siatka na całej pokrywce
    const cellW = spanW / cols;
    const cellH = spanD / rows;
    const slotLen =
      vent.shape === 'holes'
        ? w
        : isVert
          ? vent.slotLength > 0
            ? Math.min(vent.slotLength, Math.max(w, cellH - gap))
            : Math.max(w * 2, cellH - gap)
          : vent.slotLength > 0
            ? Math.min(vent.slotLength, Math.max(w, cellW - gap))
            : Math.max(w * 2, cellW - gap);
    const itemW = isVert ? w : slotLen;
    const itemH = isVert ? slotLen : w;

    for (let r = 0; r < rows; r++) {
      const cy = -spanD / 2 + cellH * (r + 0.5);
      for (let c = 0; c < cols; c++) {
        const cx = -spanW / 2 + cellW * (c + 0.5);
        addItem(cx, cy, itemW, itemH, isVert ? 90 : 0);
      }
    }
  }

  if (shapes.length === 0) {
    safeZone.delete();
    return null;
  }

  let combined = CrossSection.union(shapes);
  for (const s of shapes) s.delete();

  if (isDiag) {
    const rotated = combined.rotate(45);
    combined.delete();
    combined = rotated;
  }

  const clipped = combined.intersect(safeZone);
  combined.delete();
  safeZone.delete();

  if (clipped.isEmpty()) {
    clipped.delete();
    return null;
  }

  const cutH = params.lidThickness + 6;
  const extruded = clipped.extrude(cutH);
  clipped.delete();

  const positioned = extruded.translate([0, 0, lidTopZ - params.lidThickness - 3]);
  extruded.delete();
  return positioned;
}
