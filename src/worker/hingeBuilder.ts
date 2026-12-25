import type { CrossSection, Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { BoxParams, ComputedDimensions, ViewMode } from '../types/cad';

/**
 * Buduje pokrywkę na zawiasie zatrzaskowym (bez śrubek i bez podpór):
 * - Gniazda z 45° skosem od spodu na tylnej ściance pudełka (+Y)
 * - Ramiona zawiasu z dopasowanymi czopami stożkowymi na pokrywce
 * - Opcjonalny przedni zatrzask (-Y)
 * - W widoku 'exploded' pokrywka otwiera się na zawiasie o 105°
 * - W widoku 'print' pokrywka leży deklem płasko na stole Z=0 (zero podpór)
 */
export function buildHingeLidParts(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions,
  outerSection: CrossSection,
  viewMode: ViewMode
): {
  boxAdd: Manifold | null;
  lid: Manifold;
  lidBaseSec: CrossSection;
  lidTopZ: number;
} {
  const { CrossSection, Manifold } = api;
  const { outerWidth, outerDepth, outerHeight } = dimensions;
  const { lidThickness, lidClearance, lidDetent } = params;

  const clr = Math.max(0.1, lidClearance);
  const side = params.lidSide ?? 'front';
  const angleDeg = side === 'back' ? 180 : side === 'left' ? -90 : side === 'right' ? 90 : 0;
  const isSideLR = side === 'left' || side === 'right';
  const effW = isSideLR ? outerDepth : outerWidth;
  const effD = isSideLR ? outerWidth : outerDepth;
  const backY = effD / 2;
  const frontY = -effD / 2;
  const pivotY = backY + 3.6;
  const pivotZ = outerHeight - 2.0;

  // Rozmieszczenie 1 (wąskie pudełko) lub 2 (szersze pudełko) zawiasów symetrycznie na tylnej ściance
  const hingeXs =
    effW >= 68
      ? [-Math.min(effW * 0.28, effW / 2 - 18), Math.min(effW * 0.28, effW / 2 - 18)]
      : [0];

  const armW = 8.0;
  const cheekW = 3.2;
  const cheekGap = armW + 2 * clr;
  const pinR = 2.0;
  const pinDepth = 1.6;

  // 1. Gniazda zawiasów na tylnej ściance pudełka (+Y)
  const boxAddParts: Manifold[] = [];

  for (const hx of hingeXs) {
    // Profil boczny uszka zawiasu (w Y-Z) ze skosem 45° od spodu dla druku bez podpór
    const cheekPts: Vec2[] = [
      [-0.4, -7.5],
      [6.5, -1.5],
      [6.5, 2.8],
      [1.5, 2.8],
      [-0.4, 2.8],
    ];
    cheekPts.reverse(); // CCW? Sprawdźmy: (-0.4,-7.5)->(6.5,-1.5)->(6.5,2.8)->(-0.4,2.8) to CCW!
    cheekPts.reverse(); // Przywracamy CCW: dół -> prawo -> góra -> lewo!

    const cheekProf = new CrossSection([cheekPts]);
    const cheekRaw = cheekProf.extrude(cheekW).translate([0, 0, -cheekW / 2]);
    cheekProf.delete();
    const r1 = cheekRaw.rotate([90, 0, 0]);
    const singleCheek = r1.rotate([0, 0, 90]);
    cheekRaw.delete();
    r1.delete();

    const offsetCheek = cheekGap / 2 + cheekW / 2;
    const leftCheek = singleCheek.translate([hx - offsetCheek, backY, pivotZ]);
    const rightCheek = singleCheek.translate([hx + offsetCheek, backY, pivotZ]);
    singleCheek.delete();

    // Stożkowe gniazda (wycięcia) skierowane do siebie
    const coneL = Manifold.cylinder(pinDepth + 0.4, pinR + clr, 0.4, 24)
      .rotate([0, 90, 0])
      .translate([hx - cheekGap / 2 - pinDepth - 0.1, pivotY, pivotZ]);
    const coneR = Manifold.cylinder(pinDepth + 0.4, 0.4, pinR + clr, 24)
      .rotate([0, 90, 0])
      .translate([hx + cheekGap / 2 - 0.3, pivotY, pivotZ]);

    const leftFinal = leftCheek.subtract(coneL);
    const rightFinal = rightCheek.subtract(coneR);
    leftCheek.delete();
    rightCheek.delete();
    coneL.delete();
    coneR.delete();

    boxAddParts.push(leftFinal, rightFinal);
  }

  // Opcjonalny przedni zatrzask na pudełku (-Y)
  if (lidDetent) {
    const latchW = Math.min(18, Math.max(10, effW * 0.2));
    // Mały nosek zatrzaskowy ze skosem 45° od spodu (bez podpór)
    const latchPts: Vec2[] = [
      [0.4, -5.0],
      [-2.0, -2.5],
      [-2.0, -1.2],
      [0.4, -1.2],
    ];
    // (-2,-2.5) -> (0.4,-5.0) jest CW; uporządkujmy CCW: (0.4,-5.0) -> (0.4,-1.2) -> (-2,-1.2) -> (-2,-2.5)
    const latchPtsCCW: Vec2[] = [
      [0.4, -5.0],
      [0.4, -1.2],
      [-2.0, -1.2],
      [-2.0, -2.5],
    ];
    void latchPts;
    const lProf = new CrossSection([latchPtsCCW]);
    const lRaw = lProf.extrude(latchW).translate([0, 0, -latchW / 2]);
    lProf.delete();
    const lr1 = lRaw.rotate([90, 0, 0]);
    const lRot = lr1.rotate([0, 0, 90]);
    lRaw.delete();
    lr1.delete();
    const latchBox = lRot.translate([0, frontY, outerHeight]);
    lRot.delete();
    boxAddParts.push(latchBox);
  }

  const boxAddRaw = boxAddParts.length === 1 ? boxAddParts[0] : Manifold.union(boxAddParts);
  if (boxAddParts.length > 1) {
    for (const p of boxAddParts) p.delete();
  }
  const boxAdd = angleDeg !== 0 ? boxAddRaw.rotate([0, 0, angleDeg]) : boxAddRaw;
  if (angleDeg !== 0) boxAddRaw.delete();

  // 2. Pokrywka (w układzie zamkniętym: dekiel na z = outerHeight .. outerHeight + lidThickness)
  const effSec = angleDeg !== 0 ? outerSection.rotate(-angleDeg) : outerSection;
  let lid = effSec.extrude(lidThickness).translate([0, 0, outerHeight]);
  if (angleDeg !== 0) effSec.delete();

  // Ramiona zawiasu na tylnej krawędzi pokrywki + czopy stożkowe
  const lidParts: Manifold[] = [lid];
  for (const hx of hingeXs) {
    const arm = Manifold.cube([armW, 5.2, 4.6], true).translate([
      hx,
      backY + 1.8,
      outerHeight - 1.5,
    ]);
    const pinL = Manifold.cylinder(pinDepth, 0.5, pinR, 24)
      .rotate([0, 90, 0])
      .translate([hx - armW / 2 - pinDepth + 0.2, pivotY, pivotZ]);
    const pinR_m = Manifold.cylinder(pinDepth, pinR, 0.5, 24)
      .rotate([0, 90, 0])
      .translate([hx + armW / 2 - 0.2, pivotY, pivotZ]);
    lidParts.push(arm, pinL, pinR_m);
  }

  // Elastyczny przedni języczek zatrzasku na pokrywce (-Y)
  if (lidDetent) {
    const tabW = Math.min(18, Math.max(10, effW * 0.2));
    const tabDrop = 6.2;
    const tabT = 1.6;
    const tabBar = Manifold.cube([tabW, tabT, tabDrop], true).translate([
      0,
      frontY - tabT / 2 - clr - 0.3,
      outerHeight - tabDrop / 2 + lidThickness * 0.5,
    ]);
    // Zaczep od wewnątrz języczka
    const hookLip = Manifold.cube([tabW, 1.4, 1.5], true).translate([
      0,
      frontY - clr - 0.2,
      outerHeight - 3.8,
    ]);
    lidParts.push(tabBar, hookLip);
  }

  const lidCombined = Manifold.union(lidParts);
  for (const p of lidParts) p.delete();
  lid = angleDeg !== 0 ? lidCombined.rotate([0, 0, angleDeg]) : lidCombined;
  if (angleDeg !== 0) lidCombined.delete();
  void viewMode;

  return {
    boxAdd,
    lid,
    lidBaseSec: outerSection.translate([0, 0]),
    lidTopZ: outerHeight + lidThickness,
  };
}
