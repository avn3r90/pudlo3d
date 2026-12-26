import type { CrossSection, Manifold, ManifoldToplevel } from 'manifold-3d';
import type { BoxParams, ComputedDimensions, WorkerRequest } from '../types/cad';

/**
 * Aplikuje grawerowanie napisu / ikony na wybranej ściance korpusu lub dna.
 */
export function applyBodyTextEngrave(
  api: ManifoldToplevel,
  boxManifold: Manifold,
  params: BoxParams,
  dimensions: ComputedDimensions,
  effectiveRadius: number,
  textVector?: WorkerRequest['textVector']
): { box: Manifold; lidTextPending: boolean } {
  if (
    !params.textEngrave.enabled ||
    !textVector ||
    textVector.polygons.length === 0
  ) {
    return { box: boxManifold, lidTextPending: false };
  }

  const te = params.textEngrave;
  if (te.face === 'lid') {
    return { box: boxManifold, lidTextPending: true };
  }

  if (params.shape !== 'rect' && te.face !== 'bottom') {
    return { box: boxManifold, lidTextPending: false };
  }

  const { CrossSection } = api;
  const { wallThickness, bottomThickness, lidType, lidThickness, lidLipWidth, lidClearance, lidSkirtHeight } = params;
  const { outerWidth, outerDepth, outerHeight, innerWidth, innerDepth } = dimensions;

  let text2d = new CrossSection(textVector.polygons, 'EvenOdd');
  const mirrorX = te.face === 'back' || te.face === 'left' || te.face === 'bottom';
  if (mirrorX) {
    const mir = text2d.mirror([1, 0]);
    text2d.delete();
    text2d = mir;
  }

  const d =
    te.mode === 'through'
      ? (te.face === 'bottom' ? bottomThickness : wallThickness) + 1.0
      : te.mode === 'deboss'
        ? te.depth + 0.5
        : te.depth + 0.3;

  const cornerPad = Math.max(wallThickness, effectiveRadius);
  let topReserved = 0;
  if (lidType === 'inset') {
    topReserved = lidThickness + Math.min(1.6, Math.max(0.8, lidLipWidth)) + lidLipWidth;
  } else if (lidType === 'sliding') {
    topReserved = 1.6 + lidThickness + lidClearance;
  } else if (lidType === 'sliding_dovetail') {
    topReserved = lidThickness + 2.6;
  } else if (lidType === 'overfit' || lidType === 'screw') {
    topReserved = lidSkirtHeight;
  }

  let areaW = outerWidth - 2 * cornerPad;
  let areaH = outerHeight - bottomThickness - topReserved;
  let centerV = (bottomThickness + (outerHeight - topReserved)) / 2;

  if (te.face === 'left' || te.face === 'right') {
    areaW = outerDepth - 2 * cornerPad;
  } else if (te.face === 'bottom') {
    areaW = innerWidth - 4;
    areaH = innerDepth - 4;
    centerV = 0;
  }

  const m = te.margin;
  let posU = 0;
  if (te.alignX === 'left') posU = -areaW / 2 + m + textVector.widthMm / 2;
  else if (te.alignX === 'right') posU = areaW / 2 - m - textVector.widthMm / 2;
  posU += te.offsetX;

  let posV = centerV;
  if (te.alignY === 'top') posV = centerV + areaH / 2 - m - textVector.heightMm / 2;
  else if (te.alignY === 'bottom') posV = centerV - areaH / 2 + m + textVector.heightMm / 2;
  posV += te.offsetY;

  const positioned2d = text2d.translate([posU, posV]);
  text2d.delete();
  const rawText = positioned2d.extrude(d);
  positioned2d.delete();

  let text3d: Manifold;
  if (te.face === 'bottom') {
    const zPos = te.mode === 'emboss' ? bottomThickness - 0.3 : -0.5;
    text3d = rawText.translate([0, 0, zPos]);
    rawText.delete();
  } else if (te.face === 'front' || te.face === 'back') {
    const rot = rawText.rotate([90, 0, 0]);
    rawText.delete();
    const yPos =
      te.face === 'front'
        ? te.mode === 'through'
          ? -outerDepth / 2 + wallThickness + 0.5
          : te.mode === 'deboss'
            ? -outerDepth / 2 + te.depth
            : -outerDepth / 2 + 0.3
        : te.mode === 'through'
          ? outerDepth / 2 + 0.5
          : te.mode === 'deboss'
            ? outerDepth / 2 + 0.5
            : outerDepth / 2 + te.depth;
    text3d = rot.translate([0, yPos, 0]);
    rot.delete();
  } else {
    const r1 = rawText.rotate([90, 0, 0]);
    const rot = r1.rotate([0, 0, 90]);
    rawText.delete();
    r1.delete();
    const xPos =
      te.face === 'left'
        ? te.mode === 'through'
          ? -outerWidth / 2 - 0.5
          : te.mode === 'deboss'
            ? -outerWidth / 2 - 0.5
            : -outerWidth / 2 - te.depth
        : te.mode === 'through'
          ? outerWidth / 2 - wallThickness - 0.5
          : te.mode === 'deboss'
            ? outerWidth / 2 - te.depth
            : outerWidth / 2 - 0.3;
    text3d = rot.translate([xPos, 0, 0]);
    rot.delete();
  }

  const nextBox = te.mode === 'emboss' ? boxManifold.add(text3d) : boxManifold.subtract(text3d);
  boxManifold.delete();
  text3d.delete();
  return { box: nextBox, lidTextPending: false };
}

