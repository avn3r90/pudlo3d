import type { BoxParams, ComputedDimensions } from '../types/cad';

export interface SkadisSlot {
  id: string;
  row: number;
  col: number;
  x: number;
  z: number;
  enabled: boolean;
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

  const usableW = dimensions.outerWidth - 2 * Math.max(wallThickness, cornerRadius) - 12;
  const colStep = skadis.spacingX;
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

  const topMargin = 8;
  const zTop = dimensions.outerHeight - topMargin;
  const minZ = params.bottomThickness + skadis.slotHeight + 4;
  const rowCount =
    zTop >= minZ ? Math.min(4, Math.floor((zTop - minZ) / skadis.spacingY) + 1) : 1;

  const disabledSet = new Set(skadis.disabledSlots ?? []);
  const slots: SkadisSlot[] = [];

  for (let r = 0; r < rowCount; r++) {
    const z = zTop - r * skadis.spacingY;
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
