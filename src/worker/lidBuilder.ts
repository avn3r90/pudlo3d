import type { CrossSection, Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { BoxParams, ComputedDimensions, ViewMode, WorkerRequest } from '../types/cad';
import { getLidSideAngle, positionLidManifold } from './cadHelpers';
import { buildLidHandleManifold } from './handleBuilder';
import type { buildHingeLidParts } from './hingeBuilder';
import { buildLidVentilationManifold } from './lidVentilationBuilder';
import { buildPattern2D } from './patternBuilder';
import { applyLidTextEngrave, buildLidQrRelief } from './textQrBuilder';

export interface BuildLidContext {
  api: ManifoldToplevel;
  params: BoxParams;
  dimensions: ComputedDimensions;
  viewMode: ViewMode;
  outerSection: CrossSection;
  innerSection: CrossSection;
  bodyManifold: Manifold;
  screwLidManifold: Manifold | null;
  hingeRes: ReturnType<typeof buildHingeLidParts> | null;
  lidTextPending: boolean;
  textVector?: WorkerRequest['textVector'];
  qrMatrix?: WorkerRequest['qrMatrix'];
}

export interface BuildLidResult {
  bodyManifold: Manifold;
  lidManifold: Manifold | null;
  lidPatternManifold: Manifold | null;
}

/**
 * Buduje pokrywkę wraz ze wzorem, magnesami, zatrzaskiem snap-fit,
 * otworami wentylacyjnymi, uchwytem, grawerem i kodem QR.
 */
export function buildLidParts(ctx: BuildLidContext): BuildLidResult {
  const {
    api,
    params,
    dimensions,
    viewMode,
    outerSection,
    innerSection,
    screwLidManifold,
    hingeRes,
    lidTextPending,
    textVector,
    qrMatrix,
  } = ctx;
  let { bodyManifold } = ctx;

  const { CrossSection, Manifold } = api;
  const {
    shape,
    wallThickness,
    lidType,
    lidThickness,
    lidClearance,
    lidSkirtHeight,
    colors,
  } = params;
  const { outerWidth, outerHeight, innerWidth, innerDepth } = dimensions;

  if (lidType === 'none') {
    return { bodyManifold, lidManifold: null, lidPatternManifold: null };
  }

  let lidManifold: Manifold | null = null;
  let lidPatternManifold: Manifold | null = null;
  let lidBaseSec: CrossSection | null = null;
  let lidTopZ = lidThickness;

  if (lidType === 'inset') {
    lidBaseSec = innerSection.offset(-lidClearance, 'Round', 2, 32).simplify(1e-4);
    lidManifold = lidBaseSec.extrude(lidThickness);
  } else if (lidType === 'overfit') {
    const lidOuterSec = outerSection
      .offset(lidClearance + wallThickness, 'Round', 2, 32)
      .simplify(1e-4);
    const lidInnerSec = outerSection.offset(lidClearance, 'Round', 2, 32).simplify(1e-4);
    lidBaseSec = lidInnerSec;
    lidTopZ = lidSkirtHeight + lidThickness;

    const topCapRaw = lidOuterSec.extrude(lidThickness);
    const topCap = topCapRaw.translate([0, 0, lidSkirtHeight]);

    const skirtOuter = lidOuterSec.extrude(lidSkirtHeight + 0.1);
    const skirtInnerRaw = lidInnerSec.extrude(lidSkirtHeight + 0.2);
    const skirtInner = skirtInnerRaw.translate([0, 0, -0.1]);
    const skirt = skirtOuter.subtract(skirtInner);

    lidManifold = topCap.add(skirt);

    lidOuterSec.delete();
    topCapRaw.delete();
    topCap.delete();
    skirtOuter.delete();
    skirtInnerRaw.delete();
    skirtInner.delete();
    skirt.delete();
  } else if (lidType === 'screw' && screwLidManifold) {
    lidManifold = screwLidManifold;
    lidBaseSec = CrossSection.circle(Math.max(4, outerWidth / 2 - wallThickness), 48);
    lidTopZ = lidSkirtHeight + lidThickness;
  } else if (lidType === 'hinge' && hingeRes) {
    lidManifold = hingeRes.lid;
    lidBaseSec = hingeRes.lidBaseSec;
    lidTopZ = hingeRes.lidTopZ;
  } else if (lidType === 'sliding') {
    const lidSideAngle = getLidSideAngle(params.lidSide);
    const isSideLR = params.lidSide === 'left' || params.lidSide === 'right';
    const sInnerW = isSideLR ? innerDepth : innerWidth;
    const sInnerD = isSideLR ? innerWidth : innerDepth;
    const grooveDepth = wallThickness * 0.5;
    const lidW = sInnerW + 2 * (grooveDepth - lidClearance);
    const lidD = sInnerD + grooveDepth + wallThickness - lidClearance;
    const baseSecRaw = CrossSection.square([lidW, lidD], true);
    lidManifold = baseSecRaw.extrude(lidThickness);
    lidBaseSec = lidSideAngle !== 0 ? baseSecRaw.rotate(lidSideAngle) : baseSecRaw;
    if (lidSideAngle !== 0) baseSecRaw.delete();

    if (params.lidDetent) {
      const detY = -lidD / 2 + 8;
      const detZ = lidThickness * 0.5;
      const detX = lidW / 2 - 1.05;
      const bL = Manifold.sphere(1.5, 16).translate([-detX, detY, detZ]);
      const bR = Manifold.sphere(1.5, 16).translate([detX, detY, detZ]);
      const bBoth = bL.add(bR);
      const withBump = lidManifold.add(bBoth);
      lidManifold.delete();
      bL.delete();
      bR.delete();
      bBoth.delete();
      lidManifold = withBump;
    }
    if (lidSideAngle !== 0) {
      const rotLid = lidManifold.rotate([0, 0, lidSideAngle]);
      lidManifold.delete();
      lidManifold = rotLid;
    }
  } else if (lidType === 'sliding_dovetail') {
    const lidSideAngle = getLidSideAngle(params.lidSide);
    const isSideLR = params.lidSide === 'left' || params.lidSide === 'right';
    const sInnerW = isSideLR ? innerDepth : innerWidth;
    const sInnerD = isSideLR ? innerWidth : innerDepth;
    const doveDepth = Math.min(lidThickness * 0.85, wallThickness * 0.55);
    const botHW = sInnerW / 2 + doveDepth - lidClearance;
    const topHW = Math.max(2, sInnerW / 2 - lidClearance);
    const lidD = sInnerD + doveDepth * 0.6 + wallThickness - lidClearance;
    const dovePts: Vec2[] = [
      [-botHW, 0],
      [botHW, 0],
      [topHW, lidThickness],
      [-topHW, lidThickness],
    ];
    const lidProf = new CrossSection([dovePts]);
    const rawLid = lidProf.extrude(lidD).translate([0, 0, -lidD / 2]);
    lidProf.delete();
    lidManifold = rawLid.rotate([90, 0, 0]);
    rawLid.delete();
    const baseSecRaw = CrossSection.square([topHW * 2, lidD], true);
    lidBaseSec = lidSideAngle !== 0 ? baseSecRaw.rotate(lidSideAngle) : baseSecRaw;
    if (lidSideAngle !== 0) baseSecRaw.delete();

    if (params.lidDetent) {
      const detY = -lidD / 2 + 8;
      const detZ = lidThickness * 0.45;
      const detX = botHW - 1.05;
      const bL = Manifold.sphere(1.5, 16).translate([-detX, detY, detZ]);
      const bR = Manifold.sphere(1.5, 16).translate([detX, detY, detZ]);
      const bBoth = bL.add(bR);
      const withBump = lidManifold.add(bBoth);
      lidManifold.delete();
      bL.delete();
      bR.delete();
      bBoth.delete();
      lidManifold = withBump;
    }
    if (lidSideAngle !== 0) {
      const rotLid = lidManifold.rotate([0, 0, lidSideAngle]);
      lidManifold.delete();
      lidManifold = rotLid;
    }
  }

  if (lidManifold && lidBaseSec && params.patternType !== 'none' && params.patternFaces.lid) {
    const safeLid = lidBaseSec
      .offset(-params.patternEdgeMargin, 'Round', 2, 24)
      .simplify(1e-4);
    const patLid = buildPattern2D(
      api,
      safeLid,
      Math.max(0, dimensions.lidOuterWidth - 2 * params.patternEdgeMargin),
      Math.max(0, dimensions.lidOuterDepth - 2 * params.patternEdgeMargin),
      [0, 0],
      params
    );
    safeLid.delete();

    if (patLid) {
      const { patternMode, patternDepth } = params;
      const separateLidPattern =
        (patternMode === 'emboss' &&
          Boolean(params.patternEmbossSeparateColor) &&
          colors.pattern.toLowerCase() !== colors.lid.toLowerCase()) ||
        (patternMode === 'deboss' &&
          params.patternInlay &&
          colors.pattern.toLowerCase() !== colors.lid.toLowerCase());
      const d =
        patternMode === 'through'
          ? lidThickness + 1.0
          : patternMode === 'deboss'
            ? patternDepth + 0.5
            : patternDepth + 0.3;
      const rawPat = patLid.extrude(d);
      patLid.delete();

      const zBase = lidTopZ - lidThickness;
      if (patternMode === 'through') {
        const cut = rawPat.translate([0, 0, zBase - 0.5]);
        const next = lidManifold.subtract(cut);
        lidManifold.delete();
        cut.delete();
        lidManifold = next;
      } else if (patternMode === 'deboss') {
        const cut = rawPat.translate([0, 0, lidTopZ - patternDepth]);
        if (separateLidPattern) {
          const inlay = lidManifold.intersect(cut);
          if (!inlay.isEmpty()) lidPatternManifold = inlay;
          else inlay.delete();
        }
        const next = lidManifold.subtract(cut);
        lidManifold.delete();
        cut.delete();
        lidManifold = next;
      } else {
        const add = rawPat.translate([0, 0, lidTopZ - 0.3]);
        if (separateLidPattern) {
          const relief = add.subtract(lidManifold);
          if (!relief.isEmpty()) lidPatternManifold = relief;
          else relief.delete();
          add.delete();
        } else {
          const next = lidManifold.add(add);
          lidManifold.delete();
          add.delete();
          lidManifold = next;
        }
      }
      rawPat.delete();
    }
  }

  lidBaseSec?.delete();

  // Etap D: Magnesy neodymowe i zatrzask klikający
  if (
    lidManifold &&
    shape === 'rect' &&
    !params.split5Parts &&
    (lidType === 'inset' || lidType === 'overfit')
  ) {
    let curLid: Manifold = lidManifold;
    const mDiam = Math.max(3, Math.min(12, params.magnetDiameter));
    const mDepth = Math.max(1, Math.min(5, params.magnetThickness));
    const mRad = mDiam / 2 + 0.15;
    const bossPad = 1.6;
    const bossR = mRad + bossPad;

    if (params.magnetsEnabled && innerWidth > bossR * 3 && innerDepth > bossR * 3) {
      const cornerOffX = innerWidth / 2 - bossR - lidClearance - 0.2;
      const cornerOffY = innerDepth / 2 - bossR - lidClearance - 0.2;
      const corners: [number, number][] = [
        [-cornerOffX, -cornerOffY],
        [cornerOffX, -cornerOffY],
        [-cornerOffX, cornerOffY],
        [cornerOffX, cornerOffY],
      ];

      const bossH = mDepth + 1.4;
      const boxRimZ = lidType === 'inset' ? outerHeight - lidThickness : outerHeight;
      const boxBosses: Manifold[] = [];
      const boxPockets: Manifold[] = [];
      const lidPockets: Manifold[] = [];

      for (const [cx, cy] of corners) {
        const boss = Manifold.cylinder(bossH, bossR, bossR, 24).translate([
          cx,
          cy,
          boxRimZ - bossH,
        ]);
        const pocket = Manifold.cylinder(mDepth + 0.3, mRad, mRad, 24).translate([
          cx,
          cy,
          boxRimZ - mDepth - 0.15,
        ]);
        boxBosses.push(boss);
        boxPockets.push(pocket);

        if (lidType === 'inset') {
          const lidBoss = Manifold.cylinder(
            Math.max(1.2, lidThickness - 0.6),
            bossR,
            bossR,
            24
          ).translate([cx, cy, 0]);
          const nextLid: Manifold = curLid.add(lidBoss);
          curLid.delete();
          lidBoss.delete();
          curLid = nextLid;

          lidPockets.push(
            Manifold.cylinder(
              Math.min(mDepth + 0.15, Math.max(0.8, lidThickness - 0.6)),
              mRad,
              mRad,
              24
            ).translate([cx, cy, -0.1])
          );
        } else {
          lidPockets.push(
            Manifold.cylinder(
              Math.min(mDepth + 0.15, Math.max(0.8, lidThickness - 0.6)),
              mRad,
              mRad,
              24
            ).translate([cx, cy, lidSkirtHeight - 0.1])
          );
        }
      }

      const allBosses = Manifold.union(boxBosses);
      const allBoxPockets = Manifold.union(boxPockets);
      const allLidPockets = Manifold.union(lidPockets);
      for (const m of [...boxBosses, ...boxPockets, ...lidPockets]) m.delete();

      const boxWithBosses = bodyManifold.add(allBosses);
      const boxWithPockets = boxWithBosses.subtract(allBoxPockets);
      bodyManifold.delete();
      boxWithBosses.delete();
      allBosses.delete();
      allBoxPockets.delete();
      bodyManifold = boxWithPockets;

      const lidWithPockets: Manifold = curLid.subtract(allLidPockets);
      curLid.delete();
      allLidPockets.delete();
      curLid = lidWithPockets;
    }

    if (params.snapFitEnabled) {
      const snapLen = Math.min(18, Math.max(8, innerDepth * 0.25));
      const snapR = 0.75;
      if (lidType === 'inset') {
        const lx = innerWidth / 2 - lidClearance;
        const lz = lidThickness * 0.5;
        const bL = Manifold.cube([snapR * 2, snapLen, snapR * 1.8], true).translate([
          -lx,
          0,
          lz,
        ]);
        const bR = Manifold.cube([snapR * 2, snapLen, snapR * 1.8], true).translate([
          lx,
          0,
          lz,
        ]);
        const nextLid: Manifold = curLid.add(bL).add(bR);
        curLid.delete();
        bL.delete();
        bR.delete();
        curLid = nextLid;

        const gz = outerHeight - lidThickness * 0.5;
        const gL = Manifold.cube([snapR * 2.2, snapLen + 0.6, snapR * 2.2], true).translate([
          -innerWidth / 2,
          0,
          gz,
        ]);
        const gR = Manifold.cube([snapR * 2.2, snapLen + 0.6, snapR * 2.2], true).translate([
          innerWidth / 2,
          0,
          gz,
        ]);
        const nextBox = bodyManifold.subtract(gL).subtract(gR);
        bodyManifold.delete();
        gL.delete();
        gR.delete();
        bodyManifold = nextBox;
      } else {
        const lx = outerWidth / 2 + lidClearance;
        const lz = lidSkirtHeight * 0.35;
        const bL = Manifold.cube([snapR * 1.8, snapLen, snapR * 1.8], true).translate([
          -lx,
          0,
          lz,
        ]);
        const bR = Manifold.cube([snapR * 1.8, snapLen, snapR * 1.8], true).translate([
          lx,
          0,
          lz,
        ]);
        const nextLid: Manifold = curLid.add(bL).add(bR);
        curLid.delete();
        bL.delete();
        bR.delete();
        curLid = nextLid;

        const gz = outerHeight - lidSkirtHeight * 0.65;
        const gL = Manifold.cube([snapR * 2.0, snapLen + 0.6, snapR * 2.2], true).translate([
          -outerWidth / 2,
          0,
          gz,
        ]);
        const gR = Manifold.cube([snapR * 2.0, snapLen + 0.6, snapR * 2.2], true).translate([
          outerWidth / 2,
          0,
          gz,
        ]);
        const nextBox = bodyManifold.subtract(gL).subtract(gR);
        bodyManifold.delete();
        gL.delete();
        gR.delete();
        bodyManifold = nextBox;
      }
    }
    lidManifold = curLid;
  }

  // Otwory wentylacyjne w pokrywce
  if (lidManifold && params.lidVentilation?.enabled) {
    const ventCut = buildLidVentilationManifold(api, params, dimensions, lidTopZ);
    if (ventCut) {
      const nextLid = lidManifold.subtract(ventCut);
      lidManifold.delete();
      ventCut.delete();
      lidManifold = nextLid;
    }
  }

  // Uchwyt pokrywki
  if (lidManifold && params.lidHandle.enabled) {
    const handleRes = buildLidHandleManifold(api, params);
    if (handleRes) {
      const positioned = handleRes.manifold.translate([0, 0, lidTopZ]);
      handleRes.manifold.delete();
      if (handleRes.isSubtract) {
        const nextLid = lidManifold.subtract(positioned);
        lidManifold.delete();
        positioned.delete();
        lidManifold = nextLid;
      } else if (colors.pattern.toLowerCase() !== colors.lid.toLowerCase()) {
        if (lidPatternManifold) {
          const nextPat = lidPatternManifold.add(positioned);
          lidPatternManifold.delete();
          positioned.delete();
          lidPatternManifold = nextPat;
        } else {
          lidPatternManifold = positioned;
        }
      } else {
        const nextLid = lidManifold.add(positioned);
        lidManifold.delete();
        positioned.delete();
        lidManifold = nextLid;
      }
    }
  }

  // Grawerowanie napisu na pokrywce
  if (lidManifold && lidTextPending && textVector && textVector.polygons.length > 0) {
    lidManifold = applyLidTextEngrave(api, lidManifold, params, dimensions, lidTopZ, textVector);
  }

  // Kod QR na pokrywce
  if (lidManifold) {
    const qr3d = buildLidQrRelief(api, params, dimensions, lidTopZ, qrMatrix);
    if (qr3d) {
      if (lidPatternManifold) {
        const combined = lidPatternManifold.add(qr3d);
        lidPatternManifold.delete();
        qr3d.delete();
        lidPatternManifold = combined;
      } else {
        lidPatternManifold = qr3d;
      }
    }
  }

  if (lidManifold) {
    const movedLid = positionLidManifold(lidManifold, params, dimensions, viewMode);
    if (movedLid !== lidManifold) {
      lidManifold.delete();
      lidManifold = movedLid;
    }
  }
  if (lidPatternManifold) {
    const movedPat = positionLidManifold(lidPatternManifold, params, dimensions, viewMode);
    if (movedPat !== lidPatternManifold) {
      lidPatternManifold.delete();
      lidPatternManifold = movedPat;
    }
  }

  return { bodyManifold, lidManifold, lidPatternManifold };
}