/**
 * Aplikuje grawerowanie napisu na pokrywce.
 */
export function applyLidTextEngrave(
  api: ManifoldToplevel,
  lidManifold: Manifold,
  params: BoxParams,
  dimensions: ComputedDimensions,
  lidTopZ: number,
  textVector: NonNullable<WorkerRequest['textVector']>
): Manifold {
  const { CrossSection } = api;
  const te = params.textEngrave;
  const areaW = Math.max(8, dimensions.lidOuterWidth - 8);
  const areaH = Math.max(8, dimensions.lidOuterDepth - 8);
  const m = te.margin;

  let posU = 0;
  if (te.alignX === 'left') posU = -areaW / 2 + m + textVector.widthMm / 2;
  else if (te.alignX === 'right') posU = areaW / 2 - m - textVector.widthMm / 2;
  posU += te.offsetX;

  let posV = 0;
  if (te.alignY === 'top') posV = areaH / 2 - m - textVector.heightMm / 2;
  else if (te.alignY === 'bottom') posV = -areaH / 2 + m + textVector.heightMm / 2;
  posV += te.offsetY;

  const text2d = new CrossSection(textVector.polygons, 'EvenOdd').translate([posU, posV]);
  const d =
    te.mode === 'through'
      ? params.lidThickness + 1.0
      : te.mode === 'deboss'
        ? te.depth + 0.5
        : te.depth + 0.3;
  const rawText = text2d.extrude(d);
  text2d.delete();

  const zPos =
    te.mode === 'through'
      ? lidTopZ - params.lidThickness - 0.5
      : te.mode === 'deboss'
        ? lidTopZ - te.depth
        : lidTopZ - 0.3;
  const text3d = rawText.translate([0, 0, zPos]);
  rawText.delete();

  const nextLid = te.mode === 'emboss' ? lidManifold.add(text3d) : lidManifold.subtract(text3d);
  lidManifold.delete();
  text3d.delete();
  return nextLid;
}

/**
 * Buduje wypukły relief kodu QR na pokrywce (gotowy pod 2 kolory w 3MF).
 */
export function buildLidQrRelief(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions,
  lidTopZ: number,
  qrMatrix?: WorkerRequest['qrMatrix']
): Manifold | null {
  if (!params.qrCode.enabled || !qrMatrix || qrMatrix.length === 0) return null;

  const { CrossSection } = api;
  const n = qrMatrix.length;
  const qrSize = Math.max(
    14,
    Math.min(
      Math.min(dimensions.lidOuterWidth, dimensions.lidOuterDepth) - 6,
      params.qrCode.sizeMm
    )
  );
  const modSize = qrSize / n;
  const qrH = Math.max(0.3, Math.min(2.0, params.qrCode.heightMm));
  const squares: CrossSection[] = [];

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!qrMatrix[r][c]) continue;
      const x = (c + 0.5 - n / 2) * modSize;
      const y = (n / 2 - r - 0.5) * modSize;
      squares.push(CrossSection.square([modSize + 0.02, modSize + 0.02], true).translate([x, y]));
    }
  }

  if (squares.length === 0) return null;

  const qr2d = CrossSection.union(squares);
  for (const s of squares) s.delete();
  const qr3d = qr2d.extrude(qrH + 0.15).translate([0, 0, lidTopZ - 0.15]);
  qr2d.delete();
  return qr3d;
}
