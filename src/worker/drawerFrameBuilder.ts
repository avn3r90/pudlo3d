import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import type { BoxParams, ComputedDimensions } from '../types/cad';

/**
 * Tworzy regał / obudowę na szufladki dla wybranego prostokątnego pudełka.
 * Szufladki wsuwają się od przodu (-Y), a regał ma pełny tył, boki, górę, dół
 * oraz poziome i pionowe przegrody między komorami.
 */
export function buildDrawerFrameManifold(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions
): Manifold | null {
  if (!params.drawerFrameEnabled || params.shape !== 'rect' || params.split5Parts) {
    return null;
  }

  const { Manifold } = api;
  const cols = Math.max(1, Math.min(4, Math.round(params.drawerCols)));
  const rows = Math.max(1, Math.min(6, Math.round(params.drawerRows)));
  const clr = Math.max(0.2, params.drawerClearance);

  const wall = 2.4;
  const backWall = 2.0;
  const shelf = 2.0;

  const slotW = dimensions.outerWidth + clr * 2;
  const slotH = dimensions.outerHeight + clr * 2;
  const slotD = dimensions.outerDepth + clr;

  const totalW = cols * slotW + (cols - 1) * shelf + wall * 2;
  const totalH = rows * slotH + (rows - 1) * shelf + wall * 2;
  const totalD = slotD + backWall;

  let frame = Manifold.cube([totalW, totalD, totalH], true).translate([
    0,
    0,
    totalH / 2,
  ]);

  const cutouts: Manifold[] = [];
  for (let c = 0; c < cols; c++) {
    const cx = -totalW / 2 + wall + c * (slotW + shelf) + slotW / 2;
    for (let r = 0; r < rows; r++) {
      const cz = wall + r * (slotH + shelf) + slotH / 2;
      const hole = Manifold.cube([slotW, slotD + 2, slotH], true).translate([
        cx,
        -backWall / 2 - 1,
        cz,
      ]);
      cutouts.push(hole);
    }
  }

  if (cutouts.length > 0) {
    const allCuts =
      cutouts.length === 1 ? cutouts[0] : Manifold.union(cutouts);
    if (cutouts.length > 1) {
      for (const h of cutouts) h.delete();
    }
    const next = frame.subtract(allCuts);
    frame.delete();
    allCuts.delete();
    frame = next;
  }

  // Ustaw regał obok pudełka po prawej stronie stołu
  const offsetX = dimensions.outerWidth / 2 + totalW / 2 + 16;
  const placed = frame.translate([offsetX, 0, 0]);
  frame.delete();
  return placed;
}
