import type { CrossSection, Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { BoxParams, ComputedDimensions, ViewMode } from '../types/cad';
import { buildSingleHookLShape, buildSkadisAntiLiftPin } from './skadisBuilder';
import { computeSkadisBackGrid } from '../utils/skadisLayout';

export interface SkadisTowerParts {
  tower: Manifold | null;
  boxes: Manifold | null;
  pivot: Manifold | null;
}

/**
 * Tworzy zaokrąglony na jednym przednim narożniku prostokąt 2D (CCW).
 * Zaokrąglony jest przedni narożnik po stronie otwierania (przeciwnej do osi Pivot).
 */
function buildTowerPlateCS(
  api: ManifoldToplevel,
  w: number,
  d: number,
  roundFrontLeft: boolean,
  roundFrontRight: boolean,
  radius: number
): CrossSection {
  const { CrossSection } = api;
  const hw = w / 2;
  const hd = d / 2;
  const r = Math.max(1, Math.min(radius, hw - 2, hd - 2));
  const pts: Vec2[] = [];
  const segs = 10;

  // Kolejność CCW: (+hw, +hd) -> (-hw, +hd) -> (-hw, -hd) -> (+hw, -hd)
  pts.push([hw, hd]);
  pts.push([-hw, hd]);

  if (roundFrontLeft) {
    const cx = -hw + r;
    const cy = -hd + r;
    for (let i = 0; i <= segs; i++) {
      const a = Math.PI + (i / segs) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  } else {
    pts.push([-hw, -hd]);
  }

  if (roundFrontRight) {
    const cx = hw - r;
    const cy = -hd + r;
    for (let i = 0; i <= segs; i++) {
      const a = (3 * Math.PI) / 2 + (i / segs) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  } else {
    pts.push([hw, -hd]);
  }

  return new CrossSection([pts]);
}

/**
 * Buduje parametryczną Wieżę obrotową SKÅDIS (1:1 wg projektu Matthew Ghost):
 * - Szersza strona (92 mm) przylega do tablicy SKÅDIS (+Y), głębokość 58 mm,
 * - Pionowa oś obrotu (Pivot) w PRZEDNIM narożniku (po stronie przeciwnej do otwierania),
 * - Zaokrąglony przedni narożnik po stronie otwierania, brak zbędnych półek między piętrami,
 * - Okrągłe pokrętło osi Pivot na górze daszka oraz ramka etykiety na froncie każdego pojemnika.
 */
export function buildSkadisTowerParts(
  api: ManifoldToplevel,
  params: BoxParams,
  _dimensions: ComputedDimensions,
  viewMode: ViewMode
): SkadisTowerParts {
  const { Manifold } = api;
  const cfg = params.skadisReady?.storageTower ?? {
    side: 'left',
    levels: 4,
    width: 92,
    depth: 58,
    levelHeight: 20,
    wallThickness: 2.0,
    clearance: 0.3,
    includeDivider: false,
    includeLabel: true,
  };

  const W = Math.max(55, cfg.width);
  const D = Math.max(40, cfg.depth);
  const levels = Math.max(1, Math.min(6, Math.round(cfg.levels)));
  const lvlH = Math.max(14, cfg.levelHeight);
  const wall = Math.max(1.0, Math.min(3.5, cfg.wallThickness));
  const clr = Math.max(0.15, Math.min(0.8, cfg.clearance));

  const boxGap = clr;
  const totalH = wall * 2 + levels * lvlH + (levels + 1) * boxGap;
  const backY = D / 2;
  const frontY = -D / 2;
  const openLeft = cfg.side === 'left';

  // Oś Pivot w PRZEDNIM narożniku:
  // - otwieranie w LEWO => Pivot po PRAWEJ z przodu (+X, -Y)
  // - otwieranie w PRAWO => Pivot po LEWEJ z przodu (-X, -Y)
  const pinR = 4.2;
  const sleeveR = pinR + wall + clr;
  const pivotX = openLeft ? W / 2 - sleeveR - 1 : -W / 2 + sleeveR + 1;
  const pivotY = frontY + sleeveR + 1;
  const outerCornerR = 12;

  // === 1. WIEŻA (PODSTAWA, PLECY Z HACZYKAMI, TYLNA ŚCIANKA BOCZNA, DASZEK) ===
  const towerParts: Manifold[] = [];

  const plateCS = buildTowerPlateCS(api, W, D, openLeft, !openLeft, outerCornerR);
  const bottomPlate = plateCS.extrude(wall);
  const topRoof = plateCS.extrude(wall).translate([0, 0, totalH - wall]);
  plateCS.delete();
  towerParts.push(bottomPlate, topRoof);

  // Tylna ścianka przylegająca do tablicy SKÅDIS
  towerParts.push(
    Manifold.cube([W, wall, totalH], true).translate([0, backY - wall / 2, totalH / 2])
  );

  // Boczna ścianka oporowa z tyłu po stronie osi Pivot
  const sideBarX = openLeft ? W / 2 - wall / 2 : -W / 2 + wall / 2;
  towerParts.push(
    Manifold.cube([wall, D * 0.45, totalH], true).translate([
      sideBarX,
      backY - (D * 0.45) / 2,
      totalH / 2,
    ])
  );

  // Dynamiczne haczyki SKÅDIS na plecach
  const disabledHooks = params.skadisReady?.disabledHooks ?? [];
  const hookSlots = computeSkadisBackGrid(
    W,
    totalH,
    wall,
    wall,
    params.skadis.spacingX,
    params.skadis.spacingY,
    params.skadis.slotHeight,
    disabledHooks
  ).filter((s) => s.enabled);

  for (const s of hookSlots) {
    towerParts.push(buildSingleHookLShape(api, params).translate([s.x, backY, s.z]));
  }

  // Opcjonalne dolne kołki zatrzaskowe anti-lift (Wariant A) 40 mm poniżej górnych haczyków
  if (cfg.antiLiftLock) {
    const topHooks = hookSlots.filter((s) => s.row === 0);
    const lockZ = (topHooks[0]?.z ?? totalH - 10) - params.skadis.spacingY;
    if (lockZ >= 6) {
      for (const s of topHooks) {
        towerParts.push(buildSkadisAntiLiftPin(api, params).translate([s.x, backY, lockZ]));
      }
    }
  }

  const towerRaw = Manifold.union(towerParts);
  for (const p of towerParts) p.delete();

  // Otwór przelotowy na pionowy trzpień Pivot w podstawie i daszku
  const towerHole = Manifold.cylinder(totalH + 4, pinR + clr, pinR + clr, 24, true).translate([
    pivotX,
    pivotY,
    totalH / 2,
  ]);
  const tower = towerRaw.subtract(towerHole);
  towerRaw.delete();
  towerHole.delete();

  // === 2. POJEMNIKI OBROTOWE ===
  const boxH = Math.max(12, lvlH);
  const boxW = Math.max(30, W - wall - 2 * clr);
  const boxD = Math.max(28, D - wall - 2 * clr);
  const boxShiftX = openLeft ? -wall / 2 : wall / 2;
  const boxShiftY = -wall / 2;

  const buildSingleBox = (): Manifold => {
    const outerCS = buildTowerPlateCS(
      api,
      boxW,
      boxD,
      openLeft,
      !openLeft,
      outerCornerR - wall * 0.5
    );
    const outer = outerCS.extrude(boxH).translate([boxShiftX, boxShiftY, 0]);
    outerCS.delete();

    const innerCS = buildTowerPlateCS(
      api,
      boxW - 2 * wall,
      boxD - 2 * wall,
      openLeft,
      !openLeft,
      Math.max(2, outerCornerR - wall * 1.5)
    );
    const inner = innerCS
      .extrude(boxH - wall + 2)
      .translate([boxShiftX, boxShiftY, wall]);
    innerCS.delete();

    const box = outer.subtract(inner);
    outer.delete();
    inner.delete();

    // Tulejka zawiasu wokół przedniej osi (pivotX, pivotY)
    const sleeve = Manifold.cylinder(boxH, sleeveR, sleeveR, 24, true).translate([
      pivotX,
      pivotY,
      boxH / 2,
    ]);
    const parts: Manifold[] = [box, sleeve];

    const compCount = Math.max(
      1,
      Math.min(6, Math.round(cfg.compartments ?? (cfg.includeDivider ? 2 : 1)))
    );
    if (compCount > 1) {
      const innerSpanW = boxW - 2 * wall;
      const divPct = Math.max(40, Math.min(100, cfg.dividerHeightPercent ?? 100)) / 100;
      const divH = Math.max(6, (boxH - wall) * divPct);
      const divW = Math.max(1.0, wall * 0.85);
      for (let c = 1; c < compCount; c++) {
        const dx = -innerSpanW / 2 + (innerSpanW * c) / compCount;
        parts.push(
          Manifold.cube([divW, boxD - 2 * wall, divH], true).translate([
            boxShiftX + dx,
            boxShiftY,
            wall + divH / 2,
          ])
        );
      }
    }

    if (cfg.includeLabel) {
      const lblW = Math.min(36, boxW * 0.45);
      const lblH = Math.min(12, boxH * 0.62);
      parts.push(
        Manifold.cube([lblW, 1.4, lblH], true).translate([
          boxShiftX + (openLeft ? -6 : 6),
          boxShiftY - boxD / 2 - 0.7,
          boxH / 2,
        ])
      );
    }

    const combined = Manifold.union(parts);
    for (const p of parts) p.delete();

    const pinHole = Manifold.cylinder(boxH + 4, pinR + clr, pinR + clr, 24, true).translate([
      pivotX,
      pivotY,
      boxH / 2,
    ]);
    const finalBox = combined.subtract(pinHole);
    combined.delete();
    pinHole.delete();
    return finalBox;
  };

  const boxMeshes: Manifold[] = [];
  for (let i = 0; i < levels; i++) {
    const b = buildSingleBox();
    const baseZ = wall + boxGap + i * (lvlH + boxGap);

    if (viewMode === 'assembled') {
      boxMeshes.push(b.translate([0, 0, baseZ]));
      b.delete();
    } else if (viewMode === 'exploded') {
      // Wachlarzowe otwieranie na zewnątrz wokół przedniego narożnika Pivot
      // (openLeft: środek obrotu po +X, obrót w kierunku -X = kąt dodatni wokół +Z!)
      const swingDeg = i === Math.floor(levels / 2) ? 48 : i === levels - 1 ? 0 : 18 * (i + 1);
      const angle = openLeft ? swingDeg : -swingDeg;
      const swung = b
        .translate([-pivotX, -pivotY, 0])
        .rotate([0, 0, angle])
        .translate([pivotX, pivotY, baseZ]);
      b.delete();
      boxMeshes.push(swung);
    } else {
      const printX = W / 2 + 12 + (i % 2) * (boxW + 10) + boxW / 2;
      const printY = Math.floor(i / 2) * (boxD + 12);
      boxMeshes.push(b.translate([printX, printY, 0]));
      b.delete();
    }
  }

  const boxes = boxMeshes.length === 1 ? boxMeshes[0] : Manifold.union(boxMeshes);
  if (boxMeshes.length > 1) {
    for (const m of boxMeshes) m.delete();
  }

  // === 3. PIONOWA OŚ OBROTU (PIVOT Z POKRĘTŁEM NA GÓRZE) ===
  const shaft = Manifold.cylinder(totalH, pinR, pinR, 24, true).translate([0, 0, totalH / 2]);
  const knob = Manifold.cylinder(6.0, sleeveR + 1.5, sleeveR + 1.5, 24, true).translate([
    0,
    0,
    totalH + 3.0,
  ]);
  let pivot = Manifold.union([shaft, knob]);
  shaft.delete();
  knob.delete();

  if (viewMode === 'assembled') {
    const p = pivot.translate([pivotX, pivotY, 0]);
    pivot.delete();
    pivot = p;
  } else if (viewMode === 'exploded') {
    const p = pivot.translate([pivotX, pivotY, 10]);
    pivot.delete();
    pivot = p;
  } else {
    const p = pivot
      .rotate([90, 0, 0])
      .translate([-(W / 2 + 16), totalH / 2, sleeveR + 1.5]);
    pivot.delete();
    pivot = p;
  }

  return { tower, boxes, pivot };
}
