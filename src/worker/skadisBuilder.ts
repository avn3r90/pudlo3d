import type { CrossSection, Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { BoxParams, ComputedDimensions, ViewMode } from '../types/cad';
import { computeSkadisGridSlots } from '../utils/skadisLayout';

export interface SkadisAnchor {
  x: number;
  z: number;
}

/**
 * Zwraca aktywne pozycje zaczepów Skadis (pomija wyłączone przez użytkownika).
 */
export function computeSkadisAnchors(
  params: BoxParams,
  dimensions: ComputedDimensions
): SkadisAnchor[] {
  return computeSkadisGridSlots(params, dimensions)
    .filter((s) => s.enabled)
    .map((s) => ({ x: s.x, z: s.z }));
}

/**
 * Maskuje strefy zaczepów Skadis na tylnej ściance, aby wzory nigdy ich nie przecinały.
 */
export function maskSkadisZones2D(
  api: ManifoldToplevel,
  region: CrossSection,
  anchors: SkadisAnchor[],
  params: BoxParams
): CrossSection {
  if (anchors.length === 0) return region;
  const { CrossSection } = api;
  const { skadis, patternRibWidth } = params;
  const padW = skadis.mountMode === 'slide_in' ? skadis.slotWidth + 10 : skadis.slotWidth + 4;
  const padH = skadis.mountMode === 'slide_in' ? 22 : skadis.slotHeight + 4;

  const masks: CrossSection[] = anchors.map((a) =>
    CrossSection.square([padW + 2 * patternRibWidth, padH + 2 * patternRibWidth], true).translate([
      a.x,
      a.z - padH * 0.25,
    ])
  );

  const combined = CrossSection.union(masks);
  for (const m of masks) m.delete();
  const res = region.subtract(combined);
  combined.delete();
  region.delete();
  return res;
}

/**
 * Tworzy profil 2D haka Skadis (w płaszczyźnie bocznej Y-Z), następnie ekstruduje na szerokość `hookW`.
 * Wymiary bazowe skalibrowane na podstawie referencyjnego STL (V2-1.stl):
 * - szerokość haka: 4.60 mm (przy otworze 5.0 mm i luzie 0.2 mm)
 * - głębokość szyjki (grubość płyty): 5.00 mm
 * - grubość tylnego ramienia haka: 4.80 mm (łączny wysięg od ściany: 9.80 mm)
 * - wysokość szyjki: 6.30 mm, całkowita wysokość zaczepu za płytą: 11.60 mm (z fazą 45° od spodu do druku bez podpór)
 */
export function buildSingleHookLShape(api: ManifoldToplevel, params: BoxParams): Manifold {
  const { CrossSection } = api;
  const { skadis } = params;
  const hookW = Math.max(2.6, skadis.slotWidth - 2 * skadis.clearance);
  const neckD = Math.max(3.0, skadis.boardThickness);
  const tipD = 4.8;
  const neckH = Math.max(4.5, Math.min(7.5, 6.3 - skadis.clearance * 0.5));
  const dropH = Math.max(5.0, skadis.slotHeight * 0.36);
  const tipChamfer = Math.min(1.2, tipD * 0.4, dropH * 0.4);

  // Profil 2D: X = głębokość (+Y od ściany), Y = wysokość (Z, góra szyjki = 0)
  // Czysty kanał 90° na płytę SKÅDIS (bez wewnętrznego skosu) + lekka faza na zewnętrznej końcówce
  const pts: Vec2[] = [
    [-0.4, 0],
    [neckD + tipD, 0],
    [neckD + tipD, -(neckH + dropH - tipChamfer)],
    [neckD + tipD - tipChamfer, -(neckH + dropH)],
    [neckD, -(neckH + dropH)],
    [neckD, -neckH],
    [-0.4, -neckH],
  ];
  // Kolejność CCW wymagana przez Manifold/Clipper2
  pts.reverse();

  const profile = new CrossSection([pts]);
  const raw = profile.extrude(hookW);
  profile.delete();

  // Obrót tak, aby X2D -> +Y, Y2D -> +Z, extrude(hookW) -> X wycentrowane na 0
  const centeredZ = raw.translate([0, 0, -hookW / 2]);
  raw.delete();

  const r1 = centeredZ.rotate([90, 0, 0]);
  const r2 = r1.rotate([0, 0, 90]);
  centeredZ.delete();
  r1.delete();
  return r2;
}

/**
 * Klin / kołek blokujący SKÅDIS (na wzór V2 fixing part.stl) — wsuwany w otwór obok/nad hakiem,
 * aby obudowa nie wypinała się przy podnoszeniu szufladki.
 */
export function buildSkadisLockPin(api: ManifoldToplevel, params: BoxParams): Manifold {
  const { Manifold } = api;
  const { skadis } = params;
  const pinW = Math.max(2.6, skadis.slotWidth - 2 * skadis.clearance);
  const pinD = Math.max(3.0, skadis.boardThickness) + 4.8;
  const pinH = 6.2;
  const headW = pinW + 4.0;
  const headD = 2.4;
  const headH = 12.0;

  const pin = Manifold.cube([pinW, pinD, pinH], true).translate([0, pinD / 2, pinH / 2]);
  const head = Manifold.cube([headW, headD, headH], true).translate([0, -headD / 2, headH / 2]);
  const res = Manifold.union([pin, head]);
  pin.delete();
  head.delete();
  return res;
}

/**
 * Dolny kołek zatrzaskowy (anti-lift) — wchodzi w otwór SKÅDIS 40 mm poniżej haczyków
 * i ma mały ząbek oporowy na końcu, który utrudnia przypadkowe uniesienie i wypięcie modelu.
 */
export function buildSkadisAntiLiftPin(api: ManifoldToplevel, params: BoxParams): Manifold {
  const { CrossSection } = api;
  const { skadis } = params;
  const pinW = Math.max(2.6, skadis.slotWidth - 2 * skadis.clearance);
  const boardD = Math.max(3.0, skadis.boardThickness);
  const pinH = 5.4;
  const bump = 0.55;

  // Profil 2D w Y-Z (już w kolejności CCW): X2D = głębokość (+Y od ściany), Y2D = wysokość (Z)
  const pts: Vec2[] = [
    [-0.4, 0],
    [boardD + 1.8, 0],
    [boardD + 1.8, pinH * 0.55],
    [boardD + 0.6, pinH + bump],
    [boardD, pinH],
    [-0.4, pinH],
  ];
  const cs = new CrossSection([pts]);
  const raw = cs.extrude(pinW);
  cs.delete();

  const centered = raw.translate([0, 0, -pinW / 2]);
  raw.delete();
  const r1 = centered.rotate([90, 0, 0]).rotate([0, 0, 90]);
  centered.delete();
  return r1;
}

/**
 * Jeśli w górnym rzędzie jest tylko 1 hak (wąskie pudełko), dodaje w niższym rzędzie (-20 mm)
 * skośne wsporniki w przesuniętych otworach SKÅDIS (±20 mm w bok), aby pudełko nie kołysało się na boki.
 */
export function buildStaggeredSupportPegs(
  api: ManifoldToplevel,
  params: BoxParams,
  anchors: SkadisAnchor[],
  width: number,
  bottomThickness: number,
  backY: number
): Manifold[] {
  if (params.skadis.staggeredSupport === false || anchors.length !== 1) {
    return [];
  }
  const top = anchors[0];
  // Gniazdo SKÅDIS w niższym rzędzie ma środek 20 mm poniżej górnego otworu,
  // a przy wkładaniu górnego haka pudełko trzeba unieść o ~5,4 mm (dropH).
  // Osadzenie spodu kołka na -24 mm daje ~1,5 mm luzu pod górną krawędzią dolnego otworu podczas wpinania.
  const supportZ = top.z - 24;
  if (supportZ < bottomThickness + 4) {
    return [];
  }
  const halfLimit = width / 2 - 2.4;
  const xs = [-20, 20].filter((x) => Math.abs(top.x + x) <= halfLimit);
  if (xs.length === 0) return [];

  const pin = buildSkadisAntiLiftPin(api, params);
  const pegs = xs.map((dx) => pin.translate([top.x + dx, backY, supportZ]));
  pin.delete();
  return pegs;
}

export function buildSkadisParts(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions,
  anchors: SkadisAnchor[],
  viewMode: ViewMode
): {
  boxAdd: Manifold | null;
  clipsPart: Manifold | null;
} {
  const { CrossSection, Manifold } = api;
  if (anchors.length === 0) return { boxAdd: null, clipsPart: null };

  const backY = dimensions.outerDepth / 2;

  if (params.skadis.mountMode === 'integrated') {
    const singleHook = buildSingleHookLShape(api, params);
    const placed: Manifold[] = anchors.map((a) => singleHook.translate([a.x, backY, a.z]));
    singleHook.delete();
    const extraPegs = buildStaggeredSupportPegs(
      api,
      params,
      anchors,
      dimensions.outerWidth,
      params.bottomThickness,
      backY
    );
    placed.push(...extraPegs);
    const combined = placed.length === 1 ? placed[0] : Manifold.union(placed);
    if (placed.length > 1) {
      for (const p of placed) p.delete();
    }
    return { boxAdd: combined, clipsPart: null };
  }

  // Tryb 'slide_in': gniazda jaskółczy ogon na tylnej ściance + osobne klipsy leżące płasko na stole
  const { skadis } = params;
  const hookW = Math.max(2.6, skadis.slotWidth - 2 * skadis.clearance);
  const dovetailH = 14;
  const socketDepth = 3.6;
  const socketW = hookW + 8;

  // Przekrój 2D gniazda w płaszczyźnie X-Y (szerokość X, głębokość Y od 0 do socketDepth)
  // Wewnątrz wycięty jaskółczy ogon: na wlocie (Y=socketDepth) węższy (hookW), przy ścianie szerszy (hookW + 2.2)
  const clr = skadis.clearance;
  const innerSlotW = hookW + 2.2 + 2 * clr;
  const outerSlotW = hookW + 2 * clr;

  const socketOuter = CrossSection.square([socketW, socketDepth + 0.4], false).translate([
    -socketW / 2,
    -0.4,
  ]);
  const dovetailPts: Vec2[] = [
    [-innerSlotW / 2, 0.8],
    [innerSlotW / 2, 0.8],
    [outerSlotW / 2, socketDepth + 0.2],
    [-outerSlotW / 2, socketDepth + 0.2],
  ];
  const dovetailCut = new CrossSection([dovetailPts]);
  const socket2d = socketOuter.subtract(dovetailCut);
  socketOuter.delete();
  dovetailCut.delete();

  const singleSocket = socket2d.extrude(dovetailH);
  socket2d.delete();

  const placedSockets: Manifold[] = anchors.map((a) =>
    singleSocket.translate([a.x, backY, a.z - dovetailH + 2])
  );
  singleSocket.delete();

  const socketsCombined =
    placedSockets.length === 1 ? placedSockets[0] : Manifold.union(placedSockets);
  if (placedSockets.length > 1) {
    for (const s of placedSockets) s.delete();
  }

  // Budowanie wsuwanego klipsa (jaskółczy ogon + hak L)
  const plugPts: Vec2[] = [
    [- (hookW + 2.2) / 2, 0.9],
    [(hookW + 2.2) / 2, 0.9],
    [hookW / 2, socketDepth + 0.2],
    [-hookW / 2, socketDepth + 0.2],
  ];
  const plug2d = new CrossSection([plugPts]);
  const plug = plug2d.extrude(dovetailH - 0.6);
  plug2d.delete();

  const hook = buildSingleHookLShape(api, params);
  const hookMoved = hook.translate([0, socketDepth, dovetailH - 2.6]);
  hook.delete();

  const singleClip = plug.add(hookMoved);
  plug.delete();
  hookMoved.delete();

  if (viewMode === 'print') {
    // W pozycji do druku obracamy klips na bok (oś X -> Z), tak aby leżał płasko na Z = 0 (ZERO podpór!)
    const flatStep = singleClip.rotate([0, 90, 0]);
    const bb = flatStep.boundingBox();
    const flatClip = flatStep.translate([-bb.min[0], -bb.min[1], -bb.min[2]]);
    flatStep.delete();
    singleClip.delete();

    const clipSizeX = flatClip.boundingBox().max[0] - flatClip.boundingBox().min[0];
    const clipSizeY = flatClip.boundingBox().max[1] - flatClip.boundingBox().min[1];

    const startX =
      dimensions.outerWidth / 2 +
      (params.lidType !== 'none' ? dimensions.lidOuterWidth + 30 : 18);

    const flatClips: Manifold[] = anchors.map((_, idx) => {
      const col = Math.floor(idx / 3);
      const row = idx % 3;
      return flatClip.translate([
        startX + col * (clipSizeX + 8),
        -dimensions.outerDepth / 2 + row * (clipSizeY + 8),
        0,
      ]);
    });
    flatClip.delete();

    const clipsCombined = flatClips.length === 1 ? flatClips[0] : Manifold.union(flatClips);
    if (flatClips.length > 1) {
      for (const c of flatClips) c.delete();
    }

    return { boxAdd: socketsCombined, clipsPart: clipsCombined };
  }

  // W podglądzie 'assembled' / 'exploded' pokazujemy klipsy w gniazdach (lub lekko wysunięte do góry w exploded)
  const zLift = viewMode === 'exploded' ? 22 : 0;
  const placedClips: Manifold[] = anchors.map((a) =>
    singleClip.translate([a.x, backY, a.z - dovetailH + 2 + zLift])
  );
  singleClip.delete();

  const clipsCombined = placedClips.length === 1 ? placedClips[0] : Manifold.union(placedClips);
  if (placedClips.length > 1) {
    for (const c of placedClips) c.delete();
  }

  return { boxAdd: socketsCombined, clipsPart: clipsCombined };
}
