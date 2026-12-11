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
 * Każda ścianka z jednej strony ma wypust jaskółczy ogon, a z drugiej gniazdo,
 * więc każda zaczepia się o następną, a dolne wypusty spinają się z dnem.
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

  // 1. Odcinamy dno z boxManifold (zachowuje ewentualny wzór/grawer na dnie!)
  const botSlab = Manifold.cube([W + 4, D + 4, bot], true).translate([0, 0, bot / 2]);
  let bottom = boxManifold.intersect(botSlab);
  botSlab.delete();

  // Wycinamy z boxManifold strefę ścian (z >= bot)
  const upperSlab = Manifold.cube([W + 4, D + 4, wallH + 4], true).translate([
    0,
    0,
    bot + (wallH + 4) / 2,
  ]);
  const upperWalls = boxManifold.intersect(upperSlab);
  upperSlab.delete();

  // 2. Wycinamy 4 ścianki w układzie wiatraczkowym (pinwheel) bez nakładania:
  // Przód (-Y): X in [-W/2 + wall, +W/2], Y in [-D/2 - 2, -D/2 + wall]
  const fCut = Manifold.cube([W - wall + 2, wall + 4, wallH + 4], false).translate([
    -W / 2 + wall,
    -D / 2 - 2,
    bot - 1,
  ]);
  let front = upperWalls.intersect(fCut);
  fCut.delete();

  // Prawa (+X): X in [W/2 - wall, W/2 + 2], Y in [-D/2 + wall, +D/2]
  const rCut = Manifold.cube([wall + 4, D - wall + 2, wallH + 4], false).translate([
    W / 2 - wall,
    -D / 2 + wall,
    bot - 1,
  ]);
  let right = upperWalls.intersect(rCut);
  rCut.delete();

  // Tył (+Y): X in [-W/2, +W/2 - wall], Y in [D/2 - wall, D/2 + 2]
  const bCut = Manifold.cube([W - wall + 2, wall + 4, wallH + 4], false).translate([
    -W / 2 - 2,
    D / 2 - wall,
    bot - 1,
  ]);
  let back = upperWalls.intersect(bCut);
  bCut.delete();

  // Lewa (-X): X in [-W/2 - 2, -W/2 + wall], Y in [-D/2, +D/2 - wall]
  const lCut = Manifold.cube([wall + 4, D - wall + 2, wallH + 4], false).translate([
    -W / 2 - 2,
    -D / 2 - 2,
    bot - 1,
  ]);
  let left = upperWalls.intersect(lCut);
  lCut.delete();

  upperWalls.delete();

  // 3. Złącza jaskółczy ogon w 4 narożnikach (każda ścianka z lewej ma wypust, z prawej gniazdo)
  const doveDepth = Math.min(wall * 0.55, 1.8);
  const neckW = Math.max(1.2, wall * 0.45);
  const headW = neckW + 1.0;
  const cornerH = Math.max(6, wallH - 3);
  const zCornerStart = bot + 1.5;

  // Profil 2D wypustu wzdłuż osi +X (od x=-0.2 do x=doveDepth), wycentrowany na y=0
  const malePts: Vec2[] = [
    [-0.2, -neckW / 2],
    [doveDepth, -headW / 2],
    [doveDepth, headW / 2],
    [-0.2, neckW / 2],
  ];
  const maleSec: CrossSection = new CrossSection([malePts]);
  const maleTabRaw = maleSec.extrude(cornerH);
  maleSec.delete();

  const femalePts: Vec2[] = [
    [-0.3, -(neckW / 2 + clr)],
    [doveDepth + clr, -(headW / 2 + clr)],
    [doveDepth + clr, headW / 2 + clr],
    [-0.3, neckW / 2 + clr],
  ];
  const femaleSec: CrossSection = new CrossSection([femalePts]);
  const femaleSlotRaw = femaleSec.extrude(cornerH + 2);
  femaleSec.delete();

  // Dodajemy wypust na jednym końcu i wycinamy gniazdo na drugim końcu każdej ścianki:
  // Przód: wypust na -X (wchodzi w Lewą), gniazdo na +X (przyjmuje Prawą)
  const fMale = maleTabRaw.rotate([0, 0, 180]).translate([-W / 2 + wall, -D / 2 + wall / 2, zCornerStart]);
  const fFemale = femaleSlotRaw.rotate([0, 0, 180]).translate([W / 2, -D / 2 + wall / 2, zCornerStart - 0.5]);
  // Poprawka pozycji gniazda na prawym końcu Przodu (x = W/2 - wall/2, wchodzi z +Y!)
  fFemale.delete();
  const fFemaleSlot = femaleSlotRaw
    .rotate([0, 0, -90])
    .translate([W / 2 - wall / 2, -D / 2 + wall, zCornerStart - 0.5]);
  const frontNext = front.add(fMale).subtract(fFemaleSlot);
  front.delete();
  front = frontNext;
  fMale.delete();
  fFemaleSlot.delete();

  // Prawa: wypust na -Y (wchodzi w Przód), gniazdo na +Y (przyjmuje Tył)
  const rMale = maleTabRaw.rotate([0, 0, -90]).translate([W / 2 - wall / 2, -D / 2 + wall, zCornerStart]);
  const rFemaleSlot = femaleSlotRaw
    .rotate([0, 0, 180])
    .translate([W / 2 - wall, D / 2 - wall / 2, zCornerStart - 0.5]);
  const rightNext = right.add(rMale).subtract(rFemaleSlot);
  right.delete();
  right = rightNext;
  rMale.delete();
  rFemaleSlot.delete();

  // Tył: wypust na +X (wchodzi w Prawą), gniazdo na -X (przyjmuje Lewą)
  const bMale = maleTabRaw.translate([W / 2 - wall, D / 2 - wall / 2, zCornerStart]);
  const bFemaleSlot = femaleSlotRaw
    .rotate([0, 0, 90])
    .translate([-W / 2 + wall / 2, D / 2 - wall, zCornerStart - 0.5]);
  const backNext = back.add(bMale).subtract(bFemaleSlot);
  back.delete();
  back = backNext;
  bMale.delete();
  bFemaleSlot.delete();

  // Lewa: wypust na +Y (wchodzi w Tył), gniazdo na -Y (przyjmuje Przód)
  const lMale = maleTabRaw.rotate([0, 0, 90]).translate([-W / 2 + wall / 2, D / 2 - wall, zCornerStart]);
  const lFemaleSlot = femaleSlotRaw
    .translate([-W / 2 + wall, -D / 2 + wall / 2, zCornerStart - 0.5]);
  const leftNext = left.add(lMale).subtract(lFemaleSlot);
  left.delete();
  left = leftNext;
  lMale.delete();
  lFemaleSlot.delete();

  maleTabRaw.delete();
  femaleSlotRaw.delete();

  // 4. Wypusty w dno (2 na każdą ściankę) + gniazda w dnie
  const pinW = Math.min(12, Math.max(5, Math.min(W, D) * 0.14));
  const addBottomPins = (
    wallPart: Manifold,
    positions: [number, number][],
    alongX: boolean
  ): Manifold => {
    const pins: Manifold[] = [];
    const slots: Manifold[] = [];
    for (const [px, py] of positions) {
      const sx = alongX ? pinW : wall * 0.7;
      const sy = alongX ? wall * 0.7 : pinW;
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
    const nextWall = wallPart.add(pUnion);
    const nextBot = bottom.subtract(sUnion);
    bottom.delete();
    bottom = nextBot;
    pUnion.delete();
    sUnion.delete();
    return nextWall;
  };

  const fbX = Math.max(10, (W - 2 * wall) * 0.28);
  const lrY = Math.max(10, (D - 2 * wall) * 0.28);

  const fWithPins = addBottomPins(front, [[-fbX, -D / 2 + wall / 2], [fbX, -D / 2 + wall / 2]], true);
  front.delete();
  front = fWithPins;

  const bWithPins = addBottomPins(back, [[-fbX, D / 2 - wall / 2], [fbX, D / 2 - wall / 2]], true);
  back.delete();
  back = bWithPins;

  const lWithPins = addBottomPins(left, [[-W / 2 + wall / 2, -lrY], [-W / 2 + wall / 2, lrY]], false);
  left.delete();
  left = lWithPins;

  const rWithPins = addBottomPins(right, [[W / 2 - wall / 2, -lrY], [W / 2 - wall / 2, lrY]], false);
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
    // Kładziemy wszystkie 4 ścianki płasko na stole (Z = 0) zewnętrzną stroną do góry (+Z)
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
