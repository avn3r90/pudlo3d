import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import type { BoxParams, ComputedDimensions, ViewMode } from '../types/cad';
import { buildSingleHookLShape, buildSkadisLockPin } from './skadisBuilder';

export interface SkadisTiltDrawerParts {
  housing: Manifold | null;
  drawer: Manifold | null;
  lockPin: Manifold | null;
}

/**
 * Buduje parametryczną szufladkę uchylną (Tilt Drawer) dla systemu IKEA SKÅDIS.
 * Wykorzystuje skalibrowane haczyki z `buildSingleHookLShape` (4.60 mm × 5.00 mm × 4.80 mm)
 * oraz opcjonalny klin blokujący `buildSkadisLockPin`.
 */
export function buildSkadisTiltDrawerParts(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions,
  viewMode: ViewMode
): SkadisTiltDrawerParts {
  const cfg = params.skadisTiltDrawer;
  if (!cfg || !cfg.enabled) {
    return { housing: null, drawer: null, lockPin: null };
  }

  const { Manifold } = api;
  const W = Math.max(50, cfg.width);
  const D = Math.max(35, cfg.depth);
  const H = Math.max(45, cfg.height);
  const wall = Math.max(1.4, Math.min(4.0, cfg.wallThickness));
  const clr = Math.max(0.2, Math.min(1.0, cfg.clearance));

  // === 1. OBUDOWA (KOSZ SKÅDIS) ===
  const outerBox = Manifold.cube([W, D, H], true).translate([0, 0, H / 2]);
  const innerW = W - 2 * wall;
  const innerD = D - wall;
  const innerH = H - 2 * wall;

  // Wycięcie wnętrza od przodu (-Y)
  const cavity = Manifold.cube([innerW, innerD + 2, innerH], true).translate([
    0,
    -wall / 2 - 1,
    wall + innerH / 2,
  ]);

  // Gniazda obrotowe po obu wewnętrznych bokach (u dołu z przodu)
  const pivotY = -D / 2 + wall + 7;
  const pivotZ = wall + 7;
  const slotR = 4.2;
  const slotDepth = wall * 0.65;
  const leftSlot = Manifold.cylinder(slotDepth + 1, slotR, slotR, 20, true)
    .rotate([0, 90, 0])
    .translate([-innerW / 2 - slotDepth / 2 + 0.5, pivotY, pivotZ]);
  const rightSlot = Manifold.cylinder(slotDepth + 1, slotR, slotR, 20, true)
    .rotate([0, 90, 0])
    .translate([innerW / 2 + slotDepth / 2 - 0.5, pivotY, pivotZ]);

  const cutAll = Manifold.union([cavity, leftSlot, rightSlot]);
  cavity.delete();
  leftSlot.delete();
  rightSlot.delete();

  let housing = outerBox.subtract(cutAll);
  outerBox.delete();
  cutAll.delete();

  // Górna przednia listwa-zderzak (zatrzymuje szufladkę przy odchyleniu)
  const lipH = 4.0;
  const lip = Manifold.cube([innerW, wall, lipH], true).translate([
    0,
    -D / 2 + wall / 2,
    H - wall - lipH / 2,
  ]);
  const housingWithLip = Manifold.union([housing, lip]);
  housing.delete();
  lip.delete();
  housing = housingWithLip;

  // Haczyki SKÅDIS na plecach (+Y = D/2) w rozstawie wielokrotności 20 mm
  const span = Math.max(20, Math.floor((W - 14) / 20) * 20);
  const hookXs = span >= 40 ? [-span / 2, span / 2] : [0];
  const hookZ = H - 10;
  const hooks: Manifold[] = [];
  for (const hx of hookXs) {
    const h = buildSingleHookLShape(api, params).translate([hx, D / 2, hookZ]);
    hooks.push(h);
  }
  const hooksUnion = hooks.length === 1 ? hooks[0] : Manifold.union(hooks);
  if (hooks.length > 1) {
    for (const h of hooks) h.delete();
  }
  const housingWithHooks = Manifold.union([housing, hooksUnion]);
  housing.delete();
  hooksUnion.delete();
  housing = housingWithHooks;

  // === 2. SZUFLADKA UCHYLNA ===
  const dW = innerW - 2 * clr;
  const dD = innerD - clr - 4;
  const dH = innerH - clr - 5;

  const drawerOuter = Manifold.cube([dW, dD, dH], true).translate([0, 0, dH / 2]);
  const drawerInner = Manifold.cube([dW - 2 * wall, dD - 2 * wall, dH - wall + 1], true).translate([
    0,
    0,
    wall + (dH - wall + 1) / 2,
  ]);
  // Wycięcie na palec na przedniej górnej krawędzi (-Y)
  const scoopW = Math.min(dW * 0.45, 34);
  const scoopH = 10;
  const scoop = Manifold.cube([scoopW, wall + 4, scoopH + 2], true).translate([
    0,
    -dD / 2 + wall / 2,
    dH - scoopH / 2 + 1,
  ]);

  const drawerCuts = Manifold.union([drawerInner, scoop]);
  drawerInner.delete();
  scoop.delete();
  let drawer = drawerOuter.subtract(drawerCuts);
  drawerOuter.delete();
  drawerCuts.delete();

  // Trzpienie obrotowe po bokach szufladki (w osi zawiasu)
  const pinR = 3.6;
  const pinLen = wall * 0.55 + clr;
  const localPivotY = -dD / 2 + 5;
  const localPivotZ = 6;

  const pinL = Manifold.cylinder(pinLen + 1, pinR, pinR, 20, true)
    .rotate([0, 90, 0])
    .translate([-dW / 2 - pinLen / 2 + 0.5, localPivotY, localPivotZ]);
  const pinRMesh = Manifold.cylinder(pinLen + 1, pinR, pinR, 20, true)
    .rotate([0, 90, 0])
    .translate([dW / 2 + pinLen / 2 - 0.5, localPivotY, localPivotZ]);

  // Tylny ogranicznik wychyłu u góry tylnej ścianki (+Y)
  const stopperW = Math.min(dW * 0.5, 36);
  const stopper = Manifold.cube([stopperW, wall + 2.5, 3.0], true).translate([
    0,
    dD / 2 + 0.8,
    dH - 1.5,
  ]);

  const drawerFull = Manifold.union([drawer, pinL, pinRMesh, stopper]);
  drawer.delete();
  pinL.delete();
  pinRMesh.delete();
  stopper.delete();
  drawer = drawerFull;

  // === 3. KLIN BLOKUJĄCY SKÅDIS ===
  let lockPin: Manifold | null = cfg.includeLockPin ? buildSkadisLockPin(api, params) : null;

  // === 4. POZYCJONOWANIE WG TRYBU WIDOKU ===
  // Ustaw obok pudełka po prawej stronie stołu, aby nie kolidowało z głównym modelem
  const baseOffsetX =
    viewMode === 'print'
      ? dimensions.outerWidth / 2 + W + 24
      : dimensions.outerWidth / 2 + W / 2 + 20;

  if (viewMode === 'assembled') {
    const shiftY = pivotY - localPivotY;
    const shiftZ = pivotZ - localPivotZ;
    const placedDrawer = drawer.translate([baseOffsetX, shiftY, shiftZ]);
    drawer.delete();
    drawer = placedDrawer;
    if (lockPin) {
      const placedPin = lockPin.translate([baseOffsetX, D / 2 + 2.4, H - 22]);
      lockPin.delete();
      lockPin = placedPin;
    }
  } else if (viewMode === 'exploded') {
    // Uchylenie szufladki wokół osi zawiasu o `tiltAngleDeg`
    const tilted = drawer
      .translate([0, -localPivotY, -localPivotZ])
      .rotate([-cfg.tiltAngleDeg, 0, 0])
      .translate([baseOffsetX, pivotY, pivotZ]);
    drawer.delete();
    drawer = tilted;
    if (lockPin) {
      const placedPin = lockPin.translate([baseOffsetX, D / 2 + 16, H - 14]);
      lockPin.delete();
      lockPin = placedPin;
    }
  } else {
    // 'print': układ płaski obok siebie na Z = 0 (bez podpór)
    const placedHousing = housing.translate([baseOffsetX - (W / 2 + 8), 0, 0]);
    housing.delete();
    housing = placedHousing;

    const placedDrawer = drawer.translate([baseOffsetX + dW / 2 + 8, 0, 0]);
    drawer.delete();
    drawer = placedDrawer;

    if (lockPin) {
      const placedPin = lockPin.translate([baseOffsetX + dW + 24, 0, 0]);
      lockPin.delete();
      lockPin = placedPin;
    }
  }

  return { housing, drawer, lockPin };
}
