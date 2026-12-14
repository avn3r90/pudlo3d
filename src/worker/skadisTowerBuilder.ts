import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import type { BoxParams, ComputedDimensions, ViewMode } from '../types/cad';
import { buildSingleHookLShape } from './skadisBuilder';
import { computeSkadisBackGrid } from '../utils/skadisLayout';

export interface SkadisTowerParts {
  tower: Manifold | null;
  boxes: Manifold | null;
  pivot: Manifold | null;
}

/**
 * Buduje parametryczną Wieżę obrotową SKÅDIS (na wzór Skadis Modular Storage Organizer):
 * - Wieża z haczykami SKÅDIS, dolną półką, górnym daszkiem i przegrodami pięter,
 * - Pojemniki obracające się na zewnątrz (Lewo / Prawo) wokół pionowej osi Pivot,
 * - Pionowy trzpień osi obrotu z kołnierzem.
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
    levels: 2,
    width: 58,
    depth: 92,
    levelHeight: 24,
    wallThickness: 2.0,
    clearance: 0.3,
    includeDivider: true,
    includeLabel: true,
  };

  const W = Math.max(40, cfg.width);
  const D = Math.max(50, cfg.depth);
  const levels = Math.max(1, Math.min(4, Math.round(cfg.levels)));
  const lvlH = Math.max(16, cfg.levelHeight);
  const wall = Math.max(1.4, Math.min(3.5, cfg.wallThickness));
  const clr = Math.max(0.15, Math.min(0.8, cfg.clearance));

  const totalH = wall + levels * (lvlH + wall);
  const backY = D / 2;
  const isLeft = cfg.side === 'left';

  // Oś obrotu (Pivot) w tylnym narożniku po wybranej stronie
  const pinR = 4.0;
  const sleeveR = pinR + wall + clr;
  const pivotX = isLeft ? -W / 2 + sleeveR : W / 2 - sleeveR;
  const pivotY = backY - wall - sleeveR - 1;

  // === 1. WIEŻA (PLECY + PÓŁKI + TULEJKI ZAWIASU + HACZYKI SKÅDIS) ===
  const towerParts: Manifold[] = [];
  // Plecy
  towerParts.push(
    Manifold.cube([W, wall, totalH], true).translate([0, backY - wall / 2, totalH / 2])
  );
  // Półki: dno (i=0), przegrody pięter, daszek (i=levels)
  for (let i = 0; i <= levels; i++) {
    const shelfZ = i * (lvlH + wall) + wall / 2;
    towerParts.push(Manifold.cube([W, D, wall], true).translate([0, 0, shelfZ]));
  }
  // Boczna ścianka zamykająca po stronie przeciwnej do osi obrotu (opcjonalna listwa oporowa)
  const stopX = isLeft ? W / 2 - wall / 2 : -W / 2 + wall / 2;
  towerParts.push(
    Manifold.cube([wall, 14, totalH], true).translate([stopX, backY - 7, totalH / 2])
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

  let towerRaw = Manifold.union(towerParts);
  for (const p of towerParts) p.delete();

  // Otwór przelotowy na pionowy trzpień Pivot w podstawie, półkach i daszku
  const towerHole = Manifold.cylinder(totalH + 4, pinR + clr, pinR + clr, 24, true).translate([
    pivotX,
    pivotY,
    totalH / 2,
  ]);
  let tower = towerRaw.subtract(towerHole);
  towerRaw.delete();
  towerHole.delete();

  // === 2. POJEMNIKI OBROTOWE ===
  const boxH = Math.max(12, lvlH - 2 * clr);
  const boxW = Math.max(24, W - wall - 2 * clr);
  const boxD = Math.max(30, D - wall - 2 * clr);
  const boxCenterX = isLeft ? clr / 2 : -clr / 2;
  const boxCenterY = -wall / 2;

  const buildSingleBox = (): Manifold => {
    const outer = Manifold.cube([boxW, boxD, boxH], true).translate([
      boxCenterX,
      boxCenterY,
      boxH / 2,
    ]);
    const inner = Manifold.cube([boxW - 2 * wall, boxD - 2 * wall, boxH - wall + 2], true).translate([
      boxCenterX,
      boxCenterY,
      wall + (boxH - wall + 2) / 2,
    ]);
    let box = outer.subtract(inner);
    outer.delete();
    inner.delete();

    // Tuleja zawiasu wokół (pivotX, pivotY)
    const sleeve = Manifold.cylinder(boxH, sleeveR, sleeveR, 24, true).translate([
      pivotX,
      pivotY,
      boxH / 2,
    ]);
    const parts: Manifold[] = [box, sleeve];

    if (cfg.includeDivider) {
      parts.push(
        Manifold.cube([boxW - 2 * wall, wall * 0.8, boxH - wall], true).translate([
          boxCenterX,
          boxCenterY,
          wall + (boxH - wall) / 2,
        ])
      );
    }
    if (cfg.includeLabel) {
      parts.push(
        Manifold.cube([Math.min(28, boxW * 0.55), 1.4, Math.min(12, boxH * 0.6)], true).translate([
          boxCenterX,
          boxCenterY - boxD / 2 - 0.7,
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
    const baseZ = wall + i * (lvlH + wall) + clr;

    if (viewMode === 'assembled') {
      boxMeshes.push(b.translate([0, 0, baseZ]));
      b.delete();
    } else if (viewMode === 'exploded') {
      // Wachlarzowe odchylenie pojemników na zewnątrz wokół osi (pivotX, pivotY)
      const swingDeg = (i + 1) * 22;
      const angle = isLeft ? -swingDeg : swingDeg;
      const swung = b
        .translate([-pivotX, -pivotY, 0])
        .rotate([0, 0, angle])
        .translate([pivotX, pivotY, baseZ]);
      b.delete();
      boxMeshes.push(swung);
    } else {
      // Do druku: każdy pojemnik leży obok wieży na Z = 0
      const printX = W + 12 + (i % 2) * (boxW + 10);
      const printY = Math.floor(i / 2) * (boxD + 12);
      boxMeshes.push(b.translate([printX, printY, 0]));
      b.delete();
    }
  }

  const boxes = boxMeshes.length === 1 ? boxMeshes[0] : Manifold.union(boxMeshes);
  if (boxMeshes.length > 1) {
    for (const m of boxMeshes) m.delete();
  }

  // === 3. PIONOWA OŚ OBROTU (PIVOT + KOŁNIERZ) ===
  const shaft = Manifold.cylinder(totalH, pinR, pinR, 24, true).translate([0, 0, totalH / 2]);
  const cap = Manifold.cylinder(3.0, sleeveR, sleeveR, 24, true).translate([0, 0, totalH + 1.5]);
  let pivot = Manifold.union([shaft, cap]);
  shaft.delete();
  cap.delete();

  if (viewMode === 'assembled') {
    const p = pivot.translate([pivotX, pivotY, 0]);
    pivot.delete();
    pivot = p;
  } else if (viewMode === 'exploded') {
    const p = pivot.translate([pivotX, pivotY, 18]);
    pivot.delete();
    pivot = p;
  } else {
    // Do druku: trzpień leży poziomo na stole obok wieży
    const p = pivot
      .rotate([90, 0, 0])
      .translate([-(W / 2 + 16), totalH / 2, pinR]);
    pivot.delete();
    pivot = p;
  }

  return { tower, boxes, pivot };
}
