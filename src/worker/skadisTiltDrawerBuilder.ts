import type { CrossSection, Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { BoxParams, ComputedDimensions, ViewMode } from '../types/cad';
import { buildSingleHookLShape } from './skadisBuilder';
import { computeSkadisBackGrid } from '../utils/skadisLayout';

export interface SkadisTiltDrawerParts {
  housing: Manifold | null;
  drawer: Manifold | null;
  lockPin: Manifold | null;
}

/**
 * Buduje wierną parametryczną wersję „IKEA Skadis Tilt Drawer V2” (V2-1, V2-2, V2 fixing part):
 * - Otwarta rama z górnym daszkiem i bocznymi ramionami z okrągłymi gniazdami obrotowymi (bez pełnej podłogi),
 * - Szufladka ze ściętą tylną ścianką (mija daszek przy uchylaniu, nic nie przebija przez plecy),
 * - Szeroka listwa blokująca z dwoma kołkami na rozstaw haczyków SKÅDIS.
 */
export function buildSkadisTiltDrawerParts(
  api: ManifoldToplevel,
  params: BoxParams,
  _dimensions: ComputedDimensions,
  viewMode: ViewMode
): SkadisTiltDrawerParts {
  const cfg = params.skadisTiltDrawer;
  if (!cfg || !cfg.enabled) {
    return { housing: null, drawer: null, lockPin: null };
  }

  const { Manifold, CrossSection } = api;
  const W = Math.max(50, cfg.width);
  const D = Math.max(38, cfg.depth);
  const H = Math.max(48, cfg.height);
  const wall = Math.max(1.6, Math.min(4.0, cfg.wallThickness));
  const clr = Math.max(0.2, Math.min(1.0, cfg.clearance));

  // === 1. OTWARTA RAMA / OBUDOWA (V2-1.stl) ===
  // Profil boczny (Y-Z): plecy (+D/2), górny daszek do przodu (-D/2), otwarty dół i wycięte boki z gniazdem obrotowym
  const backY = D / 2;
  const frontY = -D / 2;
  const pivotY = frontY + wall + 12;
  const pivotZ = 24;
  const sideFrontY = pivotY - 5;

  // Plecy + górny daszek (bez zwisającego przedniego progu, żeby szufladka nie haczyła)
  const backPlate = Manifold.cube([W, wall, H - 14], true).translate([
    0,
    backY - wall / 2,
    14 + (H - 14) / 2,
  ]);
  const topHood = Manifold.cube([W, D, wall], true).translate([
    0,
    0,
    H - wall / 2,
  ]);

  // Boczne ramiona z półokrągłym gniazdem obrotowym na dole
  const buildSideArm = (xPos: number): Manifold => {
    // 2D profil w Y-Z: X2D = Y, Y2D = Z
    const armPts: Vec2[] = [
      [backY, H - wall],
      [sideFrontY, H - wall],
      [sideFrontY, pivotZ - 6],
      [pivotY + 6, pivotZ - 8],
      [backY, pivotZ + 4],
    ];
    const cs: CrossSection = new CrossSection([armPts]);
    const arm = cs.extrude(wall);
    cs.delete();
    // Obrót: X2D -> Y, Y2D -> Z, extrude(wall) -> X
    const r1 = arm.translate([0, 0, -wall / 2]).rotate([90, 0, 0]).rotate([0, 0, 90]);
    arm.delete();
    const positioned = r1.translate([xPos, 0, 0]);
    r1.delete();

    // Wycięcie gniazda obrotowego (otwarte od góry-przodu, żeby włożyć szufladkę)
    const cradleCut = Manifold.cylinder(wall + 2, 4.4, 4.4, 24, true)
      .rotate([0, 90, 0])
      .translate([xPos, pivotY, pivotZ]);
    const openTop = Manifold.cube([wall + 2, 6.0, 7.0], true).translate([
      xPos,
      pivotY - 1.5,
      pivotZ + 3.5,
    ]);
    const cutUnion = Manifold.union([cradleCut, openTop]);
    cradleCut.delete();
    openTop.delete();
    const res = positioned.subtract(cutUnion);
    positioned.delete();
    cutUnion.delete();
    return res;
  };

  const leftArm = buildSideArm(-W / 2 + wall / 2);
  const rightArm = buildSideArm(W / 2 - wall / 2);

  let housing = Manifold.union([backPlate, topHood, leftArm, rightArm]);
  backPlate.delete();
  topHood.delete();
  leftArm.delete();
  rightArm.delete();

  // Haczyki SKÅDIS na plecach (+Y = backY) wg dynamicznej siatki (rośnie z szerokością i wysokością!)
  const disabledHooks = params.skadisReady?.disabledHooks ?? [];
  const hookSlots = computeSkadisBackGrid(
    W,
    H,
    wall,
    14,
    params.skadis.spacingX,
    params.skadis.spacingY,
    params.skadis.slotHeight,
    disabledHooks
  ).filter((s) => s.enabled);

  if (hookSlots.length > 0) {
    const hooks: Manifold[] = hookSlots.map((s) =>
      buildSingleHookLShape(api, params).translate([s.x, backY, s.z])
    );
    const hooksUnion = hooks.length === 1 ? hooks[0] : Manifold.union(hooks);
    if (hooks.length > 1) {
      for (const h of hooks) h.delete();
    }
    const housingWithHooks = Manifold.union([housing, hooksUnion]);
    housing.delete();
    hooksUnion.delete();
    housing = housingWithHooks;
  }

  // Do listwy blokującej używamy górnego rzędu aktywnych haczyków
  const topRowHooks = hookSlots.filter((s) => s.row === 0);
  const hookXs = topRowHooks.length > 0 ? topRowHooks.map((s) => s.x) : [0];
  const hookZ = topRowHooks.length > 0 ? topRowHooks[0].z : H - 10;
  const span =
    hookXs.length > 1 ? Math.max(...hookXs) - Math.min(...hookXs) : 0;

  // === 2. SZUFLADKA UCHYLNA Z ŁUKOWYM PROFILEM BEZKOLIZYJNYM (V2-2.stl) ===
  const innerW = W - 2 * wall;
  const dW = innerW - 2 * clr;
  const dD = D - wall - clr - 2;
  const dH = H - wall - clr - 3;

  // Oś zawiasu w układzie szufladki odpowiada dokładnie (pivotY, pivotZ) w obudowie
  const drawerFrontY = -dD / 2;
  const localPivotY = drawerFrontY + 12;
  const localPivotZ = pivotZ - 4;

  // Promień bezkolizyjny wokół osi zawiasu: nie dotknie pleców (+Y) ani daszka (+Z) przy żadnym kącie obrotu
  const maxBackR = (backY - wall - clr) - pivotY;
  const maxTopR = (H - wall - clr) - pivotZ;
  const rArc = Math.max(20, Math.min(maxBackR, maxTopR) - 0.5);

  const frontTopZ = Math.min(dH, localPivotZ + maxTopR - 0.5);
  const frontBotZ = 0;

  // Zbuduj profil boczny Y-Z z łukiem od spodu-tyłu do góry-tyłu wokół (localPivotY, localPivotZ)
  const arcSegs = 20;
  const sideProfilePts: Vec2[] = [
    [drawerFrontY, frontBotZ],
    [localPivotY, frontBotZ],
  ];
  for (let i = 0; i <= arcSegs; i++) {
    const a = -Math.PI / 2 + (i / arcSegs) * Math.PI; // -90° (dół) -> +90° (góra) po stronie +Y
    const py = localPivotY + Math.cos(a) * rArc;
    const pz = Math.max(frontBotZ, Math.min(frontTopZ, localPivotZ + Math.sin(a) * rArc));
    sideProfilePts.push([py, pz]);
  }
  sideProfilePts.push([drawerFrontY, frontTopZ]);

  const outerCS = new CrossSection([sideProfilePts]);
  const outerRaw = outerCS.extrude(dW);
  outerCS.delete();
  const outerBody = outerRaw
    .translate([0, 0, -dW / 2])
    .rotate([90, 0, 0])
    .rotate([0, 0, 90]);
  outerRaw.delete();

  const innerR = Math.max(12, rArc - wall);
  const innerProfilePts: Vec2[] = [
    [drawerFrontY + wall, frontBotZ + wall],
    [localPivotY, frontBotZ + wall],
  ];
  for (let i = 0; i <= arcSegs; i++) {
    const a = -Math.PI / 2 + (i / arcSegs) * Math.PI;
    const py = localPivotY + Math.cos(a) * innerR;
    const pz = Math.max(frontBotZ + wall, Math.min(frontTopZ + 2, localPivotZ + Math.sin(a) * innerR));
    innerProfilePts.push([py, pz]);
  }
  innerProfilePts.push([drawerFrontY + wall, frontTopZ + 2]);

  const innerCS = new CrossSection([innerProfilePts]);
  const innerRaw = innerCS.extrude(dW - 2 * wall);
  innerCS.delete();
  const innerBody = innerRaw
    .translate([0, 0, -(dW - 2 * wall) / 2])
    .rotate([90, 0, 0])
    .rotate([0, 0, 90]);
  innerRaw.delete();

  // Wycięcie uchwytowe z przodu na górze
  const scoopW = Math.min(dW * 0.45, 36);
  const scoop = Manifold.cube([scoopW, wall + 4, 11], true).translate([
    0,
    drawerFrontY + wall / 2,
    frontTopZ - 4.5,
  ]);

  const cuts = Manifold.union([innerBody, scoop]);
  innerBody.delete();
  scoop.delete();
  let drawer = outerBody.subtract(cuts);
  outerBody.delete();
  cuts.delete();

  // Trzpienie obrotowe po obu bokach szufladki (dopasowane do gniazda w ramie)
  const pinR = 3.8;
  const pinLen = wall * 0.65 + clr;

  const pinL = Manifold.cylinder(pinLen + 1, pinR, pinR, 24, true)
    .rotate([0, 90, 0])
    .translate([-dW / 2 - pinLen / 2 + 0.5, localPivotY, localPivotZ]);
  const pinRMesh = Manifold.cylinder(pinLen + 1, pinR, pinR, 24, true)
    .rotate([0, 90, 0])
    .translate([dW / 2 + pinLen / 2 - 0.5, localPivotY, localPivotZ]);

  const drawerWithPins = Manifold.union([drawer, pinL, pinRMesh]);
  drawer.delete();
  pinL.delete();
  pinRMesh.delete();
  drawer = drawerWithPins;

  // === 3. SZEROKA LISTWA BLOKUJĄCA SKÅDIS (V2 fixing part.stl) ===
  let lockPin: Manifold | null = null;
  if (cfg.includeLockPin) {
    const pinW = Math.max(2.6, params.skadis.slotWidth - 2 * params.skadis.clearance);
    const pinD = Math.max(3.0, params.skadis.boardThickness) + 4.8;
    const barW = span >= 40 ? span + pinW + 4 : 24;
    const bar = Manifold.cube([barW, 2.2, 6.0], true).translate([0, -1.1, 3.0]);
    const pins: Manifold[] = [bar];
    for (const hx of hookXs) {
      pins.push(
        Manifold.cube([pinW, pinD, 5.8], true).translate([hx, pinD / 2 - 0.1, 2.9])
      );
    }
    lockPin = Manifold.union(pins);
    for (const p of pins) p.delete();
  }

  // === 4. POZYCJONOWANIE WG TRYBU WIDOKU ===
  if (viewMode === 'assembled') {
    const shiftY = pivotY - localPivotY;
    const shiftZ = pivotZ - localPivotZ;
    const placedDrawer = drawer.translate([0, shiftY, shiftZ]);
    drawer.delete();
    drawer = placedDrawer;
    if (lockPin) {
      const placedPin = lockPin.translate([0, backY + 2.2, hookZ - 20]);
      lockPin.delete();
      lockPin = placedPin;
    }
  } else if (viewMode === 'exploded') {
    // Uchylenie szufladki do przodu (-Y) wokół osi zawiasu o `tiltAngleDeg`
    const tilted = drawer
      .translate([0, -localPivotY, -localPivotZ])
      .rotate([cfg.tiltAngleDeg, 0, 0])
      .translate([0, pivotY, pivotZ]);
    drawer.delete();
    drawer = tilted;
    if (lockPin) {
      const placedPin = lockPin.translate([0, backY + 18, hookZ - 14]);
      lockPin.delete();
      lockPin = placedPin;
    }
  } else {
    // 'print': układ płaski obok siebie na Z = 0
    const placedHousing = housing.translate([-(W / 2 + 8), 0, 0]);
    housing.delete();
    housing = placedHousing;

    const placedDrawer = drawer.translate([dW / 2 + 8, 0, 0]);
    drawer.delete();
    drawer = placedDrawer;

    if (lockPin) {
      const placedPin = lockPin.translate([0, -(D / 2 + 16), 0]);
      lockPin.delete();
      lockPin = placedPin;
    }
  }

  return { housing, drawer, lockPin };
}
