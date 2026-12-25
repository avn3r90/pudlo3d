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
import { buildLidHandleManifold } from './handleBuilder';
import { buildLidVentilationManifold } from './lidVentilationBuilder';
import { buildSplit5Parts } from './splitBoxBuilder';
import { applyScrewClosure } from './screwBuilder';
import { buildHingeLidParts } from './hingeBuilder';
import { buildToleranceTestParts } from './toleranceTestBuilder';
import { buildDrawerFrameManifold } from './drawerFrameBuilder';
import { buildSkadisReadyParts } from './skadisReadyModelsBuilder';
import { buildGridfinityBase } from './gridfinityBuilder';
import { buildCornerClipParts } from './clipsBuilder';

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

function createBaseCrossSection(
  api: ManifoldToplevel,
  width: number,
  depth: number,
  cornerRadius: number,
  shape: 'rect' | 'round'
): CrossSection {
  const { CrossSection } = api;

  if (shape === 'round') {
    const segments = Math.max(48, Math.min(128, Math.round(width * 1.5)));
    return CrossSection.circle(width / 2, segments);
  }

  const maxR = Math.min(width, depth) / 2 - 0.05;
  const r = Math.max(0, Math.min(cornerRadius, maxR));

  if (r <= 0.01) {
    return CrossSection.square([width, depth], true);
  }

  const innerW = Math.max(0.02, width - 2 * r);
  const innerD = Math.max(0.02, depth - 2 * r);
  const baseRect = CrossSection.square([innerW, innerD], true);
  const rounded = baseRect.offset(r, 'Round', 2, 32).simplify(1e-4);
  baseRect.delete();
  return rounded;
}

function extractMeshBuffers(
  manifold: Manifold
): { positions: Float32Array; indices: Uint32Array; volumeMm3: number; triangleCount: number } {
  const mesh = manifold.getMesh();
  const numVerts = mesh.vertProperties.length / mesh.numProp;
  const positions = new Float32Array(numVerts * 3);

  if (mesh.numProp === 3) {
    positions.set(mesh.vertProperties);
  } else {
    for (let i = 0; i < numVerts; i++) {
      const srcOffset = i * mesh.numProp;
      const dstOffset = i * 3;
      positions[dstOffset] = mesh.vertProperties[srcOffset];
      positions[dstOffset + 1] = mesh.vertProperties[srcOffset + 1];
      positions[dstOffset + 2] = mesh.vertProperties[srcOffset + 2];
    }
  }

  const indices = new Uint32Array(mesh.triVerts);
  const volumeMm3 = manifold.volume();
  const triangleCount = indices.length / 3;

  return { positions, indices, volumeMm3, triangleCount };
}

function maskDividerStrips2D(
  api: ManifoldToplevel,
  region: CrossSection,
  spanLength: number,
  regionHeight: number,
  splits: number[],
  dividerThickness: number,
  ribWidth: number,
  centerY: number
): CrossSection {
  if (splits.length === 0) return region;
  const { CrossSection } = api;
  const maskW = dividerThickness + 2 * ribWidth;
  const masks: CrossSection[] = [];
  for (const frac of splits) {
    const x = -spanLength / 2 + frac * spanLength;
    masks.push(CrossSection.square([maskW, regionHeight + 2], true).translate([x, centerY]));
  }
  const combinedMask = CrossSection.union(masks);
  for (const m of masks) m.delete();
  const result = region.subtract(combinedMask);
  combinedMask.delete();
  region.delete();
  return result;
}

function getLidSideAngle(side?: BoxParams['lidSide']): number {
  switch (side) {
    case 'back':
      return 180;
    case 'left':
      return -90;
    case 'right':
      return 90;
    default:
      return 0;
  }
}

