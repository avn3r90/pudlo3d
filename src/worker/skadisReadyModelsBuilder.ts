import type { CrossSection, Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { BoxParams, ComputedDimensions, ViewMode } from '../types/cad';
import { buildSingleHookLShape, buildSkadisLockPin } from './skadisBuilder';

export interface SkadisReadyParts {
  primary: Manifold | null;
  secondary: Manifold | null;
  lockPin: Manifold | null;
}

function attachBackSkadisHooks(
  api: ManifoldToplevel,
  body: Manifold,
  params: BoxParams,
  width: number,
  backY: number,
  hookZ: number
): Manifold {
  const { Manifold } = api;
  const span = Math.max(20, Math.floor((width - 14) / 20) * 20);
  const hookXs = span >= 40 ? [-span / 2, span / 2] : [0];
  const hooks: Manifold[] = [];
  for (const hx of hookXs) {
    hooks.push(buildSingleHookLShape(api, params).translate([hx, backY, hookZ]));
  }
  const hooksUnion = hooks.length === 1 ? hooks[0] : Manifold.union(hooks);
  if (hooks.length > 1) {
    for (const h of hooks) h.delete();
  }
  const combined = Manifold.union([body, hooksUnion]);
  body.delete();
  hooksUnion.delete();
  return combined;
}

function roundedRectCrossSection(
  api: ManifoldToplevel,
  w: number,
  d: number,
  r: number
): CrossSection {
  const { CrossSection } = api;
  const radius = Math.max(0, Math.min(r, w / 2 - 0.5, d / 2 - 0.5));
  if (radius < 0.2) {
    return CrossSection.square([w, d], true);
  }
  const hw = w / 2 - radius;
  const hd = d / 2 - radius;
  const segs = 8;
  const pts: Vec2[] = [];
  const corners: Array<[number, number, number]> = [
    [hw, hd, 0],
    [-hw, hd, Math.PI / 2],
    [-hw, -hd, Math.PI],
    [hw, -hd, (3 * Math.PI) / 2],
  ];
  for (const [cx, cy, startAngle] of corners) {
    for (let i = 0; i <= segs; i++) {
      const a = startAngle + (i / segs) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
    }
  }
  return new CrossSection([pts]);
}

function buildPullDrawer(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions,
  viewMode: ViewMode
): SkadisReadyParts {
  const { Manifold } = api;
  const cfg = params.skadisReady!.pullDrawer;
  const W = Math.max(50, cfg.width);
  const D = Math.max(35, cfg.depth);
  const H = Math.max(40, cfg.height);
  const wall = Math.max(1.4, Math.min(4.0, cfg.wallThickness));
  const clr = Math.max(0.15, Math.min(0.8, cfg.clearance));

  // Obudowa
  const outer = Manifold.cube([W, D, H], true).translate([0, 0, H / 2]);
  const innerW = W - 2 * wall;
  const innerD = D - wall;
  const innerH = H - 2 * wall;
  const cavity = Manifold.cube([innerW, innerD + 2, innerH], true).translate([
    0,
    -wall / 2 - 1,
    wall + innerH / 2,
  ]);
  let housing = outer.subtract(cavity);
  outer.delete();
  cavity.delete();

  housing = attachBackSkadisHooks(api, housing, params, W, D / 2, H - 10);

  // Szufladka wysuwana
  const dW = innerW - 2 * clr;
  const dD = innerD - clr - 1;
  const dH = innerH - 2 * clr;
  const dOuter = Manifold.cube([dW, dD, dH], true).translate([0, 0, dH / 2]);
  const dInner = Manifold.cube([dW - 2 * wall, dD - 2 * wall, dH - wall + 1], true).translate([
    0,
    0,
    wall + (dH - wall + 1) / 2,
  ]);
  const scoopW = Math.min(dW * 0.45, 30);
  const scoop = Manifold.cube([scoopW, wall + 4, 12], true).translate([
    0,
    -dD / 2 + wall / 2,
    dH - 5,
  ]);
  const dCuts = Manifold.union([dInner, scoop]);
  dInner.delete();
  scoop.delete();
  let drawer = dOuter.subtract(dCuts);
  dOuter.delete();
  dCuts.delete();

  let lockPin: Manifold | null = cfg.includeLockPin ? buildSkadisLockPin(api, params) : null;

  const baseOffsetX =
    viewMode === 'print'
      ? dimensions.outerWidth / 2 + W + 24
      : dimensions.outerWidth / 2 + W / 2 + 20;

  if (viewMode === 'assembled') {
    const hPlaced = housing.translate([baseOffsetX, 0, 0]);
    housing.delete();
    housing = hPlaced;

    const dPlaced = drawer.translate([baseOffsetX, -wall / 2, wall + clr]);
    drawer.delete();
    drawer = dPlaced;

    if (lockPin) {
      const pPlaced = lockPin.translate([baseOffsetX, D / 2 + 2.4, H - 22]);
      lockPin.delete();
      lockPin = pPlaced;
    }
  } else if (viewMode === 'exploded') {
    const hPlaced = housing.translate([baseOffsetX, 0, 0]);
    housing.delete();
    housing = hPlaced;

    const dPlaced = drawer.translate([baseOffsetX, -dD * 0.68, wall + clr]);
    drawer.delete();
    drawer = dPlaced;

    if (lockPin) {
      const pPlaced = lockPin.translate([baseOffsetX, D / 2 + 16, H - 14]);
      lockPin.delete();
      lockPin = pPlaced;
    }
  } else {
    const hPlaced = housing.translate([baseOffsetX - (W / 2 + 8), 0, 0]);
    housing.delete();
    housing = hPlaced;

    const dPlaced = drawer.translate([baseOffsetX + dW / 2 + 8, 0, 0]);
    drawer.delete();
    drawer = dPlaced;

    if (lockPin) {
      const pPlaced = lockPin.translate([baseOffsetX + dW + 24, 0, 0]);
      lockPin.delete();
      lockPin = pPlaced;
    }
  }

  return { primary: housing, secondary: drawer, lockPin };
}

function buildModularBin(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions
): SkadisReadyParts {
  const { Manifold, CrossSection } = api;
  const cfg = params.skadisReady!.modularBin;
  const W = Math.max(40, Math.round(cfg.width / 20) * 20);
  const D = Math.max(24, cfg.depth);
  const H = Math.max(30, cfg.height);
  const frontH = Math.max(15, Math.min(H - 6, cfg.frontHeight));
  const wall = Math.max(1.4, Math.min(3.5, cfg.wallThickness));

  const outer = Manifold.cube([W, D, H], true).translate([0, 0, H / 2]);
  const inner = Manifold.cube([W - 2 * wall, D - 2 * wall, H - wall + 2], true).translate([
    0,
    0,
    wall + (H - wall + 2) / 2,
  ]);
  // Obniżenie frontu z łagodnym skosem na bokach (druk bez podpór)
  const frontCutH = H - frontH + 2;
  const frontCut = Manifold.cube([W - 2 * wall, wall + 4, frontCutH], true).translate([
    0,
    -D / 2 + wall / 2,
    frontH + frontCutH / 2 - 1,
  ]);

  const cuts = Manifold.union([inner, frontCut]);
  inner.delete();
  frontCut.delete();
  let bin = outer.subtract(cuts);
  outer.delete();
  cuts.delete();

  // Opcjonalne boczne zamki (jaskółczy ogon: wypustka po +X, gniazdo po -X)
  if (cfg.interlockSides) {
    const keyH = Math.min(frontH - 6, 22);
    const makeKey = (tol: number) => {
      const pts: Vec2[] = [
        [0, -(1.8 + tol)],
        [2.2 + tol, -(2.8 + tol)],
        [2.2 + tol, 2.8 + tol],
        [0, 1.8 + tol],
      ];
      const cs = new CrossSection([pts]);
      const ext = cs.extrude(keyH);
      cs.delete();
      return ext;
    };
    const male = makeKey(0).translate([W / 2 - 0.1, 0, 4]);
    const female = makeKey(0.25).translate([-W / 2 - 0.1, 0, 3.8]);
    const withMale = Manifold.union([bin, male]);
    bin.delete();
    male.delete();
    bin = withMale.subtract(female);
    withMale.delete();
    female.delete();
  }

  bin = attachBackSkadisHooks(api, bin, params, W, D / 2, H - 10);

  const offsetX = dimensions.outerWidth / 2 + W / 2 + 20;
  const placed = bin.translate([offsetX, 0, 0]);
  bin.delete();

  return { primary: placed, secondary: null, lockPin: null };
}

function buildCompactBox(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions
): SkadisReadyParts {
  const { Manifold } = api;
  const cfg = params.skadisReady!.compactBox;
  const W = Math.max(45, cfg.width);
  const D = Math.max(35, cfg.depth);
  const H = Math.max(30, cfg.height);
  const wall = Math.max(1.4, Math.min(4.0, cfg.wallThickness));
  const r = Math.max(1, cfg.cornerRadius);

  const outerCS = roundedRectCrossSection(api, W, D, r);
  const outer = outerCS.extrude(H);
  outerCS.delete();

  const innerCS = roundedRectCrossSection(api, W - 2 * wall, D - 2 * wall, Math.max(0.5, r - wall));
  const inner = innerCS.extrude(H - wall + 2).translate([0, 0, wall]);
  innerCS.delete();

  let box = outer.subtract(inner);
  outer.delete();
  inner.delete();

  if (cfg.frontScoop) {
    const scoopW = Math.min(W * 0.55, 42);
    const scoopH = Math.min(H * 0.35, 16);
    const scoop = Manifold.cube([scoopW, wall * 3 + 4, scoopH + 2], true).translate([
      0,
      -D / 2 + wall,
      H - scoopH / 2 + 1,
    ]);
    const next = box.subtract(scoop);
    box.delete();
    scoop.delete();
    box = next;
  }

  box = attachBackSkadisHooks(api, box, params, W, D / 2, H - 10);

  const offsetX = dimensions.outerWidth / 2 + W / 2 + 20;
  const placed = box.translate([offsetX, 0, 0]);
  box.delete();

  return { primary: placed, secondary: null, lockPin: null };
}

function buildSinglebox(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions,
  viewMode: ViewMode
): SkadisReadyParts {
  const { Manifold } = api;
  const cfg = params.skadisReady?.singlebox ?? {
    width: 119.5,
    depth: 40,
    height: 96,
    wallThickness: 2.2,
    clearance: 0.3,
  };
  const W = Math.max(60, cfg.width);
  const D = Math.max(28, cfg.depth);
  const H = Math.max(50, cfg.height);
  const wall = Math.max(1.4, Math.min(4.0, cfg.wallThickness));
  const clr = Math.max(0.15, Math.min(0.8, cfg.clearance));

  // Dolny korpus pudełka (ok. 84% wysokości) + haczyki SKÅDIS z tyłu
  const bodyH = H * 0.84;
  const outer = Manifold.cube([W, D, bodyH], true).translate([0, 0, bodyH / 2]);
  const inner = Manifold.cube([W - 2 * wall, D - 2 * wall, bodyH - wall + 2], true).translate([
    0,
    0,
    wall + (bodyH - wall + 2) / 2,
  ]);
  let bottomBox = outer.subtract(inner);
  outer.delete();
  inner.delete();
  bottomBox = attachBackSkadisHooks(api, bottomBox, params, W, D / 2, bodyH - 12);

  // Górna klapka / nakładana pokrywka z kołnierzem
  const lidH = H - bodyH + 10;
  const lidOuter = Manifold.cube([W, D, lidH], true).translate([0, 0, lidH / 2]);
  const lidInner = Manifold.cube([
    W - 2 * wall + 2 * clr,
    D - 2 * wall + 2 * clr,
    lidH - wall + 1,
  ], true).translate([0, 0, (lidH - wall + 1) / 2 - 0.5]);
  let topLid = lidOuter.subtract(lidInner);
  lidOuter.delete();
  lidInner.delete();

  const baseOffsetX =
    viewMode === 'print'
      ? dimensions.outerWidth / 2 + W + 24
      : dimensions.outerWidth / 2 + W / 2 + 20;

  if (viewMode === 'assembled') {
    const b = bottomBox.translate([baseOffsetX, 0, 0]);
    bottomBox.delete();
    const l = topLid.translate([baseOffsetX, 0, bodyH - 8]);
    topLid.delete();
    return { primary: b, secondary: l, lockPin: null };
  }
  if (viewMode === 'exploded') {
    const b = bottomBox.translate([baseOffsetX, 0, 0]);
    bottomBox.delete();
    const l = topLid.translate([baseOffsetX, 0, bodyH + 14]);
    topLid.delete();
    return { primary: b, secondary: l, lockPin: null };
  }
  const b = bottomBox.translate([baseOffsetX - (W / 2 + 8), 0, 0]);
  bottomBox.delete();
  const l = topLid.rotate([180, 0, 0]).translate([baseOffsetX + W / 2 + 8, 0, lidH]);
  topLid.delete();
  return { primary: b, secondary: l, lockPin: null };
}

function buildMiniDrawer(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions,
  viewMode: ViewMode
): SkadisReadyParts {
  const { Manifold } = api;
  const cfg = params.skadisReady?.miniDrawer ?? {
    width: 39,
    depth: 60,
    height: 39,
    wallThickness: 1.8,
    clearance: 0.3,
  };
  const W = Math.max(30, cfg.width);
  const D = Math.max(35, cfg.depth);
  const H = Math.max(30, cfg.height);
  const wall = Math.max(1.2, Math.min(3.5, cfg.wallThickness));
  const clr = Math.max(0.15, Math.min(0.8, cfg.clearance));

  // Obudowa 1-slotowa (domyślnie 39×60×39 mm) z pojedynczym hakiem SKÅDIS
  const outer = Manifold.cube([W, D, H], true).translate([0, 0, H / 2]);
  const innerW = W - 2 * wall;
  const innerD = D - wall;
  const innerH = H - 2 * wall;
  const cavity = Manifold.cube([innerW, innerD + 2, innerH], true).translate([
    0,
    -wall / 2 - 1,
    wall + innerH / 2,
  ]);
  let housing = outer.subtract(cavity);
  outer.delete();
  cavity.delete();
  housing = attachBackSkadisHooks(api, housing, params, W, D / 2, H - 8);

  // Mini-szufladka z przednią listewką uchwytową
  const dW = innerW - 2 * clr;
  const dD = innerD - clr - 1;
  const dH = innerH - 2 * clr;
  const dOuter = Manifold.cube([dW, dD, dH], true).translate([0, 0, dH / 2]);
  const dInner = Manifold.cube([dW - 2 * wall, dD - 2 * wall, dH - wall + 1], true).translate([
    0,
    0,
    wall + (dH - wall + 1) / 2,
  ]);
  let drawer = dOuter.subtract(dInner);
  dOuter.delete();
  dInner.delete();

  const pullTab = Manifold.cube([Math.min(dW * 0.5, 18), 3.0, 4.0], true).translate([
    0,
    -dD / 2 - 1.5,
    dH * 0.65,
  ]);
  const drawerWithTab = Manifold.union([drawer, pullTab]);
  drawer.delete();
  pullTab.delete();
  drawer = drawerWithTab;

  const baseOffsetX =
    viewMode === 'print'
      ? dimensions.outerWidth / 2 + W + 24
      : dimensions.outerWidth / 2 + W / 2 + 20;

  if (viewMode === 'assembled') {
    const h = housing.translate([baseOffsetX, 0, 0]);
    housing.delete();
    const d = drawer.translate([baseOffsetX, -wall / 2, wall + clr]);
    drawer.delete();
    return { primary: h, secondary: d, lockPin: null };
  }
  if (viewMode === 'exploded') {
    const h = housing.translate([baseOffsetX, 0, 0]);
    housing.delete();
    const d = drawer.translate([baseOffsetX, -dD * 0.65, wall + clr]);
    drawer.delete();
    return { primary: h, secondary: d, lockPin: null };
  }
  const h = housing.translate([baseOffsetX - (W / 2 + 6), 0, 0]);
  housing.delete();
  const d = drawer.translate([baseOffsetX + dW / 2 + 6, 0, 0]);
  drawer.delete();
  return { primary: h, secondary: d, lockPin: null };
}

function buildFlatPackBox(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions,
  viewMode: ViewMode
): SkadisReadyParts {
  const { Manifold } = api;
  const cfg = params.skadisReady?.flatPack ?? {
    width: 45,
    depth: 60,
    height: 60,
    wallThickness: 2.4,
    clearance: 0.25,
  };
  const W = Math.max(35, cfg.width);
  const D = Math.max(35, cfg.depth);
  const H = Math.max(35, cfg.height);
  const t = Math.max(1.8, Math.min(4.0, cfg.wallThickness));

  const offsetX = dimensions.outerWidth / 2 + W / 2 + 20;

  if (viewMode === 'print') {
    // Rozłożone płaskie ścianki na stole (druk bez podpór)
    const bottom = Manifold.cube([W, D, t], true).translate([offsetX, 0, t / 2]);
    let back = Manifold.cube([W, H, t], true).translate([offsetX, D / 2 + H / 2 + 6, t / 2]);
    back = attachBackSkadisHooks(api, back, params, W, D / 2 + H + 6, t);
    const front = Manifold.cube([W, H * 0.65, t], true).translate([
      offsetX,
      -(D / 2 + H * 0.35 + 6),
      t / 2,
    ]);
    const sideL = Manifold.cube([D, H, t], true).translate([offsetX - (W / 2 + D / 2 + 6), 0, t / 2]);
    const sideR = Manifold.cube([D, H, t], true).translate([offsetX + (W / 2 + D / 2 + 6), 0, t / 2]);
    const all = Manifold.union([bottom, back, front, sideL, sideR]);
    bottom.delete();
    back.delete();
    front.delete();
    sideL.delete();
    sideR.delete();
    return { primary: all, secondary: null, lockPin: null };
  }

  // Złożone lub rozstrzelone pudełko 5-ścienne z niższym frontem
  const gap = viewMode === 'exploded' ? 8 : 0;
  const bottom = Manifold.cube([W, D, t], true).translate([offsetX, 0, t / 2]);
  let back = Manifold.cube([W, t, H], true).translate([offsetX, D / 2 - t / 2 + gap, H / 2]);
  back = attachBackSkadisHooks(api, back, params, W, D / 2 + gap, H - 10);
  const frontH = H * 0.65;
  const front = Manifold.cube([W, t, frontH], true).translate([
    offsetX,
    -D / 2 + t / 2 - gap,
    frontH / 2,
  ]);
  const sideL = Manifold.cube([t, D - 2 * t, H], true).translate([
    offsetX - W / 2 + t / 2 - gap,
    0,
    H / 2,
  ]);
  const sideR = Manifold.cube([t, D - 2 * t, H], true).translate([
    offsetX + W / 2 - t / 2 + gap,
    0,
    H / 2,
  ]);
  const all = Manifold.union([bottom, back, front, sideL, sideR]);
  bottom.delete();
  back.delete();
  front.delete();
  sideL.delete();
  sideR.delete();
  return { primary: all, secondary: null, lockPin: null };
}

function buildPhoneHolder(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions
): SkadisReadyParts {
  const { Manifold } = api;
  const cfg = params.skadisReady?.phoneHolder ?? {
    width: 86,
    depth: 22,
    height: 95,
    wallThickness: 2.4,
    cableSlot: true,
  };
  const W = Math.max(60, cfg.width);
  const D = Math.max(14, cfg.depth);
  const H = Math.max(50, cfg.height);
  const wall = Math.max(1.8, Math.min(4.0, cfg.wallThickness));

  const outer = Manifold.cube([W, D, H], true).translate([0, 0, H / 2]);
  const cavity = Manifold.cube([W - 2 * wall, D - 2 * wall, H - wall + 2], true).translate([
    0,
    0,
    wall + (H - wall + 2) / 2,
  ]);
  // Obniżenie przedniej ścianki, żeby ekran był widoczny
  const frontWindow = Manifold.cube([W - 2 * wall - 10, wall + 4, H * 0.55], true).translate([
    0,
    -D / 2 + wall / 2,
    H - (H * 0.55) / 2 + 1,
  ]);
  const cuts: Manifold[] = [cavity, frontWindow];
  if (cfg.cableSlot) {
    cuts.push(
      Manifold.cube([22, D - 2 * wall + 2, wall + 4], true).translate([0, 0, wall / 2])
    );
  }
  const allCuts = Manifold.union(cuts);
  for (const c of cuts) c.delete();

  let holder = outer.subtract(allCuts);
  outer.delete();
  allCuts.delete();

  holder = attachBackSkadisHooks(api, holder, params, W, D / 2, H - 12);

  const offsetX = dimensions.outerWidth / 2 + W / 2 + 20;
  const placed = holder.translate([offsetX, 0, 0]);
  holder.delete();
  return { primary: placed, secondary: null, lockPin: null };
}

/**
 * Buduje wybrany gotowy model z zakładki Skadis (poza szufladką uchylną, którą obsługuje `skadisTiltDrawerBuilder`).
 */
export function buildSkadisReadyParts(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions,
  viewMode: ViewMode
): SkadisReadyParts {
  const active = params.skadisReady?.activeModel ?? 'none';
  if (active === 'pull_drawer') {
    return buildPullDrawer(api, params, dimensions, viewMode);
  }
  if (active === 'modular_bin') {
    return buildModularBin(api, params, dimensions);
  }
  if (active === 'compact_box') {
    return buildCompactBox(api, params, dimensions);
  }
  if (active === 'singlebox') {
    return buildSinglebox(api, params, dimensions, viewMode);
  }
  if (active === 'mini_drawer') {
    return buildMiniDrawer(api, params, dimensions, viewMode);
  }
  if (active === 'flat_pack') {
    return buildFlatPackBox(api, params, dimensions, viewMode);
  }
  if (active === 'phone_holder') {
    return buildPhoneHolder(api, params, dimensions);
  }
  return { primary: null, secondary: null, lockPin: null };
}
