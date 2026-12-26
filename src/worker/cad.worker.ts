import Module, { type ManifoldToplevel, type CrossSection, type Manifold, type Vec2 } from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type {
  BoxParams,
  MeshPartData,
  ViewMode,
  WorkerPurpose,
  WorkerRequest,
  WorkerResponse,
} from '../types/cad';
import { validateBoxParams } from '../utils/validation';
import { buildPattern2D } from './patternBuilder';
import { buildSkadisParts, computeSkadisAnchors, maskSkadisZones2D } from './skadisBuilder';
import { buildSplit5Parts } from './splitBoxBuilder';
import { applyScrewClosure } from './screwBuilder';
import { buildHingeLidParts } from './hingeBuilder';
import { buildToleranceTestParts } from './toleranceTestBuilder';
import { buildDrawerFrameManifold } from './drawerFrameBuilder';
import { buildSkadisReadyParts } from './skadisReadyModelsBuilder';
import { buildGridfinityBase } from './gridfinityBuilder';
import { buildCornerClipParts } from './clipsBuilder';
import {
  createBaseCrossSection,
  extractMeshBuffers,
  getLidSideAngle,
  maskDividerStrips2D,
} from './cadHelpers';
import { buildDividersManifold, buildInsertTrayManifold } from './dividersBuilder';
import { applyBodyTextEngrave } from './textQrBuilder';
import { buildLidParts } from './lidBuilder';

let manifoldApiPromise: Promise<ManifoldToplevel> | null = null;

function getManifoldApi(): Promise<ManifoldToplevel> {
  if (!manifoldApiPromise) {
    manifoldApiPromise = Module({
      locateFile: () => wasmUrl,
    }).then((wasm) => {
      wasm.setup();
      return wasm;
    });
  }
  return manifoldApiPromise;
}

