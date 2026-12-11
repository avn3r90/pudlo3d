import type { CrossSection, Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { BoxParams, ComputedDimensions, ViewMode } from '../types/cad';

export interface SkadisAnchor {
  x: number;
  z: number;
}

/**
 * Wylicza pozycje zaczepów Skadis na tylnej ściance (+Y).
 * Kolumny główne rozstawione co `spacingX` (40 mm); jeśli wysokość pozwala,
 * opcjonalna kolumna pośrednia (co 20 mm) jest przesunięta o `spacingY / 2` (20 mm).
 */
export function computeSkadisAnchors(
  params: BoxParams,
  dimensions: ComputedDimensions
): SkadisAnchor[] {
  const { skadis, wallThickness, cornerRadius } = params;
  if (!skadis.enabled || params.shape !== 'rect') return [];

  const usableW = dimensions.outerWidth - 2 * Math.max(wallThickness, cornerRadius) - 12;
  const colStep = skadis.spacingX;
  const colCount = usableW >= colStep ? Math.floor(usableW / colStep) + 1 : 1;

  const xs: number[] = [];
  if (colCount === 1) {
    xs.push(0);
  } else {
    const totalSpan = (colCount - 1) * colStep;
    for (let i = 0; i < colCount; i++) {
      xs.push(-totalSpan / 2 + i * colStep);
    }
  }

  const topMargin = 8;
  const zTop = dimensions.outerHeight - topMargin;
  const minZ = params.bottomThickness + skadis.slotHeight + 4;

  const anchors: SkadisAnchor[] = [];
  for (let r = 0; r < skadis.rows; r++) {
    const z = zTop - r * skadis.spacingY;
    if (z >= minZ) {
      for (const x of xs) {
        anchors.push({ x, z });
      }
    }
  }

  // Dodatkowe przesunięte zaczepy co połowę rastra (20 mm) jeśli są min. 2 kolumny i jest miejsce w Z
  if (colCount >= 2 && colStep >= 30) {
    const midZ = zTop - skadis.spacingY / 2;
    if (midZ >= minZ) {
      for (let i = 0; i < xs.length - 1; i++) {
        anchors.push({ x: (xs[i] + xs[i + 1]) / 2, z: midZ });
      }
    }
  }

  return anchors;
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
 */
function buildSingleHookLShape(api: ManifoldToplevel, params: BoxParams): Manifold {
  const { CrossSection } = api;
  const { skadis } = params;
  const hookW = Math.max(2.6, skadis.slotWidth - 2 * skadis.clearance);
  const neckD = skadis.boardThickness + skadis.clearance;
  const armT = Math.min(4.2, Math.max(2.8, skadis.slotWidth * 0.78));
  const dropH = Math.max(6.0, skadis.slotHeight * 0.55);
  const tipD = 3.2;

  // Profil 2D: X = głębokość (+Y od ściany), Y = wysokość (Z, góra = 0)
  // Zawiera skos 45° od spodu przy ściance (x=0) dla łatwiejszego druku
  const pts: Vec2[] = [
    [-0.4, 0],
    [neckD + tipD, 0],
    [neckD + tipD, -(armT + dropH)],
    [neckD, -(armT + dropH)],
    [neckD, -armT],
    [armT, -armT],
    [-0.4, -(armT + armT)],
  ];

  const profile = new CrossSection([pts]);
  const raw = profile.extrude(hookW);
  profile.delete();

  // Obrót tak, aby X2D -> +Y, Y2D -> +Z, extrude(hookW) -> X wycentrowane na 0
  const centeredZ = raw.translate([0, 0, -hookW / 2]);
  raw.delete();

  // rotate([0, 90, 0]) -> (x, y, z) => (z, y, -x); lepiej rotate([90, 0, 90]):
  // Zastosujmy prostą sekwencję:
  // 1) rotate([90, 0, 0]) => (x2d, -z, y2d)
  // 2) rotate([0, 0, 90]) => (z, x2d, y2d) -> X = [-hookW/2..hookW/2], Y = x2d (głębokość), Z = y2d (wysokość)!
  const r1 = centeredZ.rotate([90, 0, 0]);
  const r2 = r1.rotate([0, 0, 90]);
  centeredZ.delete();
  r1.delete();
  return r2;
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