function positionLidManifold(
  lid: Manifold,
  params: BoxParams,
  dimensions: ReturnType<typeof validateBoxParams>['dimensions'],
  viewMode: ViewMode
): Manifold {
  const { lidType, lidThickness, lidSkirtHeight, wallThickness, lidClearance } = params;
  const { outerWidth, outerDepth, innerWidth, innerDepth, lidOuterWidth } = dimensions;

  if (lidType === 'inset') {
    const z =
      viewMode === 'assembled'
        ? dimensions.outerHeight - lidThickness
        : viewMode === 'exploded'
          ? dimensions.outerHeight + 35
          : 0;
    const x = viewMode === 'print' ? outerWidth / 2 + lidOuterWidth / 2 + 15 : 0;
    if (x === 0 && z === 0) return lid;
    return lid.translate([x, 0, z]);
  }

  if (lidType === 'hinge') {
    const angleDeg = getLidSideAngle(params.lidSide);
    const isSideLR = params.lidSide === 'left' || params.lidSide === 'right';
    const pivotY = (isSideLR ? outerWidth : outerDepth) / 2 + 3.6;
    const pivotZ = dimensions.outerHeight - 2.0;
    if (viewMode === 'assembled') {
      return lid;
    }
    if (viewMode === 'exploded') {
      const canonical = angleDeg !== 0 ? lid.rotate([0, 0, -angleDeg]) : lid;
      const toOrigin = canonical.translate([0, -pivotY, -pivotZ]);
      if (angleDeg !== 0) canonical.delete();
      const rotated = toOrigin.rotate([-105, 0, 0]);
      const reopened = rotated.translate([0, pivotY, pivotZ]);
      toOrigin.delete();
      rotated.delete();
      if (angleDeg === 0) return reopened;
      const finalMesh = reopened.rotate([0, 0, angleDeg]);
      reopened.delete();
      return finalMesh;
    }
    const flipped = lid.rotate([180, 0, 0]);
    const extraPatternZ =
      params.patternType !== 'none' &&
      params.patternMode === 'emboss' &&
      params.patternFaces.lid
        ? params.patternDepth
        : 0;
    const extraHandleZ =
      params.lidHandle.enabled && params.lidHandle.shape !== 'recess'
        ? params.lidHandle.height
        : 0;
    const extraZ = Math.max(extraPatternZ, extraHandleZ);
    const moved = flipped.translate([
      outerWidth / 2 + lidOuterWidth / 2 + 16,
      0,
      dimensions.outerHeight + lidThickness + extraZ,
    ]);
    flipped.delete();
    return moved;
  }

  if (lidType === 'overfit' || lidType === 'screw') {
    if (viewMode === 'assembled') {
      return lid.translate([0, 0, dimensions.outerHeight - lidSkirtHeight]);
    }
    if (viewMode === 'exploded') {
      return lid.translate([0, 0, dimensions.outerHeight + 35]);
    }
    const flipped = lid.rotate([180, 0, 0]);
    const extraPatternZ =
      params.patternType !== 'none' &&
      params.patternMode === 'emboss' &&
      params.patternFaces.lid
        ? params.patternDepth
        : 0;
    const extraHandleZ =
      params.lidHandle.enabled && params.lidHandle.shape !== 'recess'
        ? params.lidHandle.height
        : 0;
    const extraZ = Math.max(extraPatternZ, extraHandleZ);
    const moved = flipped.translate([
      outerWidth / 2 + lidOuterWidth / 2 + 15,
      0,
      lidSkirtHeight + lidThickness + extraZ,
    ]);
    flipped.delete();
    return moved;
  }

  // sliding / sliding_dovetail
  const angleDeg = getLidSideAngle(params.lidSide);
  const isSideLR = params.lidSide === 'left' || params.lidSide === 'right';
  const sInnerW = isSideLR ? innerDepth : innerWidth;
  const sInnerD = isSideLR ? innerWidth : innerDepth;
  const sOuterD = isSideLR ? outerWidth : outerDepth;
  const rad = (angleDeg * Math.PI) / 180;

  if (lidType === 'sliding_dovetail') {
    const doveDepth = Math.min(lidThickness * 0.85, wallThickness * 0.55);
    const zLidBottom = dimensions.outerHeight - lidThickness;
    const lidD = sInnerD + doveDepth * 0.6 + wallThickness - lidClearance;
    const dy =
      viewMode === 'assembled'
        ? (lidD - sOuterD) / 2
        : (lidD - sOuterD) / 2 - sOuterD * 0.65;
    if (viewMode === 'assembled' || viewMode === 'exploded') {
      return lid.translate([-dy * Math.sin(rad), dy * Math.cos(rad), zLidBottom]);
    }
    const printSpanX = isSideLR ? lidD : lidOuterWidth;
    return lid.translate([outerWidth / 2 + printSpanX / 2 + 15, 0, 0]);
  }

  const topLip = 1.6;
  const grooveDepth = wallThickness * 0.5;
  const zLidBottom = dimensions.outerHeight - topLip - lidThickness;
  const lidW = sInnerW + 2 * (grooveDepth - lidClearance);
  const lidD = sInnerD + grooveDepth + wallThickness - lidClearance;

  if (viewMode === 'assembled' || viewMode === 'exploded') {
    const dy =
      viewMode === 'assembled'
        ? (lidD - sOuterD) / 2
        : (lidD - sOuterD) / 2 - sOuterD * 0.65;
    return lid.translate([-dy * Math.sin(rad), dy * Math.cos(rad), zLidBottom]);
  }
  const printSpanX = isSideLR ? lidD : lidW;
  return lid.translate([outerWidth / 2 + printSpanX / 2 + 15, 0, 0]);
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
  let lidTextPending = false;
  if (
    params.textEngrave.enabled &&
    textVector &&
    textVector.polygons.length > 0
  ) {
    const te = params.textEngrave;
    if (te.face === 'lid') {
      lidTextPending = true;
    } else if (shape === 'rect' || te.face === 'bottom') {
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

      // Wyliczenie dostępnego obszaru na docelowej ściance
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
      boxManifold = nextBox;
    }
  }

  // Przegrody organizera
  let dividersManifold: Manifold | null = null;
  if (params.dividersEnabled && (params.dividerCols > 1 || params.dividerRows > 1)) {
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

    if (strips.length > 0) {
      const combined2d = CrossSection.union(strips);
      for (const s of strips) s.delete();

      const rawDiv = combined2d.extrude(dividerHeight);
      const divTranslated = rawDiv.translate([0, 0, effectiveBottomZ]);

      const innerClipRaw = innerSection.extrude(dividerHeight);
      const innerClip = innerClipRaw.translate([0, 0, effectiveBottomZ]);

      dividersManifold = divTranslated.intersect(innerClip);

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
    }
  }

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
  let lidManifold: Manifold | null = null;
  let lidPatternManifold: Manifold | null = null;

  if (lidType !== 'none') {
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

    // Etap D: Magnesy neodymowe i zatrzask klikający (dla pudełek prostokątnych z pokrywką na rancie / nakładaną)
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
        const boxRimZ =
          lidType === 'inset' ? outerHeight - lidThickness : outerHeight;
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

    // Otwory wentylacyjne w pokrywce (paski / dziurki z ominięciem uchwytu)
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
          ? lidThickness + 1.0
          : te.mode === 'deboss'
            ? te.depth + 0.5
            : te.depth + 0.3;
      const rawText = text2d.extrude(d);
      text2d.delete();

      const zPos =
        te.mode === 'through'
          ? lidTopZ - lidThickness - 0.5
          : te.mode === 'deboss'
            ? lidTopZ - te.depth
            : lidTopZ - 0.3;
      const text3d = rawText.translate([0, 0, zPos]);
      rawText.delete();

      const nextLid = te.mode === 'emboss' ? lidManifold.add(text3d) : lidManifold.subtract(text3d);
      lidManifold.delete();
      text3d.delete();
      lidManifold = nextLid;
    }

    // Kod QR na pokrywce (wypukły relief, gotowy pod 2 kolory w 3MF)
    if (lidManifold && params.qrCode.enabled && qrMatrix && qrMatrix.length > 0) {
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
      if (squares.length > 0) {
        const qr2d = CrossSection.union(squares);
        for (const s of squares) s.delete();
        const qr3d = qr2d.extrude(qrH + 0.15).translate([0, 0, lidTopZ - 0.15]);
        qr2d.delete();
        lidPatternManifold = lidPatternManifold ? lidPatternManifold.add(qr3d) : qr3d;
        if (lidPatternManifold !== qr3d) qr3d.delete();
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
  }

  // Etap F: Wkładka wycięta pod obrys przedmiotu (Shadowfoam / Kaizen Insert)
  let insertTrayManifold: Manifold | null = null;
  if (
    params.insertCutout.enabled &&
    !params.split5Parts &&
    insertContour &&
    insertContour.polygons.length > 0
  ) {
    const ic = params.insertCutout;
    const traySec = innerSection.offset(-0.25, 'Round', 2, 32).simplify(1e-4);
    const maxAvailH = Math.max(4, outerHeight - effectiveBottomZ - 1);
    const cutoutDepth = Math.min(maxAvailH - 1.6, Math.max(2, ic.depthMm));
    const trayH = Math.min(maxAvailH, cutoutDepth + 2.0);
    let tray = traySec.extrude(trayH);

    const maxTargetLen = Math.max(12, Math.min(innerWidth - 6, ic.targetLengthMm));
    const scaledPolys = insertContour.polygons.map((loop) =>
      loop.map(([x, y]) => [x * maxTargetLen, y * maxTargetLen] as Vec2)
    );
    const rawItem2d = new CrossSection(scaledPolys, 'EvenOdd');
    const item2d =
      ic.clearanceMm > 0.01
        ? rawItem2d.offset(ic.clearanceMm, 'Round', 2, 16).simplify(1e-4)
        : rawItem2d;
    if (item2d !== rawItem2d) rawItem2d.delete();

    let itemCut = item2d.extrude(cutoutDepth + 0.6).translate([0, 0, trayH - cutoutDepth]);
    item2d.delete();

    if (ic.fingerNotch) {
      const notchR = Math.min(11, Math.max(6, maxTargetLen * 0.16));
      const notchCyl = Manifold.cylinder(cutoutDepth + 0.6, notchR, notchR, 24).translate([
        0,
        0,
        trayH - cutoutDepth,
      ]);
      const withNotch = itemCut.add(notchCyl);
      itemCut.delete();
      notchCyl.delete();
      itemCut = withNotch;
    }

    const carved = tray.subtract(itemCut);
    tray.delete();
    itemCut.delete();
    traySec.delete();

    if (viewMode === 'print') {
      insertTrayManifold = carved.translate([0, -(outerDepth + 16), 0]);
    } else if (viewMode === 'exploded') {
      insertTrayManifold = carved.translate([0, 0, effectiveBottomZ + 22]);
    } else {
      insertTrayManifold = carved.translate([0, 0, effectiveBottomZ]);
    }
    carved.delete();
  }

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
