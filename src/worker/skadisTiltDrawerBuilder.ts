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

  // Parametry osi zawiasu i bocznej prowadnicy łukowej (jak w oryginale MakerWorld)
  const backY = D / 2;
  const frontY = -D / 2;
  const pivotY = frontY + wall + 12;
  const pivotZ = 24;
  const sideFrontY = pivotY - 5;

  const rGuide = Math.max(16, Math.min(D * 0.42, (H - pivotZ) * 0.55));
  const guideAngle0 = (12 * Math.PI) / 180; // pozycja spoczynkowa (zamknięta)
  const maxGuideTilt = (48 * Math.PI) / 180; // maksymalny kąt otwarcia w prowadnicy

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

  // Boczne ramiona z półokrągłym gniazdem obrotowym na dole ORAZ łukową prowadnicą na środku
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
    const r1 = arm.translate([0, 0, -wall / 2]).rotate([90, 0, 0]).rotate([0, 0, 90]);
    arm.delete();
    const positioned = r1.translate([xPos, 0, 0]);
    r1.delete();

    // Dolne gniazdo obrotowe (otwarte od góry-przodu)
    const cradleCut = Manifold.cylinder(wall + 2, 4.4, 4.4, 24, true)
      .rotate([0, 90, 0])
      .translate([xPos, pivotY, pivotZ]);
    const openTop = Manifold.cube([wall + 2, 6.0, 7.0], true).translate([
      xPos,
      pivotY - 1.5,
      pivotZ + 3.5,
    ]);

    // Boczna prowadnica łukowa na wylot (ogranicznik wychyłu + prowadzenie wypustki)
    const slotR = 2.4;
    const slotSegs = 12;
    const slotCaps: Manifold[] = [];
    for (let i = 0; i <= slotSegs; i++) {
      const a = guideAngle0 + (i / slotSegs) * maxGuideTilt;
      const sy = pivotY + Math.cos(a) * rGuide;
      const sz = pivotZ + Math.sin(a) * rGuide;
      slotCaps.push(
        Manifold.cylinder(wall + 2, slotR, slotR, 14, true)
          .rotate([0, 90, 0])
          .translate([xPos, sy, sz])
      );
    }
    const arcSlot = Manifold.union(slotCaps);
    for (const s of slotCaps) s.delete();

    const cutUnion = Manifold.union([cradleCut, openTop, arcSlot]);
    cradleCut.delete();
    openTop.delete();
    arcSlot.delete();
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

  // Zbuduj profil boczny Y-Z z łukiem tylko do ~45° nad poziomem, dzięki czemu cała góra szufladki jest szeroko otwarta
  const arcSegs = 16;
  const maxArcAngle = Math.PI * 0.25; // +45°: tył jest otwarty od góry i nigdy nie zamyka wlotu
  const sideProfilePts: Vec2[] = [
    [drawerFrontY, frontBotZ],
    [localPivotY, frontBotZ],
  ];
  for (let i = 0; i <= arcSegs; i++) {
    const a = -Math.PI / 2 + (i / arcSegs) * (Math.PI / 2 + maxArcAngle);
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
    const a = -Math.PI / 2 + (i / arcSegs) * (Math.PI / 2 + maxArcAngle);
    const py = localPivotY + Math.cos(a) * innerR;
    const pz = Math.max(frontBotZ + wall, Math.min(frontTopZ + 4, localPivotZ + Math.sin(a) * innerR));
    innerProfilePts.push([py, pz]);
  }
  const endPy = localPivotY + Math.cos(maxArcAngle) * innerR;
  innerProfilePts.push([endPy, frontTopZ + 8]);
  innerProfilePts.push([drawerFrontY + wall, frontTopZ + 8]);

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

  // Trzpienie obrotowe po obu bokach szufladki + górne wypustki jadące w prowadnicy łukowej
  const pinR = 3.8;
  const pinLen = wall * 0.65 + clr;

  const pinL = Manifold.cylinder(pinLen + 1, pinR, pinR, 24, true)
    .rotate([0, 90, 0])
    .translate([-dW / 2 - pinLen / 2 + 0.5, localPivotY, localPivotZ]);
  const pinRMesh = Manifold.cylinder(pinLen + 1, pinR, pinR, 24, true)
    .rotate([0, 90, 0])
    .translate([dW / 2 + pinLen / 2 - 0.5, localPivotY, localPivotZ]);

  const guideY = localPivotY + Math.cos(guideAngle0) * rGuide;
  const guideZ = localPivotZ + Math.sin(guideAngle0) * rGuide;
  const guideR = 2.0;
  const guideLen = wall * 0.9 + clr;
  const guidePinL = Manifold.cylinder(guideLen + 1, guideR, guideR, 18, true)
    .rotate([0, 90, 0])
    .translate([-dW / 2 - guideLen / 2 + 0.5, guideY, guideZ]);
  const guidePinR = Manifold.cylinder(guideLen + 1, guideR, guideR, 18, true)
    .rotate([0, 90, 0])
    .translate([dW / 2 + guideLen / 2 - 0.5, guideY, guideZ]);

  // Przednia mała wypustka-uchwyt na górnej krawędzi frontu
  const frontTab = Manifold.cube([Math.min(dW * 0.35, 32), wall + 2.5, 4.0], true).translate([
    0,
    drawerFrontY - 1.0,
    frontTopZ - 2.0,
  ]);

  const drawerWithPins = Manifold.union([
    drawer,
    pinL,
    pinRMesh,
    guidePinL,
    guidePinR,
    frontTab,
  ]);
  drawer.delete();
  pinL.delete();
  pinRMesh.delete();
  guidePinL.delete();
  guidePinR.delete();
  frontTab.delete();
  drawer = drawerWithPins;

  // Brak osobnego pomarańczowego klina za modelem (haczyki SKÅDIS są bezpośrednio na plecach)
  const lockPin: Manifold | null = null;

  // === 4. POZYCJONOWANIE WG TRYBU WIDOKU ===
  if (viewMode === 'assembled') {
    const shiftY = pivotY - localPivotY;
    const shiftZ = pivotZ - localPivotZ;
    const placedDrawer = drawer.translate([0, shiftY, shiftZ]);
    drawer.delete();
    drawer = placedDrawer;
  } else if (viewMode === 'exploded') {
    // Uchylenie szufladki do przodu (-Y) wokół osi zawiasu o `tiltAngleDeg`
    const tilted = drawer
      .translate([0, -localPivotY, -localPivotZ])
      .rotate([cfg.tiltAngleDeg, 0, 0])
      .translate([0, pivotY, pivotZ]);
    drawer.delete();
    drawer = tilted;
  } else {
    // 'print': układ płaski obok siebie na Z = 0
    const placedHousing = housing.translate([-(W / 2 + 8), 0, 0]);
    housing.delete();
    housing = placedHousing;

    const placedDrawer = drawer.translate([dW / 2 + 8, 0, 0]);
    drawer.delete();
    drawer = placedDrawer;
  }

  return { housing, drawer, lockPin };
}
