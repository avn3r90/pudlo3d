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
  return { primary: null, secondary: null, lockPin: null };
}
