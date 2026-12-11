import type { CrossSection, Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { BoxParams, ComputedDimensions, ViewMode } from '../types/cad';

export interface Split5Result {
  bottom: Manifold;
  front: Manifold;
  back: Manifold;
  left: Manifold;
  right: Manifold;
}

/**
 * Tworzy symetryczne pudełko z 5 płaskich części (Dno + 4 Ścianki) łączonych wiatraczkowo:
 * - Pogrubione wewnętrzne słupki narożne zwiększają wytrzymałość złącza.
 * - Do wyboru złącze w kształcie litery T (T-slot) lub Jaskółczy ogon.
 * - Dolne wypusty spinają ścianki z dnem.
 */
export function buildSplit5Parts(
  api: ManifoldToplevel,
  boxManifold: Manifold,
  params: BoxParams,
  dimensions: ComputedDimensions,
  viewMode: ViewMode
): Split5Result {
  const { CrossSection, Manifold } = api;
  const W = dimensions.outerWidth;
  const D = dimensions.outerDepth;
  const H = dimensions.outerHeight;
  const wall = params.wallThickness;
  const bot = params.bottomThickness;
  const clr = Math.max(0.05, params.split5Clearance);
  const wallH = H - bot;

  // Wzmocniona strefa narożna (od wewnątrz), aby złącze T / jaskółczy ogon było większe i mocniejsze
  const cornerExtra = 2.0;
  const cornerW = wall + cornerExtra;

  // 1. Odcinamy dno z boxManifold
  const botSlab = Manifold.cube([W + 4, D + 4, bot], true).translate([0, 0, bot / 2]);
  let bottom = boxManifold.intersect(botSlab);
  botSlab.delete();

  // Wycinamy z boxManifold strefę ścian (z >= bot) i dodajemy pogrubione słupki w 4 narożnikach
  const upperSlab = Manifold.cube([W + 4, D + 4, wallH + 4], true).translate([
    0,
    0,
    bot + (wallH + 4) / 2,
  ]);
  let upperWalls = boxManifold.intersect(upperSlab);
  upperSlab.delete();

  const postSize = cornerW;
  const posts = [
    Manifold.cube([postSize, postSize, wallH], false).translate([-W / 2, -D / 2, bot]),
    Manifold.cube([postSize, postSize, wallH], false).translate([W / 2 - postSize, -D / 2, bot]),
    Manifold.cube([postSize, postSize, wallH], false).translate([W / 2 - postSize, D / 2 - postSize, bot]),
    Manifold.cube([postSize, postSize, wallH], false).translate([-W / 2, D / 2 - postSize, bot]),
  ];
  const postsUnion = Manifold.union(posts);
  for (const p of posts) p.delete();
  const reinforcedWalls = upperWalls.add(postsUnion);
  upperWalls.delete();
  postsUnion.delete();
  upperWalls = reinforcedWalls;

  // 2. Wycinamy 4 ścianki w układzie wiatraczkowym (pinwheel) bez nakładania
  // Strefa przycięcia obejmuje pogrubiony narożnik (cornerW) w kierunku w głąb pudełka
  const fCut = Manifold.cube([W - cornerW + 2, cornerW + 4, wallH + 4], false).translate([
    -W / 2 + cornerW,
    -D / 2 - 2,
    bot - 1,
  ]);
  let front = upperWalls.intersect(fCut);
  fCut.delete();

  const rCut = Manifold.cube([cornerW + 4, D - cornerW + 2, wallH + 4], false).translate([
    W / 2 - cornerW,
    -D / 2 + cornerW,
    bot - 1,
  ]);
  let right = upperWalls.intersect(rCut);
  rCut.delete();

  const bCut = Manifold.cube([W - cornerW + 2, cornerW + 4, wallH + 4], false).translate([
    -W / 2 - 2,
    D / 2 - cornerW,
    bot - 1,
  ]);
  let back = upperWalls.intersect(bCut);
  bCut.delete();

  const lCut = Manifold.cube([cornerW + 4, D - cornerW + 2, wallH + 4], false).translate([
    -W / 2 - 2,
    -D / 2 - 2,
    bot - 1,
  ]);
  let left = upperWalls.intersect(lCut);
  lCut.delete();

  upperWalls.delete();

  // 3. Większe, solidne złącza w 4 narożnikach (T-slot lub Jaskółczy ogon)
  const jointDepth = Math.min(cornerW * 0.62, 2.6);
  const neckDepth = jointDepth * 0.48;
  const neckW = Math.max(1.5, cornerW * 0.36);
  const headW = Math.max(neckW + 1.4, cornerW * 0.68);
  const cornerH = Math.max(6, wallH - 2.4);
  const zCornerStart = bot + 1.2;

  const makeJointSection = (isFemale: boolean): CrossSection => {
    const c = isFemale ? clr : 0;
    const xStart = isFemale ? -0.35 : -0.25;
    if (params.split5JointType === 'tslot') {
      // Przekrój litery T (wąska szyjka + szeroka poprzeczka T)
      const pts: Vec2[] = [
        [xStart, -(neckW / 2 + c)],
        [neckDepth - c, -(neckW / 2 + c)],
        [neckDepth - c, -(headW / 2 + c)],
        [jointDepth + c, -(headW / 2 + c)],
        [jointDepth + c, headW / 2 + c],
        [neckDepth - c, headW / 2 + c],
        [neckDepth - c, neckW / 2 + c],
        [xStart, neckW / 2 + c],
      ];
      return new CrossSection([pts]);
    }
    // Jaskółczy ogon (trapez)
    const pts: Vec2[] = [
      [xStart, -(neckW / 2 + c)],
      [jointDepth + c, -(headW / 2 + c)],
      [jointDepth + c, headW / 2 + c],
      [xStart, neckW / 2 + c],
    ];
    return new CrossSection([pts]);
  };

  const maleSec = makeJointSection(false);
  const maleTabRaw = maleSec.extrude(cornerH);
  maleSec.delete();

  const femaleSec = makeJointSection(true);
  const femaleSlotRaw = femaleSec.extrude(cornerH + 2);
  femaleSec.delete();

  const midCorner = cornerW / 2;

  // Przód: wypust na -X (wchodzi w Lewą), gniazdo na +X (przyjmuje Prawą)
  const fMale = maleTabRaw
    .rotate([0, 0, 180])
    .translate([-W / 2 + cornerW, -D / 2 + midCorner, zCornerStart]);
  const fFemaleSlot = femaleSlotRaw
    .rotate([0, 0, -90])
    .translate([W / 2 - midCorner, -D / 2 + cornerW, zCornerStart - 0.5]);
  const frontNext = front.add(fMale).subtract(fFemaleSlot);
  front.delete();
  front = frontNext;
  fMale.delete();
  fFemaleSlot.delete();

  // Prawa: wypust na -Y (wchodzi w Przód), gniazdo na +Y (przyjmuje Tył)
  const rMale = maleTabRaw
    .rotate([0, 0, -90])
    .translate([W / 2 - midCorner, -D / 2 + cornerW, zCornerStart]);
  const rFemaleSlot = femaleSlotRaw
    .rotate([0, 0, 180])
    .translate([W / 2 - cornerW, D / 2 - midCorner, zCornerStart - 0.5]);
  const rightNext = right.add(rMale).subtract(rFemaleSlot);
  right.delete();
  right = rightNext;
  rMale.delete();
  rFemaleSlot.delete();

  // Tył: wypust na +X (wchodzi w Prawą), gniazdo na -X (przyjmuje Lewą)
  const bMale = maleTabRaw.translate([W / 2 - cornerW, D / 2 - midCorner, zCornerStart]);
  const bFemaleSlot = femaleSlotRaw
    .rotate([0, 0, 90])
    .translate([-W / 2 + midCorner, D / 2 - cornerW, zCornerStart - 0.5]);
  const backNext = back.add(bMale).subtract(bFemaleSlot);
  back.delete();
  back = backNext;
  bMale.delete();
  bFemaleSlot.delete();

  // Lewa: wypust na +Y (wchodzi w Tył), gniazdo na -Y (przyjmuje Przód)
  const lMale = maleTabRaw
    .rotate([0, 0, 90])
    .translate([-W / 2 + midCorner, D / 2 - cornerW, zCornerStart]);
  const lFemaleSlot = femaleSlotRaw.translate([-W / 2 + cornerW, -D / 2 + midCorner, zCornerStart - 0.5]);
  const leftNext = left.add(lMale).subtract(lFemaleSlot);
  left.delete();
  left = leftNext;
  lMale.delete();
  lFemaleSlot.delete();

  maleTabRaw.delete();
  femaleSlotRaw.delete();

  // 4. Wzmocniona dolna stopka od wewnątrz + cofnięte wypusty w dno (min. 2,2 mm litego brzegu dna!)
  const footDepth = Math.max(wall + 2.8, 4.8);
  const footH = 3.2;
  const pinThick = 2.0;
  const edgeOffset = 2.4 + pinThick / 2; // środek gniazda min. 3,4 mm od zewnętrznej krawędzi dna
  const pinW = Math.min(14, Math.max(6, Math.min(W, D) * 0.16));

  const addBottomFootAndPins = (
    wallPart: Manifold,
    footCenterX: number,
    footCenterY: number,
    footLen: number,
    pinPositions: [number, number][],
    alongX: boolean
  ): Manifold => {
    const footSx = alongX ? footLen : footDepth;
    const footSy = alongX ? footDepth : footLen;
    const foot = Manifold.cube([footSx, footSy, footH], true).translate([
      footCenterX,
      footCenterY,
      bot + footH / 2,
    ]);

    const pins: Manifold[] = [];
    const slots: Manifold[] = [];
    for (const [px, py] of pinPositions) {
      const sx = alongX ? pinW : pinThick;
      const sy = alongX ? pinThick : pinW;
      pins.push(
        Manifold.cube([sx, sy, bot + 0.3], true).translate([px, py, bot / 2 + 0.15])
      );
      slots.push(
        Manifold.cube([sx + 2 * clr, sy + 2 * clr, bot + 0.6], true).translate([px, py, bot / 2])
      );
    }
    const pUnion = pins.length === 1 ? pins[0] : Manifold.union(pins);
    const sUnion = slots.length === 1 ? slots[0] : Manifold.union(slots);
    if (pins.length > 1) {
      for (const p of pins) p.delete();
      for (const s of slots) s.delete();
    }
    const nextWall = Manifold.union([wallPart, foot, pUnion]);
    const nextBot = bottom.subtract(sUnion);
    bottom.delete();
    bottom = nextBot;
    foot.delete();
    pUnion.delete();
    sUnion.delete();
    return nextWall;
  };

  const fbSpan = Math.max(10, W - 2 * cornerW - 1);
  const lrSpan = Math.max(10, D - 2 * cornerW - 1);
  const fbX = Math.max(8, (W - 2 * cornerW) * 0.28);
  const lrY = Math.max(8, (D - 2 * cornerW) * 0.28);

  const fWithPins = addBottomFootAndPins(
    front,
    0,
    -D / 2 + footDepth / 2,
    fbSpan,
    [
      [-fbX, -D / 2 + edgeOffset],
      [fbX, -D / 2 + edgeOffset],
    ],
    true
  );
  front.delete();
  front = fWithPins;

  const bWithPins = addBottomFootAndPins(
    back,
    0,
    D / 2 - footDepth / 2,
    fbSpan,
    [
      [-fbX, D / 2 - edgeOffset],
      [fbX, D / 2 - edgeOffset],
    ],
    true
  );
  back.delete();
  back = bWithPins;

  const lWithPins = addBottomFootAndPins(
    left,
    -W / 2 + footDepth / 2,
    0,
    lrSpan,
    [
      [-W / 2 + edgeOffset, -lrY],
      [-W / 2 + edgeOffset, lrY],
    ],
    false
  );
  left.delete();
  left = lWithPins;

  const rWithPins = addBottomFootAndPins(
    right,
    W / 2 - footDepth / 2,
    0,
    lrSpan,
    [
      [W / 2 - edgeOffset, -lrY],
      [W / 2 - edgeOffset, lrY],
    ],
    false
  );
  right.delete();
  right = rWithPins;

  // 5. Pozycjonowanie wg viewMode
  const placeFlatOnBed = (m: Manifold, targetX: number, targetY: number): Manifold => {
    const bb = m.boundingBox();
    const cx = (bb.min[0] + bb.max[0]) / 2;
    const cy = (bb.min[1] + bb.max[1]) / 2;
    const minZ = bb.min[2];
    return m.translate([targetX - cx, targetY - cy, -minZ]);
  };

  if (viewMode === 'exploded') {
    const fExp = front.translate([0, -14, 14]);
    const bExp = back.translate([0, 14, 14]);
    const lExp = left.translate([-14, 0, 14]);
    const rExp = right.translate([14, 0, 14]);
    front.delete();
    back.delete();
    left.delete();
    right.delete();
    front = fExp;
    back = bExp;
    left = lExp;
    right = rExp;
  } else if (viewMode === 'print') {
    const gap = 14;
    const fFlatRaw = front.rotate([90, 0, 0]);
    const fFlat = placeFlatOnBed(fFlatRaw, 0, -(D / 2 + H / 2 + gap));
    fFlatRaw.delete();
    front.delete();
    front = fFlat;

    const bFlatRaw = back.rotate([-90, 0, 0]);
    const bFlat = placeFlatOnBed(bFlatRaw, 0, D / 2 + H / 2 + gap);
    bFlatRaw.delete();
    back.delete();
    back = bFlat;

    const lFlatRaw = left.rotate([0, -90, 0]);
    const lFlat = placeFlatOnBed(lFlatRaw, -(W / 2 + H / 2 + gap), 0);
    lFlatRaw.delete();
    left.delete();
    left = lFlat;

    const rFlatRaw = right.rotate([0, 90, 0]);
    const rFlat = placeFlatOnBed(rFlatRaw, W / 2 + H / 2 + gap, 0);
    rFlatRaw.delete();
    right.delete();
    right = rFlat;
  }

  return { bottom, front, back, left, right };
}
