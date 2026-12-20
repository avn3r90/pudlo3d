import type { CrossSection, Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { BoxParams, ComputedDimensions, ViewMode } from '../types/cad';
import {
  buildSingleHookLShape,
  buildSkadisAntiLiftPin,
  buildSkadisLockPin,
  buildStaggeredSupportPegs,
} from './skadisBuilder';
import { computeSkadisBackGrid } from '../utils/skadisLayout';
import { buildSkadisTowerParts } from './skadisTowerBuilder';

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
  height: number,
  wallThickness: number,
  backY: number,
  cornerRadius = 0
): Manifold {
  const { Manifold } = api;
  const disabledHooks = params.skadisReady?.disabledHooks ?? [];
  const hookSlots = computeSkadisBackGrid(
    width,
    height,
    wallThickness,
    wallThickness,
    params.skadis.spacingX,
    params.skadis.spacingY,
    params.skadis.slotHeight,
    disabledHooks,
    cornerRadius
  ).filter((s) => s.enabled);

  if (hookSlots.length === 0) return body;

  const hooks: Manifold[] = hookSlots.map((s) =>
    buildSingleHookLShape(api, params).translate([s.x, backY, s.z])
  );
  const topRow = hookSlots.filter((s) => s.row === 0);
  hooks.push(
    ...buildStaggeredSupportPegs(api, params, topRow, width, wallThickness, backY)
  );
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

/**
 * Dodaje pionowe przegrody dzielące wnętrze w poprzek szerokości (X) na `compartments` komór.
 */
function addWidthCompartments(
  api: ManifoldToplevel,
  mesh: Manifold,
  compartments: number | undefined,
  dividerHeightPercent: number | undefined,
  innerW: number,
  innerD: number,
  innerH: number,
  wall: number,
  centerY: number,
  bottomZ: number
): Manifold {
  const count = Math.max(1, Math.min(6, Math.round(compartments ?? 1)));
  if (count <= 1) return mesh;
  const pct = Math.max(40, Math.min(100, dividerHeightPercent ?? 100)) / 100;
  const divH = Math.max(6, innerH * pct);
  const divW = Math.max(1.0, Math.min(wall, 2.2));
  const { Manifold } = api;
  const parts: Manifold[] = [mesh];
  for (let i = 1; i < count; i++) {
    const x = -innerW / 2 + (innerW * i) / count;
    parts.push(
      Manifold.cube([divW, innerD + 0.5, divH], true).translate([x, centerY, bottomZ + divH / 2])
    );
  }
  const merged = Manifold.union(parts);
  for (const p of parts) p.delete();
  return merged;
}

function buildPullDrawer(
  api: ManifoldToplevel,
  params: BoxParams,
  _dimensions: ComputedDimensions,
  viewMode: ViewMode
): SkadisReadyParts {
  const { Manifold } = api;
  const cfg = params.skadisReady!.pullDrawer;
  const W = Math.max(50, cfg.width);
  const D = Math.max(35, cfg.depth);
  const H = Math.max(40, cfg.height);
  const wall = Math.max(1.0, Math.min(4.0, cfg.wallThickness));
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

  housing = attachBackSkadisHooks(api, housing, params, W, H, wall, D / 2);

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

  drawer = addWidthCompartments(
    api,
    drawer,
    cfg.compartments,
    cfg.dividerHeightPercent,
    dW - 2 * wall,
    dD - 2 * wall,
    dH - wall,
    wall,
    0,
    wall
  );

  let lockPin: Manifold | null = cfg.includeLockPin ? buildSkadisLockPin(api, params) : null;

  const baseOffsetX = 0;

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
  _dimensions: ComputedDimensions
): SkadisReadyParts {
  const { Manifold, CrossSection } = api;
  const cfg = params.skadisReady!.modularBin;
  const W = Math.max(40, Math.round(cfg.width / 20) * 20);
  const D = Math.max(24, cfg.depth);
  const H = Math.max(30, cfg.height);
  const wall = Math.max(1.0, Math.min(3.5, cfg.wallThickness));

  const outer = Manifold.cube([W, D, H], true).translate([0, 0, H / 2]);
  const inner = Manifold.cube([W - 2 * wall, D - 2 * wall, H - wall + 2], true).translate([
    0,
    0,
    wall + (H - wall + 2) / 2,
  ]);
  let bin = outer.subtract(inner);
  outer.delete();
  inner.delete();

  bin = addWidthCompartments(
    api,
    bin,
    cfg.compartments,
    cfg.dividerHeightPercent,
    W - 2 * wall,
    D - 2 * wall,
    H - wall,
    wall,
    0,
    wall
  );

  // Opcjonalne boczne zamki (jaskółczy ogon: wypustka po +X, gniazdo po -X)
  if (cfg.interlockSides) {
    const keyH = Math.min(H - 8, 26);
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

  bin = attachBackSkadisHooks(api, bin, params, W, H, wall, D / 2);

  const offsetX = 0;
  const placed = bin.translate([offsetX, 0, 0]);
  bin.delete();

  return { primary: placed, secondary: null, lockPin: null };
}

function buildCompactBox(
  api: ManifoldToplevel,
  params: BoxParams,
  _dimensions: ComputedDimensions
): SkadisReadyParts {
  const { Manifold } = api;
  const cfg = params.skadisReady!.compactBox;
  const W = Math.max(45, cfg.width);
  const D = Math.max(35, cfg.depth);
  const H = Math.max(30, cfg.height);
  const wall = Math.max(1.0, Math.min(4.0, cfg.wallThickness));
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

  box = addWidthCompartments(
    api,
    box,
    cfg.compartments,
    cfg.dividerHeightPercent,
    W - 2 * wall,
    D - 2 * wall,
    H - wall,
    wall,
    0,
    wall
  );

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

  box = attachBackSkadisHooks(api, box, params, W, H, wall, D / 2, r);

  const offsetX = 0;
  const placed = box.translate([offsetX, 0, 0]);
  box.delete();

  return { primary: placed, secondary: null, lockPin: null };
}

function buildMiniDrawer(
  api: ManifoldToplevel,
  params: BoxParams,
  _dimensions: ComputedDimensions,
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
  const wall = Math.max(1.0, Math.min(3.5, cfg.wallThickness));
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
  housing = attachBackSkadisHooks(api, housing, params, W, H, wall, D / 2);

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

  drawer = addWidthCompartments(
    api,
    drawer,
    cfg.compartments,
    cfg.dividerHeightPercent,
    dW - 2 * wall,
    dD - 2 * wall,
    dH - wall,
    wall,
    0,
    wall
  );

  const pullTab = Manifold.cube([Math.min(dW * 0.5, 18), 3.0, 4.0], true).translate([
    0,
    -dD / 2 - 1.5,
    dH * 0.65,
  ]);
  const drawerWithTab = Manifold.union([drawer, pullTab]);
  drawer.delete();
  pullTab.delete();
  drawer = drawerWithTab;

  const baseOffsetX = 0;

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

function buildTiltDrawer(
  api: ManifoldToplevel,
  params: BoxParams,
  _dimensions: ComputedDimensions,
  viewMode: ViewMode
): SkadisReadyParts {
  const { Manifold, CrossSection } = api;
  const cfg = params.skadisReady?.tiltDrawer ?? {
    width: 104.6,
    depth: 58,
    height: 86,
    wallThickness: 2.2,
    clearance: 0.4,
    tiltAngleDeg: 32,
  };
  const W = Math.max(50, cfg.width);
  const D = Math.max(40, cfg.depth);
  const H = Math.max(55, cfg.height);
  const wall = Math.max(1.0, Math.min(4.0, cfg.wallThickness));
  const clr = Math.max(0.2, Math.min(1.0, cfg.clearance));

  const backY = D / 2;
  const frontY = -D / 2;
  const pivotY = backY - 10;
  const pivotZ = 10;
  const liftZ = 4.0;
  const rGuide = Math.max(18, Math.min(D * 0.58, (H - pivotZ - liftZ) * 0.52));
  const angle0 = (96 * Math.PI) / 180;
  const maxTiltRad = (38 * Math.PI) / 180;

  // === 1. OBUDOWA (GÓRNY DASZEK + DWIE SKOŚNE ŚCIANKI BOCZNE Z PROWADNICĄ ŁUKOWĄ) ===
  // Daszek kończy się za przednią ścianką szufladki, dzięki czemu front szufladki domyka się niemal na zero
  const roofStartY = frontY + wall + clr * 2;
  const roofD = backY - roofStartY;
  const roof = Manifold.cube([W, roofD, wall], true).translate([
    0,
    roofStartY + roofD / 2,
    H - wall / 2,
  ]);

  const buildSideWall = (xPos: number): Manifold => {
    // Kolejność CCW wymagana przez Manifold CrossSection (dodatnia powierzchnia)
    const pts: Vec2[] = [
      [backY, 0],
      [backY, H],
      [frontY, H],
      [frontY, H * 0.56],
      [backY - 22, 0],
    ];
    const cs = new CrossSection([pts]);
    const raw = cs.extrude(wall);
    cs.delete();
    const wallMesh = raw
      .translate([0, 0, -wall / 2])
      .rotate([90, 0, 0])
      .rotate([0, 0, 90])
      .translate([xPos, 0, 0]);
    raw.delete();

    // Dolny otwór osi obrotu jako pionowa fasolka (skok >= liftZ + 0.6 mm do uniesienia z zapadki)
    const pivotLow = Manifold.cylinder(wall + 2, 2.5, 2.5, 18, true)
      .rotate([0, 90, 0])
      .translate([xPos, pivotY, pivotZ]);
    const pivotHigh = Manifold.cylinder(wall + 2, 2.5, 2.5, 18, true)
      .rotate([0, 90, 0])
      .translate([xPos, pivotY, pivotZ + Math.max(3.0, liftZ + 0.6)]);
    const pivotHole = Manifold.hull([pivotLow, pivotHigh]);
    pivotLow.delete();
    pivotHigh.delete();

    // Łukowe wycięcie-prowadnica podniesione o liftZ + zapadka (zagłębienie w dół) na tylnym końcu
    const slotCaps: Manifold[] = [];
    const segs = 12;
    for (let i = 0; i <= segs; i++) {
      const a = angle0 + (i / segs) * maxTiltRad;
      const sy = pivotY + Math.cos(a) * rGuide;
      const sz = pivotZ + liftZ + Math.sin(a) * rGuide;
      slotCaps.push(
        Manifold.cylinder(wall + 2, 2.4, 2.4, 14, true)
          .rotate([0, 90, 0])
          .translate([xPos, sy, sz])
      );
    }
    // Kieszonka zapadki na końcu zamkniętym (bolec opada w dół i blokuje samoczynne otwarcie)
    const lockY = pivotY + Math.cos(angle0) * rGuide;
    const lockZ = pivotZ + Math.sin(angle0) * rGuide;
    const lockPocketBot = Manifold.cylinder(wall + 2, 2.4, 2.4, 14, true)
      .rotate([0, 90, 0])
      .translate([xPos, lockY, lockZ]);
    const lockPocketTop = Manifold.cylinder(wall + 2, 2.4, 2.4, 14, true)
      .rotate([0, 90, 0])
      .translate([xPos, lockY, lockZ + liftZ]);
    const lockPocket = Manifold.hull([lockPocketBot, lockPocketTop]);
    lockPocketBot.delete();
    lockPocketTop.delete();
    slotCaps.push(lockPocket);

    const arcSlot = Manifold.union(slotCaps);
    for (const s of slotCaps) s.delete();

    const cuts = Manifold.union([pivotHole, arcSlot]);
    pivotHole.delete();
    arcSlot.delete();
    const res = wallMesh.subtract(cuts);
    wallMesh.delete();
    cuts.delete();
    return res;
  };

  const leftWall = buildSideWall(-W / 2 + wall / 2);
  const rightWall = buildSideWall(W / 2 - wall / 2);
  const housingParts: Manifold[] = [roof, leftWall, rightWall];

  // Dynamiczne haczyki SKÅDIS z tyłu + listewki łączące
  const disabledHooks = params.skadisReady?.disabledHooks ?? [];
  const hookSlots = computeSkadisBackGrid(
    W,
    H,
    wall,
    wall,
    params.skadis.spacingX,
    params.skadis.spacingY,
    params.skadis.slotHeight,
    disabledHooks
  ).filter((s) => s.enabled);

  if (hookSlots.length > 0) {
    const rowZs = Array.from(new Set(hookSlots.map((s) => s.z)));
    for (const rz of rowZs) {
      housingParts.push(
        Manifold.cube([W, wall, 12], true).translate([0, backY - wall / 2, rz - 4])
      );
    }
    for (const s of hookSlots) {
      housingParts.push(buildSingleHookLShape(api, params).translate([s.x, backY, s.z]));
    }

    // Dolne kołki zatrzaskowe (anti-lift) 40 mm poniżej górnych haczyków — utrudniają uniesienie modelu
    const topHooks = hookSlots.filter((s) => s.row === 0);
    if (cfg.antiLiftLock !== false) {
      const lockZ = (topHooks[0]?.z ?? H - 10) - params.skadis.spacingY;
      if (lockZ >= 8) {
        housingParts.push(
          Manifold.cube([W, wall, 9], true).translate([0, backY - wall / 2, lockZ + 2.5])
        );
        for (const s of topHooks) {
          housingParts.push(buildSkadisAntiLiftPin(api, params).translate([s.x, backY, lockZ]));
        }
      }
    }

    // Gdy jest tylko 1 górny haczyk, dodaj wsporniki ze skosa (-20 mm w dół, ±20 mm na boki)
    if (topHooks.length === 1) {
      const staggeredPegs = buildStaggeredSupportPegs(
        api,
        params,
        [{ x: topHooks[0].x, z: topHooks[0].z }],
        W,
        wall,
        backY
      );
      if (staggeredPegs.length > 0) {
        const supportZ = topHooks[0].z - 24;
        housingParts.push(
          Manifold.cube([W, wall, 9], true).translate([0, backY - wall / 2, supportZ + 2.5]),
          ...staggeredPegs
        );
      }
    }
  }

  let housing = Manifold.union(housingParts);
  for (const p of housingParts) p.delete();

  // === 2. SZUFLADKA (OTWARTA GÓRA, SKOS 45° Z TYŁU, PRZEDNIE SKRZYDEŁKA, 2 BOLCE NA BOK) ===
  const innerW = W - 2 * wall - 2 * clr;
  const dD = D - 4 - clr;
  // Zostawiamy zapas na uniesienie szufladki o liftZ przy wychodzeniu z zapadki, żeby nie uderzyła w daszek
  const dH = H - wall - clr - liftZ - 0.4;
  const dFrontY = frontY + clr;
  const dBackY = dFrontY + dD;

  const cham = 10;
  const botZ = 2;
  const drawerPts: Vec2[] = [
    [dFrontY, botZ],
    [dBackY - cham, botZ],
    [dBackY, botZ + cham],
    [dBackY, dH],
    [dFrontY, dH],
  ];
  const dOuterCS = new CrossSection([drawerPts]);
  const dOuterRaw = dOuterCS.extrude(innerW);
  dOuterCS.delete();
  const dOuter = dOuterRaw
    .translate([0, 0, -innerW / 2])
    .rotate([90, 0, 0])
    .rotate([0, 0, 90]);
  dOuterRaw.delete();

  const dInnerPts: Vec2[] = [
    [dFrontY + wall, botZ + wall],
    [dBackY - cham - wall * 0.5, botZ + wall],
    [dBackY - wall, botZ + wall + cham * 0.7],
    [dBackY - wall, dH + 4],
    [dFrontY + wall, dH + 4],
  ];
  const dInnerCS = new CrossSection([dInnerPts]);
  const dInnerRaw = dInnerCS.extrude(innerW - 2 * wall);
  dInnerCS.delete();
  const dInner = dInnerRaw
    .translate([0, 0, -(innerW - 2 * wall) / 2])
    .rotate([90, 0, 0])
    .rotate([0, 0, 90]);
  dInnerRaw.delete();

  let drawer = dOuter.subtract(dInner);
  dOuter.delete();
  dInner.delete();

  // Przednie boczne skrzydełka na szerokość W — docięte z luzem wzdłuż skośnej krawędzi ścianek obudowy (zero nakładania!)
  const flangeDepth = Math.max(8, backY - 22 - dFrontY - clr);
  const frontFlange = Manifold.cube([W, flangeDepth, dH - botZ], true).translate([
    0,
    dFrontY + flangeDepth / 2,
    botZ + (dH - botZ) / 2,
  ]);
  const frontFlangeCut = Manifold.cube([innerW - 2 * wall, flangeDepth + 2, dH + 2], true).translate([
    0,
    dFrontY + flangeDepth / 2,
    botZ + wall + (dH + 2) / 2,
  ]);
  // Wytnij kształt bocznej ścianki obudowy (+ luz) ze skrzydełek, żeby nigdy nie nachodziły na niebieskie ścianki
  const wallEnvPts: Vec2[] = [
    [backY + 1, -1],
    [backY + 1, H + 1],
    [frontY - 1, H + 1],
    [frontY - 1, H * 0.56 - clr - 1.2],
    [backY - 22 - clr - 1.4, -1],
  ];
  const wallEnvCS = new CrossSection([wallEnvPts]);
  const wallEnvRaw = wallEnvCS.extrude(W + 2);
  wallEnvCS.delete();
  const wallEnvFull = wallEnvRaw
    .translate([0, 0, -(W + 2) / 2])
    .rotate([90, 0, 0])
    .rotate([0, 0, 90]);
  wallEnvRaw.delete();
  const wallEnvCenterKeep = Manifold.cube([innerW, D + 4, H + 4], true).translate([
    0,
    0,
    H / 2,
  ]);
  const sideOnlyEnv = wallEnvFull.subtract(wallEnvCenterKeep);
  wallEnvFull.delete();
  wallEnvCenterKeep.delete();

  const flangeCuts = Manifold.union([frontFlangeCut, sideOnlyEnv]);
  frontFlangeCut.delete();
  sideOnlyEnv.delete();
  const flangeTrimmed = frontFlange.subtract(flangeCuts);
  frontFlange.delete();
  flangeCuts.delete();

  // Podniesienie przedniej ścianki szufladki niemal do samej góry daszka (brak widocznej przerwy!)
  const frontLipTop = H - clr;
  const frontLipH = Math.max(0, frontLipTop - dH);
  const frontTopLip =
    frontLipH > 0.1
      ? Manifold.cube([innerW, wall, frontLipH], true).translate([
          0,
          dFrontY + wall / 2,
          dH + frontLipH / 2,
        ])
      : null;

  // Dolny bolec osi obrotu + górny bolec prowadzący w łuku
  const pinLen = wall + clr + 0.4;
  const pinL = Manifold.cylinder(pinLen, 2.2, 2.2, 18, true)
    .rotate([0, 90, 0])
    .translate([-innerW / 2 - pinLen / 2 + 0.2, pivotY, pivotZ]);
  const pinR = Manifold.cylinder(pinLen, 2.2, 2.2, 18, true)
    .rotate([0, 90, 0])
    .translate([innerW / 2 + pinLen / 2 - 0.2, pivotY, pivotZ]);

  const gY = pivotY + Math.cos(angle0) * rGuide;
  const gZ = pivotZ + Math.sin(angle0) * rGuide;
  const guideL = Manifold.cylinder(pinLen, 2.0, 2.0, 16, true)
    .rotate([0, 90, 0])
    .translate([-innerW / 2 - pinLen / 2 + 0.2, gY, gZ]);
  const guideR = Manifold.cylinder(pinLen, 2.0, 2.0, 16, true)
    .rotate([0, 90, 0])
    .translate([innerW / 2 + pinLen / 2 - 0.2, gY, gZ]);

  const unionList: Manifold[] = [drawer, flangeTrimmed, pinL, pinR, guideL, guideR];
  if (frontTopLip) unionList.push(frontTopLip);

  const compCount = Math.max(1, Math.min(6, Math.round(cfg.compartments ?? 1)));
  if (compCount > 1) {
    const cavityW = innerW - 2 * wall;
    const divPct = Math.max(40, Math.min(100, cfg.dividerHeightPercent ?? 100)) / 100;
    const divTopZ = botZ + wall + Math.max(6, (dH - botZ - wall) * divPct);
    const divW = Math.max(1.0, Math.min(wall, 2.2));
    const rearChamZ = botZ + wall + cham * 0.7;
    const divPts: Vec2[] = [
      [dFrontY + wall - 0.3, botZ + wall - 0.3],
      [dBackY - cham - wall * 0.5, botZ + wall - 0.3],
    ];
    if (divTopZ > rearChamZ + 0.2) {
      divPts.push([dBackY - wall + 0.3, rearChamZ]);
    }
    divPts.push([dBackY - wall + 0.3, divTopZ], [dFrontY + wall - 0.3, divTopZ]);
    const divCS = new CrossSection([divPts]);
    const divRaw = divCS.extrude(divW);
    divCS.delete();
    const divBase = divRaw
      .translate([0, 0, -divW / 2])
      .rotate([90, 0, 0])
      .rotate([0, 0, 90]);
    divRaw.delete();
    for (let i = 1; i < compCount; i++) {
      const dx = -cavityW / 2 + (cavityW * i) / compCount;
      unionList.push(divBase.translate([dx, 0, 0]));
    }
    divBase.delete();
  }

  const drawerFull = Manifold.union(unionList);
  for (const m of unionList) m.delete();
  drawer = drawerFull;

  if (viewMode === 'exploded') {
    // W pozycji otwartej szufladka najpierw unosi się z zapadki (+liftZ), a potem uchyla do przodu
    const tilted = drawer
      .translate([0, -pivotY, -pivotZ])
      .rotate([cfg.tiltAngleDeg, 0, 0])
      .translate([0, pivotY, pivotZ + liftZ]);
    drawer.delete();
    drawer = tilted;
  } else if (viewMode === 'print') {
    // W pozycji do druku obudowa odwrócona daszkiem na stole (180°), szufladka obok dnem na stole (bez podpór!)
    const hPlaced = housing
      .rotate([180, 0, 0])
      .translate([-(W / 2 + 8), 0, H]);
    housing.delete();
    housing = hPlaced;

    const dPlaced = drawer.translate([W / 2 + 8, 0, -botZ]);
    drawer.delete();
    drawer = dPlaced;
  }

  return { primary: housing, secondary: drawer, lockPin: null };
}

/**
 * Buduje wybrany gotowy model z zakładki Skadis.
 */
export function buildSkadisReadyParts(
  api: ManifoldToplevel,
  params: BoxParams,
  _dimensions: ComputedDimensions,
  viewMode: ViewMode
): SkadisReadyParts {
  const active = params.skadisReady?.activeModel ?? 'none';
  if (active === 'tilt_drawer') {
    return buildTiltDrawer(api, params, _dimensions, viewMode);
  }
  if (active === 'pull_drawer') {
    return buildPullDrawer(api, params, _dimensions, viewMode);
  }
  if (active === 'modular_bin') {
    return buildModularBin(api, params, _dimensions);
  }
  if (active === 'compact_box') {
    return buildCompactBox(api, params, _dimensions);
  }
  if (active === 'mini_drawer') {
    return buildMiniDrawer(api, params, _dimensions, viewMode);
  }
  if (active === 'storage_tower') {
    const res = buildSkadisTowerParts(api, params, _dimensions, viewMode);
    return { primary: res.tower, secondary: res.boxes, lockPin: res.pivot };
  }
  return { primary: null, secondary: null, lockPin: null };
}
