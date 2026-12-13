import type { BoxParams, ComputedDimensions } from '../types/cad';

export interface SkadisSlot {
  id: string;
  row: number;
  col: number;
  x: number;
  z: number;
  enabled: boolean;
}

export function computeSkadisBackGrid(
  width: number,
  height: number,
  wallThickness: number,
  bottomThickness: number,
  spacingX: number,
  spacingY: number,
  slotHeight: number,
  disabledSlots: string[] = [],
  cornerRadius = 0
): SkadisSlot[] {
  const usableW = width - 2 * Math.max(wallThickness, cornerRadius) - 10;
  const colStep = Math.max(20, spacingX);
  const colCount = usableW >= colStep ? Math.floor(usableW / colStep) + 1 : 1;

  const xs: number[] = [];
  if (colCount === 1) {
    xs.push(0);
  } else {
    const totalSpan = (colCount - 1) * colStep;
    for (let i = 0; i < colCount; i++) {
      xs.push(-totalSpan / 2 + i * colStep);
    }
  }

  const topMargin = 10;
  const zTop = height - topMargin;
  const minZ = bottomThickness + slotHeight + 4;
  const rowStep = Math.max(20, spacingY);
  const rowCount =
    zTop >= minZ ? Math.min(4, Math.floor((zTop - minZ) / rowStep) + 1) : 1;

  const disabledSet = new Set(disabledSlots);
  const slots: SkadisSlot[] = [];

  for (let r = 0; r < rowCount; r++) {
    const z = zTop - r * rowStep;
    if (z < minZ && r > 0) break;
    for (let c = 0; c < xs.length; c++) {
      const id = `r${r}-c${c}`;
      slots.push({
        id,
        row: r,
        col: c,
        x: xs[c],
        z,
        enabled: !disabledSet.has(id),
      });
    }
  }

  return slots;
}

/**
 * Automatycznie wylicza centralnie wyśrodkowaną siatkę możliwych zaczepów Skadis
 * na tylnej ściance na podstawie szerokości i wysokości pudełka.
 */
export function computeSkadisGridSlots(
  params: BoxParams,
  dimensions: ComputedDimensions
): SkadisSlot[] {
  const { skadis, wallThickness, cornerRadius } = params;
  if (!skadis.enabled || params.shape !== 'rect') return [];

  return computeSkadisBackGrid(
    dimensions.outerWidth,
    dimensions.outerHeight,
    wallThickness,
    params.bottomThickness,
    skadis.spacingX,
    skadis.spacingY,
    skadis.slotHeight,
    skadis.disabledSlots ?? [],
    cornerRadius
  );
}