function buildGeometry(
  api: ManifoldToplevel,
  params: BoxParams,
  viewMode: ViewMode,
  textVector?: WorkerRequest['textVector'],
  insertContour?: WorkerRequest['insertContour'],
  qrMatrix?: WorkerRequest['qrMatrix']
): {
  parts: MeshPartData[];
  totalVolumeMm3: number;
} {
  const { CrossSection, Manifold } = api;
  const { dimensions } = validateBoxParams(params);
  const { outerWidth, outerDepth, outerHeight, innerWidth, innerDepth } = dimensions;
  const {
    wallThickness,
    bottomThickness,
    cornerRadius,
    shape,
    lidType,
    lidThickness,
    lidClearance,
    lidSkirtHeight,
    lidLipWidth,
    colors,
  } = params;

  const hasSkadisReadyModel =
    Boolean(params.skadisReady && params.skadisReady.activeModel !== 'none');

  if (hasSkadisReadyModel) {
    const parts: MeshPartData[] = [];
    let totalVolumeMm3 = 0;
    const pushSkadisPart = (name: string, color: string, m: Manifold | null) => {
      if (!m) return;
      if (m.isEmpty() || m.volume() < 0.001) {
        m.delete();
        return;
      }
      const data = extractMeshBuffers(m);
      m.delete();
      totalVolumeMm3 += data.volumeMm3;
      parts.push({ name, color, ...data });
    };

    const readySkadis = buildSkadisReadyParts(api, params, dimensions, viewMode);
    pushSkadisPart('Skadis gotowiec (korpus)', colors.body, readySkadis.primary);
    pushSkadisPart('Skadis gotowiec (szufladka)', colors.lid, readySkadis.secondary);
    pushSkadisPart('Klin blokujący Skadis', colors.dividers, readySkadis.lockPin);

    return { parts, totalVolumeMm3 };
  }

  const useGridfinity =
    params.gridfinityEnabled && shape === 'rect' && !params.split5Parts;
  const effectiveRadius = params.split5Parts
    ? 0
    : useGridfinity
      ? 3.75
      : lidType === 'sliding' || lidType === 'sliding_dovetail'
        ? Math.min(cornerRadius, wallThickness * 1.5)
        : cornerRadius;

  const outerSection = createBaseCrossSection(api, outerWidth, outerDepth, effectiveRadius, shape);
  const innerSection = outerSection.offset(-wallThickness, 'Round', 2, 32).simplify(1e-4);

  const buildOuterSolidWithFeatures = (): Manifold => {
    if (useGridfinity) {
      const gfBase = buildGridfinityBase(api, params);
      const upper = outerSection
        .extrude(Math.max(2, outerHeight - 4.75))
        .translate([0, 0, 4.75]);
      const combined = gfBase.add(upper);
      gfBase.delete();
      upper.delete();
      return combined;
    }

    const useStack =
      params.stackingLipEnabled &&
      !params.split5Parts &&
      lidType === 'none' &&
      outerHeight > 6;
    const chamfer = params.bottomChamferEnabled && !params.split5Parts ? 0.45 : 0;

    if (useStack) {
      const stepH = 1.8;
      const rampH = Math.min(2.4, wallThickness + 0.35);
      const stepInset = wallThickness + 0.25;
      const footSec = outerSection.offset(-stepInset, 'Round', 2, 32).simplify(1e-4);
      let footSolid: Manifold;
      if (chamfer > 0) {
        const footInset = footSec.offset(-chamfer, 'Round', 2, 32).simplify(1e-4);
        const s0 = footInset.extrude(0.01);
        const s1 = footSec.extrude(0.01).translate([0, 0, chamfer]);
        const bevel = Manifold.hull([s0, s1]);
        const rest = footSec.extrude(stepH - chamfer).translate([0, 0, chamfer]);
        footSolid = bevel.add(rest);
        footInset.delete();
        s0.delete();
        s1.delete();
        bevel.delete();
        rest.delete();
      } else {
        footSolid = footSec.extrude(stepH);
      }

      const r0 = footSec.extrude(0.01).translate([0, 0, stepH]);
      const r1 = outerSection.extrude(0.01).translate([0, 0, stepH + rampH]);
      const rampSolid = Manifold.hull([r0, r1]);
      const upperSolid = outerSection
        .extrude(Math.max(1, outerHeight - stepH - rampH))
        .translate([0, 0, stepH + rampH]);

      const combined = footSolid.add(rampSolid).add(upperSolid);
      footSec.delete();
      footSolid.delete();
      r0.delete();
      r1.delete();
      rampSolid.delete();
      upperSolid.delete();
      return combined;
    }

    if (chamfer > 0) {
      const insetSec = outerSection.offset(-chamfer, 'Round', 2, 32).simplify(1e-4);
      const s0 = insetSec.extrude(0.01);
      const s1 = outerSection.extrude(0.01).translate([0, 0, chamfer]);
      const bevel = Manifold.hull([s0, s1]);
      const upper = outerSection
        .extrude(Math.max(1, outerHeight - chamfer))
        .translate([0, 0, chamfer]);
      const combined = bevel.add(upper);
      insetSec.delete();
      s0.delete();
      s1.delete();
      bevel.delete();
      upper.delete();
      return combined;
    }

    return outerSection.extrude(outerHeight);
  };

  const effectiveBottomZ = useGridfinity
    ? Math.max(bottomThickness + 4.75, 6.75)
    : params.stackingLipEnabled && !params.split5Parts && lidType === 'none' && outerHeight > 6
      ? Math.max(bottomThickness, 2.0)
      : bottomThickness;

  const outerSolid = buildOuterSolidWithFeatures();
  const cavityHeight = outerHeight - effectiveBottomZ + 1;
  const innerRaw = innerSection.extrude(cavityHeight);
  const innerCavity = innerRaw.translate([0, 0, effectiveBottomZ]);

  let boxManifold = outerSolid.subtract(innerCavity);

  outerSolid.delete();
  innerRaw.delete();
  innerCavity.delete();

  if (params.nfcPocketEnabled && !params.split5Parts) {
    const nfcR = Math.max(6, Math.min(20, params.nfcDiameter / 2 + 0.3));
    const nfcCut = Manifold.cylinder(0.95, nfcR, nfcR, 36).translate([0, 0, -0.1]);
    const nextBox = boxManifold.subtract(nfcCut);
    boxManifold.delete();
    nfcCut.delete();
    boxManifold = nextBox;
  }

  // Dwukolorowa ścianka: dzielimy ścianę na zewnętrzną powłokę (boxManifold) i pełną wkładkę wewnętrzną (innerShellManifold)
  let innerShellManifold: Manifold | null = null;
  if (colors.dualShellEnabled) {
    const outerShellWall = wallThickness * 0.5;
    const outerShellBottom = Math.max(0.6, bottomThickness * 0.5);
    const clr = Math.max(0, colors.dualShellClearance);

    const midSection = outerSection.offset(-outerShellWall, 'Round', 2, 32).simplify(1e-4);
    const midSolid = midSection.extrude(outerHeight - outerShellBottom + 1).translate([
      0,
      0,
      outerShellBottom,
    ]);
    const outerShellOnly = outerSection.extrude(outerHeight).subtract(midSolid);
    boxManifold.delete();
    boxManifold = outerShellOnly;
    midSolid.delete();

    const linerOuterSec =
      clr > 0.001
        ? midSection.offset(-clr, 'Round', 2, 32).simplify(1e-4)
        : midSection.translate([0, 0]);
    const linerHeight = Math.max(2, outerHeight - outerShellBottom - clr);
    const linerOuterSolid = linerOuterSec.extrude(linerHeight);
    const linerCavityH = Math.max(1, linerHeight - (bottomThickness - outerShellBottom) + 1);
    const linerCavity = innerSection
      .extrude(linerCavityH)
      .translate([0, 0, bottomThickness - outerShellBottom]);
    const linerRaw = linerOuterSolid.subtract(linerCavity);
    innerShellManifold = linerRaw.translate([0, 0, outerShellBottom + clr]);

    midSection.delete();
    linerOuterSec.delete();
    linerOuterSolid.delete();
    linerCavity.delete();
    linerRaw.delete();
  }

  // Dodatki do korpusu zależne od typu pokrywki
  if (lidType === 'inset') {
    const zLidBottom = outerHeight - lidThickness;
    const lipShelfH = Math.min(1.6, Math.max(0.8, lidLipWidth));
    const zShelfBottom = zLidBottom - lipShelfH;

    const wallOverlapSec = innerSection.offset(0.15, 'Round', 2, 16).simplify(1e-4);
    const lipInnerSec = innerSection.offset(-lidLipWidth, 'Round', 2, 32).simplify(1e-4);
    const lipRingSec = wallOverlapSec.subtract(lipInnerSec);

    const shelfRaw = lipRingSec.extrude(lipShelfH);
    const shelf = shelfRaw.translate([0, 0, zShelfBottom]);
    const nextBox = boxManifold.add(shelf);
    boxManifold.delete();
    boxManifold = nextBox;

    shelfRaw.delete();
    shelf.delete();
    lipRingSec.delete();
    lipInnerSec.delete();

    const steps = 4;
    const stepW = lidLipWidth / steps;
    const stepH = lidLipWidth / steps;
    for (let s = 1; s < steps; s++) {
      const w = lidLipWidth - s * stepW;
      const zStart = zShelfBottom - s * stepH;
      const stepInner = innerSection.offset(-w, 'Round', 2, 32).simplify(1e-4);
      const stepRing = wallOverlapSec.subtract(stepInner);
      const stepRaw = stepRing.extrude(stepH + 0.05);
      const stepSolid = stepRaw.translate([0, 0, zStart]);
      const merged = boxManifold.add(stepSolid);
      boxManifold.delete();
      boxManifold = merged;

      stepInner.delete();
      stepRing.delete();
      stepRaw.delete();
      stepSolid.delete();
    }

    wallOverlapSec.delete();
  } else if (lidType === 'sliding') {
    const lidSideAngle = getLidSideAngle(params.lidSide);
    const isSideLR = params.lidSide === 'left' || params.lidSide === 'right';
    const sInnerW = isSideLR ? innerDepth : innerWidth;
    const sInnerD = isSideLR ? innerWidth : innerDepth;
    const sOuterD = isSideLR ? outerWidth : outerDepth;

    const topLip = 1.6;
    const grooveDepth = wallThickness * 0.5;
    const zLidBottom = outerHeight - topLip - lidThickness;
    const slotH = lidThickness + lidClearance;

    const grooveW = sInnerW + 2 * grooveDepth;
    const grooveD = sInnerD + grooveDepth + wallThickness + 1;
    const grooveRaw = Manifold.cube([grooveW, grooveD, slotH], false);
    const grooveBox = grooveRaw.translate([
      -grooveW / 2,
      -sOuterD / 2 - 1,
      zLidBottom - lidClearance * 0.5,
    ]);

    const frontCutW = sInnerW + 2 * (grooveDepth - lidClearance);
    const frontCutRaw = Manifold.cube([frontCutW, wallThickness + 2, topLip + lidThickness + 2], false);
    const frontCut = frontCutRaw.translate([
      -frontCutW / 2,
      -sOuterD / 2 - 1,
      zLidBottom - lidClearance * 0.5,
    ]);

    const cutRaw = grooveBox.add(frontCut);
    const cutCombined = lidSideAngle !== 0 ? cutRaw.rotate([0, 0, lidSideAngle]) : cutRaw;
    if (lidSideAngle !== 0) cutRaw.delete();
    const nextBox = boxManifold.subtract(cutCombined);
    boxManifold.delete();
    boxManifold = nextBox;

    grooveRaw.delete();
    grooveBox.delete();
    frontCutRaw.delete();
    frontCut.delete();
    cutCombined.delete();

    // Zapadka zatrzaskowa po bokach prowadnicy (zabezpiecza przed samoczynnym wysunięciem)
    if (params.lidDetent) {
      const lidW = sInnerW + 2 * (grooveDepth - lidClearance);
      const detY = -sOuterD / 2 + 8;
      const detZ = zLidBottom + lidThickness * 0.5;
      const detX = lidW / 2 + lidClearance - 1.1;
      const pL = Manifold.sphere(1.65, 16).translate([-detX, detY, detZ]);
      const pR = Manifold.sphere(1.65, 16).translate([detX, detY, detZ]);
      const pRaw = pL.add(pR);
      const pBoth = lidSideAngle !== 0 ? pRaw.rotate([0, 0, lidSideAngle]) : pRaw;
      if (lidSideAngle !== 0) pRaw.delete();
      const withDetent = boxManifold.subtract(pBoth);
      boxManifold.delete();
      pL.delete();
      pR.delete();
      pBoth.delete();
      boxManifold = withDetent;
    }
  } else if (lidType === 'sliding_dovetail') {
    const lidSideAngle = getLidSideAngle(params.lidSide);
    const isSideLR = params.lidSide === 'left' || params.lidSide === 'right';
    const sInnerW = isSideLR ? innerDepth : innerWidth;
    const sInnerD = isSideLR ? innerWidth : innerDepth;
    const sOuterD = isSideLR ? outerWidth : outerDepth;

    // Wewnętrzny próg podtrzymujący pokrywkę ze skosem 45° (bez podpór) + skośne prowadnice jaskółczy ogon
    const doveDepth = Math.min(lidThickness * 0.85, wallThickness * 0.55);
    const zLidBottom = outerHeight - lidThickness;
    const lipW = Math.min(1.4, Math.max(0.8, innerWidth * 0.08));
    const lipShelfH = 1.2;
    const zShelfBottom = zLidBottom - lipShelfH;

    const wallOverlapSec = innerSection.offset(0.15, 'Round', 2, 16).simplify(1e-4);
    const lipInnerSec = innerSection.offset(-lipW, 'Round', 2, 32).simplify(1e-4);
    const lipRingSec = wallOverlapSec.subtract(lipInnerSec);

    const shelfRaw = lipRingSec.extrude(lipShelfH);
    const shelf = shelfRaw.translate([0, 0, zShelfBottom]);
    const withShelf = boxManifold.add(shelf);
    boxManifold.delete();
    boxManifold = withShelf;

    shelfRaw.delete();
    shelf.delete();
    lipRingSec.delete();
    lipInnerSec.delete();

    const steps = 3;
    const stepW = lipW / steps;
    const stepH = lipW / steps;
    for (let s = 1; s < steps; s++) {
      const w = lipW - s * stepW;
      const zStart = zShelfBottom - s * stepH;
      const stepInner = innerSection.offset(-w, 'Round', 2, 32).simplify(1e-4);
      const stepRing = wallOverlapSec.subtract(stepInner);
      const stepRaw = stepRing.extrude(stepH + 0.05);
      const stepSolid = stepRaw.translate([0, 0, zStart]);
      const merged = boxManifold.add(stepSolid);
      boxManifold.delete();
      boxManifold = merged;

      stepInner.delete();
      stepRing.delete();
      stepRaw.delete();
      stepSolid.delete();
    }
    wallOverlapSec.delete();

    // Wycięcie jaskółczego ogona w lewej i prawej ściance oraz otwarcie wybranej ścianki
    const botHW = sInnerW / 2 + doveDepth;
    const topHW = sInnerW / 2;
    const dovePts: Vec2[] = [
      [-botHW, zLidBottom - 0.1],
      [botHW, zLidBottom - 0.1],
      [topHW, outerHeight + 0.5],
      [-topHW, outerHeight + 0.5],
    ];
    const doveSec = new CrossSection([dovePts]);
    const doveLen = sInnerD + doveDepth * 0.6 + wallThickness + 1;
    const doveRaw = doveSec.extrude(doveLen);
    doveSec.delete();
    // Obrót z XY -> XZ (extrude po -Y)
    const doveRot = doveRaw.rotate([90, 0, 0]);
    doveRaw.delete();
    const doveMovedRaw = doveRot.translate([0, -sOuterD / 2 + doveLen - 1, 0]);
    doveRot.delete();
    const doveMoved =
      lidSideAngle !== 0 ? doveMovedRaw.rotate([0, 0, lidSideAngle]) : doveMovedRaw;
    if (lidSideAngle !== 0) doveMovedRaw.delete();

    const nextBox = boxManifold.subtract(doveMoved);
    boxManifold.delete();
    doveMoved.delete();
    boxManifold = nextBox;

    if (params.lidDetent) {
      const botHW = sInnerW / 2 + doveDepth - lidClearance;
      const detY = -sOuterD / 2 + 8;
      const detZ = zLidBottom + lidThickness * 0.45;
      const detX = botHW + lidClearance - 1.1;
      const pL = Manifold.sphere(1.65, 16).translate([-detX, detY, detZ]);
      const pR = Manifold.sphere(1.65, 16).translate([detX, detY, detZ]);
      const pRaw = pL.add(pR);
      const pBoth = lidSideAngle !== 0 ? pRaw.rotate([0, 0, lidSideAngle]) : pRaw;
      if (lidSideAngle !== 0) pRaw.delete();
      const withDetent = boxManifold.subtract(pBoth);
      boxManifold.delete();
      pL.delete();
      pR.delete();
      pBoth.delete();
      boxManifold = withDetent;
    }
  }

  const skadisAnchors = computeSkadisAnchors(params, dimensions);

  // Pogrubiona górna krawędź koszyka (rant wzmacniający ze skosem 45° od spodu)
  if (params.topRimEnabled && lidType === 'none') {
    const rimOut = 1.0;
    const rimH = 3.2;
    const rimOuterSec = outerSection.offset(rimOut, 'Round', 2, 24).simplify(1e-4);
    const rimInnerSec = innerSection.offset(0.1, 'Round', 2, 24).simplify(1e-4);
    const rimRing = rimOuterSec.subtract(rimInnerSec);
    const rimRaw = rimRing.extrude(rimH);
    const rim = rimRaw.translate([0, 0, outerHeight - rimH]);
    const withRim = boxManifold.add(rim);
    boxManifold.delete();
    boxManifold = withRim;
    rimOuterSec.delete();
    rimInnerSec.delete();
    rimRing.delete();
    rimRaw.delete();
    rim.delete();

    // Skos 45° pod pogrubioną krawędzią (druk bez podpór)
    const bevelSec = outerSection.offset(0.5, 'Round', 2, 24).simplify(1e-4);
    const bevelRing = bevelSec.subtract(innerSection);
    const bevelRaw = bevelRing.extrude(0.6);
    const bevel = bevelRaw.translate([0, 0, outerHeight - rimH - 0.55]);
    const withBevel = boxManifold.add(bevel);
    boxManifold.delete();
    boxManifold = withBevel;
    bevelSec.delete();
    bevelRing.delete();
    bevelRaw.delete();
    bevel.delete();
  }

  // Wycięcie uchwytowe w górnej krawędzi ścianek (styl koszykowy)
  if (params.scoopEnabled && shape === 'rect') {
    const sw = Math.min(params.scoopWidth, (params.scoopFaces === 'left_right' ? outerDepth : outerWidth) - 16);
    const sd = Math.max(4, params.scoopDepth);
    if (sw >= 12) {
      const r = Math.min(sw * 0.28, sd * 0.55);
      const rect = CrossSection.square([Math.max(1, sw - 2 * r), Math.max(1, sd * 2 - 2 * r)], true);
      const roundedScoop = rect.offset(r, 'Round', 2, 24).simplify(1e-4);
      rect.delete();

      const cutLen = (params.scoopFaces === 'left_right' ? outerWidth : outerDepth) + 6;
      const scoopRaw = roundedScoop.extrude(cutLen).translate([0, 0, -cutLen / 2]);
      roundedScoop.delete();
      const scoopRot = scoopRaw.rotate([90, 0, 0]);
      scoopRaw.delete();

      let scoopCut: Manifold;
      if (params.scoopFaces === 'left_right') {
        const rotLR = scoopRot.rotate([0, 0, 90]);
        scoopRot.delete();
        scoopCut = rotLR.translate([0, 0, outerHeight]);
        rotLR.delete();
      } else if (params.scoopFaces === 'front') {
        const clipFront = Manifold.cube([sw + 10, outerDepth / 2 + 4, sd + 10], true).translate([
          0,
          -outerDepth / 4 - 2,
          outerHeight,
        ]);
        const moved = scoopRot.translate([0, 0, outerHeight]);
        scoopCut = moved.intersect(clipFront);
        scoopRot.delete();
        clipFront.delete();
        moved.delete();
      } else {
        scoopCut = scoopRot.translate([0, 0, outerHeight]);
        scoopRot.delete();
      }

      const nextBox = boxManifold.subtract(scoopCut);
      boxManifold.delete();
      scoopCut.delete();
      boxManifold = nextBox;
    }
  }

  // Wzory na ścianach korpusu i dnie + opcjonalne rozdzielenie koloru wzoru
  const patternColorParts: Manifold[] = [];
  const separatePatternColor =
    params.patternType !== 'none' &&
    ((params.patternMode === 'emboss' &&
      Boolean(params.patternEmbossSeparateColor) &&
      colors.pattern.toLowerCase() !== colors.body.toLowerCase()) ||
      (params.patternMode === 'deboss' &&
        params.patternInlay &&
        colors.pattern.toLowerCase() !== colors.body.toLowerCase()));

  if (params.patternType !== 'none') {
    const {
      patternMode,
      patternDepth,
      patternEdgeMargin,
      patternLeftMargin,
      patternRightMargin,
      patternLinkLR,
      patternBottomMargin,
      patternTopMargin,
      patternFaces,
      patternRibWidth,
    } = params;

    const leftM = patternLeftMargin ?? patternEdgeMargin;
    const rightM = patternLinkLR ? leftM : (patternRightMargin ?? patternEdgeMargin);

    const boxAddParts: Manifold[] = [];
    const boxSubParts: Manifold[] = [];

    let topReserved = 0;
    if (lidType === 'inset') {
      topReserved = lidThickness + Math.min(1.6, Math.max(0.8, lidLipWidth)) + lidLipWidth;
    } else if (lidType === 'sliding') {
      topReserved = 1.6 + lidThickness + lidClearance;
    } else if (lidType === 'sliding_dovetail') {
      topReserved = lidThickness + 2.6;
    } else if (lidType === 'overfit') {
      topReserved = lidSkirtHeight;
    } else if (lidType === 'screw') {
      topReserved = lidSkirtHeight;
    }

    const vMin = bottomThickness + patternBottomMargin;
    const vMax = outerHeight - topReserved - patternTopMargin;
    const safeH = vMax - vMin;
    const vCenter = (vMin + vMax) / 2;

    const extrudeDepth =
      patternMode === 'through'
        ? wallThickness + 1.0
        : patternMode === 'deboss'
          ? patternDepth + 0.5
          : patternDepth + 0.3;

    // Wspólny rozmiar elementu dla wszystkich aktywnych ścianek w trybie "Ręczna ilość"
    let sharedCountCellSize: number | undefined = undefined;
    if (params.patternLayoutMode === 'count') {
      const cornerPad = Math.max(wallThickness, effectiveRadius);
      const activeWidths: number[] = [];
      const activeHeights: number[] = [];

      if (shape === 'rect' && safeH >= 4) {
        if (patternFaces.front || patternFaces.back) {
          const w = outerWidth - 2 * cornerPad - leftM - rightM;
          if (w >= 4) {
            activeWidths.push(w);
            activeHeights.push(safeH);
          }
        }
        if (patternFaces.left || patternFaces.right) {
          const w = outerDepth - 2 * cornerPad - leftM - rightM;
          if (w >= 4) {
            activeWidths.push(w);
            activeHeights.push(safeH);
          }
        }
      }
      if (patternFaces.bottom) {
        activeWidths.push(Math.max(4, innerWidth - 2 * patternEdgeMargin));
        activeHeights.push(Math.max(4, innerDepth - 2 * patternEdgeMargin));
      }
      if (patternFaces.lid && lidType !== 'none') {
        activeWidths.push(Math.max(4, dimensions.lidOuterWidth - 2 * patternEdgeMargin));
        activeHeights.push(Math.max(4, dimensions.lidOuterDepth - 2 * patternEdgeMargin));
      }

      if (activeWidths.length > 0) {
        const minW = Math.min(...activeWidths);
        const minH = Math.min(...activeHeights);
        const cx = Math.max(1, params.patternCountX);
        const cy = Math.max(1, params.patternCountY);
        const maxW = (minW - (cx - 1) * patternRibWidth) / cx;
        const maxH = (minH - (cy - 1) * patternRibWidth) / cy;
        sharedCountCellSize = Math.max(1, Math.min(Math.max(params.patternCellSize, 18), maxW, maxH));
      }
    }

    if (shape === 'rect' && safeH >= 4) {
      const cornerPad = Math.max(wallThickness, effectiveRadius);

      const fbMin = -outerWidth / 2 + cornerPad + leftM;
      const fbMax = outerWidth / 2 - cornerPad - rightM;
      const fbW = fbMax - fbMin;
      const fbCenterU = (fbMin + fbMax) / 2;

      if (fbW >= 4 && (patternFaces.front || patternFaces.back)) {
        let safeFBBase = CrossSection.square([fbW, safeH], true).translate([fbCenterU, vCenter]);
        if (params.dividersEnabled && params.colSplits.length > 0) {
          safeFBBase = maskDividerStrips2D(
            api,
            safeFBBase,
            innerWidth,
            safeH,
            params.colSplits,
            params.dividerThickness,
            patternRibWidth,
            vCenter
          );
        }

        if (params.scoopEnabled && params.scoopFaces !== 'left_right') {
          const sw = Math.min(params.scoopWidth, outerWidth - 16) + 2 * patternEdgeMargin;
          const sd = params.scoopDepth + params.patternTopMargin;
          const scoopMask = CrossSection.square([sw, sd * 2], true).translate([0, outerHeight]);
          const masked = safeFBBase.subtract(scoopMask);
          scoopMask.delete();
          safeFBBase.delete();
          safeFBBase = masked;
        }

        const applyFBPattern = (pat2d: CrossSection, isFront: boolean) => {
          const raw = pat2d.extrude(extrudeDepth);
          const rot = raw.rotate([90, 0, 0]);
          raw.delete();

          const yPos = isFront
            ? patternMode === 'through'
              ? -outerDepth / 2 + wallThickness + 0.5
              : patternMode === 'deboss'
                ? -outerDepth / 2 + patternDepth
                : -outerDepth / 2 + 0.3
            : patternMode === 'through'
              ? outerDepth / 2 + 0.5
              : patternMode === 'deboss'
                ? outerDepth / 2 + 0.5
                : outerDepth / 2 + patternDepth;

          const moved = rot.translate([0, yPos, 0]);
          rot.delete();
          if (patternMode === 'emboss') boxAddParts.push(moved);
          else boxSubParts.push(moved);
        };

        if (skadisAnchors.length === 0 || !patternFaces.back) {
          const patFB = buildPattern2D(
            api,
            safeFBBase,
            fbW,
            safeH,
            [fbCenterU, vCenter],
            params,
            sharedCountCellSize
          );
          if (patFB) {
            if (patternFaces.front) applyFBPattern(patFB, true);
            if (patternFaces.back) applyFBPattern(patFB, false);
            patFB.delete();
          }
        } else {
          if (patternFaces.front) {
            const patFront = buildPattern2D(
              api,
              safeFBBase,
              fbW,
              safeH,
              [fbCenterU, vCenter],
              params,
              sharedCountCellSize
            );
            if (patFront) {
              applyFBPattern(patFront, true);
              patFront.delete();
            }
          }
          if (patternFaces.back) {
            const safeBack = maskSkadisZones2D(
              api,
              safeFBBase.translate([0, 0]),
              skadisAnchors,
              params
            );
            const patBack = buildPattern2D(
              api,
              safeBack,
              fbW,
              safeH,
              [fbCenterU, vCenter],
              params,
              sharedCountCellSize
            );
            safeBack.delete();
            if (patBack) {
              applyFBPattern(patBack, false);
              patBack.delete();
            }
          }
        }

        safeFBBase.delete();
      }

      const lrMin = -outerDepth / 2 + cornerPad + leftM;
      const lrMax = outerDepth / 2 - cornerPad - rightM;
      const lrW = lrMax - lrMin;
      const lrCenterU = (lrMin + lrMax) / 2;
      if (lrW >= 4 && (patternFaces.left || patternFaces.right)) {
        let safeLR = CrossSection.square([lrW, safeH], true).translate([lrCenterU, vCenter]);
        if (params.dividersEnabled && params.rowSplits.length > 0) {
          safeLR = maskDividerStrips2D(
            api,
            safeLR,
            innerDepth,
            safeH,
            params.rowSplits,
            params.dividerThickness,
            patternRibWidth,
            vCenter
          );
        }

        if (params.scoopEnabled && params.scoopFaces === 'left_right') {
          const sw = Math.min(params.scoopWidth, outerDepth - 16) + 2 * patternEdgeMargin;
          const sd = params.scoopDepth + params.patternTopMargin;
          const scoopMask = CrossSection.square([sw, sd * 2], true).translate([0, outerHeight]);
          const masked = safeLR.subtract(scoopMask);
          scoopMask.delete();
          safeLR.delete();
          safeLR = masked;
        }

        const patLR = buildPattern2D(
          api,
          safeLR,
          lrW,
          safeH,
          [lrCenterU, vCenter],
          params,
          sharedCountCellSize
        );
        safeLR.delete();

        if (patLR) {
          const rawLR = patLR.extrude(extrudeDepth);
          const rotStep = rawLR.rotate([90, 0, 0]);
          const rotLR = rotStep.rotate([0, 0, 90]);
          patLR.delete();
          rawLR.delete();
          rotStep.delete();

          if (patternFaces.left) {
            const xPos =
              patternMode === 'through'
                ? -outerWidth / 2 - 0.5
                : patternMode === 'deboss'
                  ? -outerWidth / 2 - 0.5
                  : -outerWidth / 2 - patternDepth;
            const moved = rotLR.translate([xPos, 0, 0]);
            if (patternMode === 'emboss') boxAddParts.push(moved);
            else boxSubParts.push(moved);
          }

          if (patternFaces.right) {
            const xPos =
              patternMode === 'through'
                ? outerWidth / 2 - wallThickness - 0.5
                : patternMode === 'deboss'
                  ? outerWidth / 2 - patternDepth
                  : outerWidth / 2 - 0.3;
            const moved = rotLR.translate([xPos, 0, 0]);
            if (patternMode === 'emboss') boxAddParts.push(moved);
            else boxSubParts.push(moved);
          }

          rotLR.delete();
        }
      }
    }

    // Dno
    if (patternFaces.bottom) {
      let safeBot = innerSection.offset(-patternEdgeMargin, 'Round', 2, 24).simplify(1e-4);
      if (params.dividersEnabled) {
        const divMasks: CrossSection[] = [];
        const maskW = params.dividerThickness + 2 * patternRibWidth;
        for (const f of params.colSplits) {
          const x = -innerWidth / 2 + f * innerWidth;
          divMasks.push(CrossSection.square([maskW, innerDepth + 2], true).translate([x, 0]));
        }
        for (const f of params.rowSplits) {
          const y = -innerDepth / 2 + f * innerDepth;
          divMasks.push(CrossSection.square([innerWidth + 2, maskW], true).translate([0, y]));
        }
        if (divMasks.length > 0) {
          const combined = CrossSection.union(divMasks);
          for (const m of divMasks) m.delete();
          const masked = safeBot.subtract(combined);
          combined.delete();
          safeBot.delete();
          safeBot = masked;
        }
      }

      const patBot = buildPattern2D(
        api,
        safeBot,
        Math.max(0, innerWidth - 2 * patternEdgeMargin),
        Math.max(0, innerDepth - 2 * patternEdgeMargin),
        [0, 0],
        params,
        sharedCountCellSize
      );
      safeBot.delete();

      if (patBot) {
        const botDepth =
          patternMode === 'through'
            ? bottomThickness + 1.0
            : patternMode === 'deboss'
              ? patternDepth + 0.5
              : patternDepth + 0.3;
        const rawBot = patBot.extrude(botDepth);
        patBot.delete();

        const zPos = patternMode === 'emboss' ? bottomThickness - 0.3 : -0.5;
        const moved = rawBot.translate([0, 0, zPos]);
        rawBot.delete();

        if (patternMode === 'emboss') boxAddParts.push(moved);
        else boxSubParts.push(moved);
      }
    }

    if (boxSubParts.length > 0) {
      const allSub = Manifold.union(boxSubParts);
      for (const p of boxSubParts) p.delete();

      if (separatePatternColor && patternMode === 'deboss') {
        const inlay = boxManifold.intersect(allSub);
        if (!inlay.isEmpty()) patternColorParts.push(inlay);
        else inlay.delete();
      }

      const nextBox = boxManifold.subtract(allSub);
      boxManifold.delete();
      allSub.delete();
      boxManifold = nextBox;
    }

    if (boxAddParts.length > 0) {
      const allAdd = Manifold.union(boxAddParts);
      for (const p of boxAddParts) p.delete();

      if (separatePatternColor && patternMode === 'emboss') {
        const relief = allAdd.subtract(boxManifold);
        if (!relief.isEmpty()) patternColorParts.push(relief);
        else relief.delete();
        allAdd.delete();
      } else {
        const nextBox = boxManifold.add(allAdd);
        boxManifold.delete();
        allAdd.delete();
        boxManifold = nextBox;
      }
    }
  }

  // Grawerowanie napisów / ikon na dowolnej płaszczyźnie korpusu lub dna
  const textRes = applyBodyTextEngrave(
    api,
    boxManifold,
    params,
    dimensions,
    effectiveRadius,
    textVector
  );
  boxManifold = textRes.box;
  const lidTextPending = textRes.lidTextPending;

  // Przegrody organizera
  let dividersManifold = buildDividersManifold(
    api,
    params,
    dimensions,
    innerSection,
    effectiveBottomZ
  );

  // Budowanie zakrętki gwintowanej lub pokrywki na zawiasie
  let screwLidManifold: Manifold | null = null;
  if (lidType === 'screw') {
    const screwRes = applyScrewClosure(api, boxManifold, params, dimensions);
    boxManifold = screwRes.box;
    screwLidManifold = screwRes.lid;
  }

  let hingeRes: ReturnType<typeof buildHingeLidParts> | null = null;
  if (lidType === 'hinge') {
    hingeRes = buildHingeLidParts(api, params, dimensions, outerSection, viewMode);
    if (hingeRes.boxAdd) {
      const nextBox = boxManifold.add(hingeRes.boxAdd);
      boxManifold.delete();
      hingeRes.boxAdd.delete();
      boxManifold = nextBox;
    }
  }

  // Zaczepy IKEA Skadis (gniazda lub zintegrowane haki na tylnej ściance)
  const skadisParts = buildSkadisParts(api, params, dimensions, skadisAnchors, viewMode);
  if (skadisParts.boxAdd) {
    const nextBox = boxManifold.add(skadisParts.boxAdd);
    boxManifold.delete();
    skadisParts.boxAdd.delete();
    boxManifold = nextBox;
  }

  // Rozdzielenie dna i korpusu oraz paska wysokości (bez nakładania)
  let bottomManifold: Manifold | null = null;
  let bodyManifold: Manifold = boxManifold;

  if (colors.bottom.toLowerCase() !== colors.body.toLowerCase()) {
    const botSlabRaw = Manifold.cube([outerWidth + 4, outerDepth + 4, bottomThickness], true);
    const botSlab = botSlabRaw.translate([0, 0, bottomThickness / 2]);
    bottomManifold = bodyManifold.intersect(botSlab);
    const nextBody = bodyManifold.subtract(botSlab);
    bodyManifold.delete();
    bodyManifold = nextBody;
    botSlabRaw.delete();
    botSlab.delete();
  }

  let stripeManifold: Manifold | null = null;
  if (colors.stripeEnabled && colors.stripeHeight >= 0.4) {
    const stripeRaw = Manifold.cube([outerWidth + 20, outerDepth + 20, colors.stripeHeight], true);
    const stripeBox = stripeRaw.translate([0, 0, colors.stripeZ + colors.stripeHeight / 2]);
    stripeRaw.delete();

    const stripeBody = bodyManifold.intersect(stripeBox);
    const nextBody = bodyManifold.subtract(stripeBox);
    bodyManifold.delete();
    bodyManifold = nextBody;

    if (bottomManifold) {
      const stripeBot = bottomManifold.intersect(stripeBox);
      const nextBot = bottomManifold.subtract(stripeBox);
      bottomManifold.delete();
      bottomManifold = nextBot;
      stripeManifold = stripeBody.add(stripeBot);
      stripeBody.delete();
      stripeBot.delete();
    } else {
      stripeManifold = stripeBody;
    }

    stripeBox.delete();
  }

  // Budowanie pokrywki
  const lidResult = buildLidParts({
    api,
    params,
    dimensions,
    viewMode,
    outerSection,
    innerSection,
    bodyManifold,
    screwLidManifold,
    hingeRes,
    lidTextPending,
    textVector,
    qrMatrix,
  });
  bodyManifold = lidResult.bodyManifold;
  const lidManifold = lidResult.lidManifold;
  const lidPatternManifold = lidResult.lidPatternManifold;

  // Etap F: Wkładka wycięta pod obrys przedmiotu (Shadowfoam / Kaizen Insert)
  const insertTrayManifold = buildInsertTrayManifold(
    api,
    params,
    dimensions,
    innerSection,
    effectiveBottomZ,
    viewMode,
    insertContour
  );

  outerSection.delete();
  innerSection.delete();

  const parts: MeshPartData[] = [];
  let totalVolumeMm3 = 0;

  const pushPart = (name: string, color: string, m: Manifold | null) => {
    if (!m) return;
    if (m.isEmpty() || m.volume() < 0.001) {
      m.delete();
      return;
    }
    const data = extractMeshBuffers(m);
    m.delete();
    totalVolumeMm3 += data.volumeMm3;
    parts.push({ name, color, ...data });
  };

  if (colors.dualShellEnabled && innerShellManifold) {
    if (viewMode === 'exploded') {
      const lifted = innerShellManifold.translate([0, 0, 28]);
      innerShellManifold.delete();
      innerShellManifold = lifted;

      if (dividersManifold) {
        const divLifted = dividersManifold.translate([0, 0, 28]);
        dividersManifold.delete();
        dividersManifold = divLifted;
      }
    } else if (viewMode === 'print' && colors.dualShellSeparatePrint) {
      const shiftX = -(outerWidth + 16);
      const moved = innerShellManifold.translate([
        shiftX,
        0,
        -(bottomThickness * 0.5 + colors.dualShellClearance),
      ]);
      innerShellManifold.delete();
      innerShellManifold = moved;

      if (dividersManifold) {
        const divMoved = dividersManifold.translate([
          shiftX,
          0,
          -(bottomThickness * 0.5 + colors.dualShellClearance),
        ]);
        dividersManifold.delete();
        dividersManifold = divMoved;
      }
    }
  }

  if (params.split5Parts) {
    const splitRes = buildSplit5Parts(api, bodyManifold, params, dimensions, viewMode);
    bodyManifold.delete();
    pushPart('Dno', colors.bottom, splitRes.bottom);
    pushPart('Ściana Przód', colors.body, splitRes.front);
    pushPart('Ściana Tył', colors.body, splitRes.back);
    pushPart('Ściana Lewa', colors.body, splitRes.left);
    pushPart('Ściana Prawa', colors.body, splitRes.right);
  } else {
    pushPart('Korpus', colors.body, bodyManifold);
    pushPart('Wkładka wewnętrzna', colors.innerShellColor, innerShellManifold);
    pushPart('Dno', colors.bottom, bottomManifold);
    pushPart('Pasek', colors.stripeColor, stripeManifold);
  }
  pushPart('Przegrody', colors.dividers, dividersManifold);

  if (patternColorParts.length > 0) {
    const patCombined =
      patternColorParts.length === 1 ? patternColorParts[0] : Manifold.union(patternColorParts);
    if (patternColorParts.length > 1) {
      for (const p of patternColorParts) p.delete();
    }
    pushPart('Wzór', colors.pattern, patCombined);
  }

  pushPart('Pokrywka', colors.lid, lidManifold);
  pushPart('Wzór pokrywki', colors.pattern, lidPatternManifold);
  pushPart('Zaczepy Skadis', colors.body, skadisParts.clipsPart);
  pushPart('Wkładka pod przedmiot', colors.innerShellColor, insertTrayManifold);

  const drawerFrame = buildDrawerFrameManifold(api, params, dimensions);
  pushPart('Obudowa szufladek', colors.dividers, drawerFrame);

  const clipParts = buildCornerClipParts(api, params, dimensions, viewMode);
  pushPart('Łącznik 4 rogów', colors.dividers, clipParts.clip4);
  pushPart('Łącznik 2 ścianek', colors.dividers, clipParts.clip2);

  return { parts, totalVolumeMm3 };
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const {
    requestId,
    params,
    viewMode,
    purpose = 'preview',
    toleranceTarget = 'lid',
    textVector,
    insertContour,
    qrMatrix,
  } = event.data;
  const startedAt = performance.now();
  const validation = validateBoxParams(params);

  if (purpose === 'export-tolerance-stl') {
    try {
      const api = await getManifoldApi();
      const { parts, totalVolumeMm3 } = buildToleranceTestParts(
        api,
        params,
        toleranceTarget
      );
      const buildTimeMs = Math.round(performance.now() - startedAt);
      const transferables: Transferable[] = [];
      for (const part of parts) {
        transferables.push(part.positions.buffer, part.indices.buffer);
      }
      const response: WorkerResponse = {
        requestId,
        purpose,
        parts,
        dimensions: validation.dimensions,
        totalVolumeMm3,
        buildTimeMs,
      };
      self.postMessage(response, transferables);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Błąd generowania próbki testowej.';
      const response: WorkerResponse = {
        requestId,
        purpose,
        parts: [],
        dimensions: validation.dimensions,
        totalVolumeMm3: 0,
        buildTimeMs: Math.round(performance.now() - startedAt),
        error: message,
      };
      self.postMessage(response);
    }
    return;
  }

  if (!validation.valid) {
    const response: WorkerResponse = {
      requestId,
      purpose: purpose as WorkerPurpose,
      parts: [],
      dimensions: validation.dimensions,
      totalVolumeMm3: 0,
      buildTimeMs: 0,
      error: validation.errors[0],
    };
    self.postMessage(response);
    return;
  }

  try {
    const api = await getManifoldApi();
    const { parts, totalVolumeMm3 } = buildGeometry(
      api,
      params,
      viewMode,
      textVector,
      insertContour,
      qrMatrix
    );
    const buildTimeMs = Math.round(performance.now() - startedAt);

    const transferables: Transferable[] = [];
    for (const part of parts) {
      transferables.push(part.positions.buffer, part.indices.buffer);
    }

    const response: WorkerResponse = {
      requestId,
      purpose: purpose as WorkerPurpose,
      parts,
      dimensions: validation.dimensions,
      totalVolumeMm3,
      buildTimeMs,
    };

    self.postMessage(response, transferables);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Nieznany błąd podczas generowania geometrii.';
    const response: WorkerResponse = {
      requestId,
      purpose: purpose as WorkerPurpose,
      parts: [],
      dimensions: validation.dimensions,
      totalVolumeMm3: 0,
      buildTimeMs: Math.round(performance.now() - startedAt),
      error: message,
    };
    self.postMessage(response);
  }
};
