import type { CrossSection, Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { BoxParams, ComputedDimensions, ViewMode, WorkerRequest } from '../types/cad';
import { withWasmScope } from './wasmScope';

/**
 * Buduje bryłę przegród organizera (oraz opcjonalne rampy ułatwiające wyjmowanie drobiazgów).
 */
export function buildDividersManifold(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions,
  innerSection: CrossSection,
  effectiveBottomZ: number
): Manifold | null {
  if (!params.dividersEnabled || (params.dividerCols <= 1 && params.dividerRows <= 1)) {
    return null;
  }

  const { CrossSection, Manifold } = api;
  const { outerHeight, innerWidth, innerDepth } = dimensions;
  const { lidType, lidThickness, lidLipWidth, lidClearance, shape } = params;

  let dividerTopZ = outerHeight;
  if (lidType === 'inset') {
    dividerTopZ = outerHeight - lidThickness - Math.min(1.6, Math.max(0.8, lidLipWidth)) - 0.4;
  } else if (lidType === 'sliding') {
    dividerTopZ = outerHeight - 1.6 - lidThickness - lidClearance - 0.4;
  } else if (lidType === 'sliding_dovetail') {
    dividerTopZ = outerHeight - lidThickness - 2.8;
  }

  const maxDividerHeight = Math.max(2, dividerTopZ - effectiveBottomZ);
  const divPct = Math.max(10, Math.min(100, params.dividerHeightPercent ?? 100)) / 100;
  const dividerHeight = Math.max(2, maxDividerHeight * divPct);
  const strips: CrossSection[] = [];

  for (const frac of params.colSplits) {
    const x = -innerWidth / 2 + frac * innerWidth;
    strips.push(
      CrossSection.square([params.dividerThickness, innerDepth + 2], true).translate([x, 0])
    );
  }

  for (const frac of params.rowSplits) {
    const y = -innerDepth / 2 + frac * innerDepth;
    strips.push(
      CrossSection.square([innerWidth + 2, params.dividerThickness], true).translate([0, y])
    );
  }

  if (strips.length === 0) return null;

  const combined2d = CrossSection.union(strips);
  for (const s of strips) s.delete();

  const rawDiv = combined2d.extrude(dividerHeight);
  const divTranslated = rawDiv.translate([0, 0, effectiveBottomZ]);

  const innerClipRaw = innerSection.extrude(dividerHeight);
  const innerClip = innerClipRaw.translate([0, 0, effectiveBottomZ]);

  let dividersManifold = divTranslated.intersect(innerClip);

  if (params.dividerFingerScoop && shape === 'rect') {
    const halfT = params.dividerThickness / 2;
    const xBounds: [number, number][] = [];
    const sortedX = [...params.colSplits].sort((a, b) => a - b);
    let prevX = -innerWidth / 2;
    for (const f of sortedX) {
      const cx = -innerWidth / 2 + f * innerWidth;
      xBounds.push([prevX, cx - halfT]);
      prevX = cx + halfT;
    }
    xBounds.push([prevX, innerWidth / 2]);

    const yBounds: [number, number][] = [];
    const sortedY = [...params.rowSplits].sort((a, b) => a - b);
    let prevY = -innerDepth / 2;
    for (const f of sortedY) {
      const cy = -innerDepth / 2 + f * innerDepth;
      yBounds.push([prevY, cy - halfT]);
      prevY = cy + halfT;
    }
    yBounds.push([prevY, innerDepth / 2]);

    const scoopWedges: Manifold[] = [];
    for (const [x0, x1] of xBounds) {
      const cellW = x1 - x0;
      if (cellW < 4) continue;
      const cx = (x0 + x1) / 2;
      for (const [y0, y1] of yBounds) {
        const cellD = y1 - y0;
        const ramp = Math.min(8.5, cellD * 0.32, dividerHeight * 0.45);
        if (ramp < 1.5) continue;
        const botStrip = Manifold.cube([cellW, ramp, 0.2], true).translate([
          cx,
          y0 + ramp / 2,
          effectiveBottomZ + 0.1,
        ]);
        const frontStrip = Manifold.cube([cellW, 0.2, ramp], true).translate([
          cx,
          y0 + 0.1,
          effectiveBottomZ + ramp / 2,
        ]);
        const wedge = Manifold.hull([botStrip, frontStrip]);
        botStrip.delete();
        frontStrip.delete();
        scoopWedges.push(wedge);
      }
    }
    if (scoopWedges.length > 0) {
      const allScoops = Manifold.union(scoopWedges);
      for (const w of scoopWedges) w.delete();
      const clippedScoops = allScoops.intersect(innerClip);
      allScoops.delete();
      const withScoops = dividersManifold.add(clippedScoops);
      dividersManifold.delete();
      clippedScoops.delete();
      dividersManifold = withScoops;
    }
  }

  combined2d.delete();
  rawDiv.delete();
  divTranslated.delete();
  innerClipRaw.delete();
  innerClip.delete();

  return dividersManifold;
}

/**
 * Buduje wkładkę wyciętą pod obrys przedmiotu (Shadowfoam / Kaizen Insert).
 */
export function buildInsertTrayManifold(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions,
  innerSection: CrossSection,
  effectiveBottomZ: number,
  viewMode: ViewMode,
  insertContour?: WorkerRequest['insertContour']
): Manifold | null {
  if (
    !params.insertCutout.enabled ||
    params.split5Parts ||
    !insertContour ||
    insertContour.polygons.length === 0
  ) {
    return null;
  }

  const { CrossSection, Manifold } = api;
  const { outerDepth, outerHeight, innerWidth } = dimensions;
  const ic = params.insertCutout;

  return withWasmScope((scope) => {
    const traySec = scope.track(innerSection.offset(-0.25, 'Round', 2, 32).simplify(1e-4));
    const maxAvailH = Math.max(4, outerHeight - effectiveBottomZ - 1);
    const cutoutDepth = Math.min(maxAvailH - 1.6, Math.max(2, ic.depthMm));
    const trayH = Math.min(maxAvailH, cutoutDepth + 2.0);
    const tray = scope.track(traySec.extrude(trayH));

    const maxTargetLen = Math.max(12, Math.min(innerWidth - 6, ic.targetLengthMm));
    const scaledPolys = insertContour.polygons.map((loop) =>
      loop.map(([x, y]) => [x * maxTargetLen, y * maxTargetLen] as Vec2)
    );
    const rawItem2d = scope.track(new CrossSection(scaledPolys, 'EvenOdd'));
    const item2d =
      ic.clearanceMm > 0.01
        ? scope.track(rawItem2d.offset(ic.clearanceMm, 'Round', 2, 16).simplify(1e-4))
        : rawItem2d;

    let itemCut = scope.track(item2d.extrude(cutoutDepth + 0.6).translate([0, 0, trayH - cutoutDepth]));

    if (ic.fingerNotch) {
      const notchR = Math.min(11, Math.max(6, maxTargetLen * 0.16));
      const notchCyl = scope.track(
        Manifold.cylinder(cutoutDepth + 0.6, notchR, notchR, 24).translate([
          0,
          0,
          trayH - cutoutDepth,
        ])
      );
      itemCut = scope.track(itemCut.add(notchCyl));
    }

    const carved = scope.track(tray.subtract(itemCut));
    const positioned =
      viewMode === 'print'
        ? carved.translate([0, -(outerDepth + 16), 0])
        : viewMode === 'exploded'
          ? carved.translate([0, 0, effectiveBottomZ + 22])
          : carved.translate([0, 0, effectiveBottomZ]);

    return positioned;
  });
}
