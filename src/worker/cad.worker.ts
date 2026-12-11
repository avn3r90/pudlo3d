import Module, { type ManifoldToplevel, type CrossSection, type Manifold } from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { BoxParams, MeshPartData, ViewMode, WorkerRequest, WorkerResponse } from '../types/cad';
import { validateBoxParams } from '../utils/validation';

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

function buildGeometry(
  api: ManifoldToplevel,
  params: BoxParams,
  viewMode: ViewMode
): {
  parts: MeshPartData[];
  totalVolumeMm3: number;
} {
  const { CrossSection, Manifold } = api;
  const { dimensions } = validateBoxParams(params);
  const { outerWidth, outerDepth, outerHeight, innerWidth, innerDepth, lidOuterWidth } = dimensions;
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
  } = params;

  const effectiveRadius =
    lidType === 'sliding' ? Math.min(cornerRadius, wallThickness * 1.5) : cornerRadius;

  const outerSection = createBaseCrossSection(api, outerWidth, outerDepth, effectiveRadius, shape);
  const innerSection = outerSection.offset(-wallThickness, 'Round', 2, 32).simplify(1e-4);

  const outerSolid = outerSection.extrude(outerHeight);
  const cavityHeight = outerHeight - bottomThickness + 1;
  const innerRaw = innerSection.extrude(cavityHeight);
  const innerCavity = innerRaw.translate([0, 0, bottomThickness]);

  let boxManifold = outerSolid.subtract(innerCavity);

  outerSolid.delete();
  innerRaw.delete();
  innerCavity.delete();

  // Dodatki do korpusu zależne od typu pokrywki
  if (lidType === 'inset') {
    // Wewnętrzny próg (rant) pod pokrywką, z 4-stopniowym skosem 45° od spodu (druk bez podpór)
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

    // Skos 45° pod progiem (4 schodki)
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
    const topLip = 1.6;
    const grooveDepth = wallThickness * 0.5;
    const zLidBottom = outerHeight - topLip - lidThickness;
    const slotH = lidThickness + lidClearance;

    // Rowek w lewej, prawej i tylnej ściance + otwarcie z przodu (-Y)
    const grooveW = innerWidth + 2 * grooveDepth;
    const grooveD = innerDepth + grooveDepth + wallThickness + 1;
    const grooveRaw = Manifold.cube([grooveW, grooveD, slotH], false);
    const grooveBox = grooveRaw.translate([
      -grooveW / 2,
      -outerDepth / 2 - 1,
      zLidBottom - lidClearance * 0.5,
    ]);

    // Wycięcie przedniej ścianki nad rowkiem, aby wsunąć pokrywkę
    const frontCutW = innerWidth + 2 * (grooveDepth - lidClearance);
    const frontCutRaw = Manifold.cube([frontCutW, wallThickness + 2, topLip + lidThickness + 2], false);
    const frontCut = frontCutRaw.translate([
      -frontCutW / 2,
      -outerDepth / 2 - 1,
      zLidBottom - lidClearance * 0.5,
    ]);

    const cutCombined = grooveBox.add(frontCut);
    const nextBox = boxManifold.subtract(cutCombined);
    boxManifold.delete();
    boxManifold = nextBox;

    grooveRaw.delete();
    grooveBox.delete();
    frontCutRaw.delete();
    frontCut.delete();
    cutCombined.delete();
  }

  // Przegrody organizera
  let dividersManifold: Manifold | null = null;
  if (params.dividersEnabled && (params.dividerCols > 1 || params.dividerRows > 1)) {
    let dividerTopZ = outerHeight;
    if (lidType === 'inset') {
      dividerTopZ = outerHeight - lidThickness - Math.min(1.6, Math.max(0.8, lidLipWidth)) - 0.4;
    } else if (lidType === 'sliding') {
      dividerTopZ = outerHeight - 1.6 - lidThickness - lidClearance - 0.4;
    }

    const dividerHeight = Math.max(2, dividerTopZ - bottomThickness);
    const strips: CrossSection[] = [];

    for (const frac of params.colSplits) {
      const x = -innerWidth / 2 + frac * innerWidth;
      const strip = CrossSection.square([params.dividerThickness, innerDepth + 2], true).translate([
        x,
        0,
      ]);
      strips.push(strip);
    }

    for (const frac of params.rowSplits) {
      const y = -innerDepth / 2 + frac * innerDepth;
      const strip = CrossSection.square([innerWidth + 2, params.dividerThickness], true).translate([
        0,
        y,
      ]);
      strips.push(strip);
    }

    if (strips.length > 0) {
      let combined2d = strips[0];
      for (let i = 1; i < strips.length; i++) {
        const next2d = combined2d.add(strips[i]);
        combined2d.delete();
        strips[i].delete();
        combined2d = next2d;
      }

      const rawDiv = combined2d.extrude(dividerHeight);
      const divTranslated = rawDiv.translate([0, 0, bottomThickness]);

      // Przytnij do wnętrza, aby uniknąć jakiegokolwiek nakładania ze ściankami
      const innerClipRaw = innerSection.extrude(dividerHeight);
      const innerClip = innerClipRaw.translate([0, 0, bottomThickness]);

      dividersManifold = divTranslated.intersect(innerClip);

      combined2d.delete();
      rawDiv.delete();
      divTranslated.delete();
      innerClipRaw.delete();
      innerClip.delete();
    }
  }

  // Budowanie pokrywki
  let lidManifold: Manifold | null = null;
  if (lidType === 'inset') {
    const lidSec = innerSection.offset(-lidClearance, 'Round', 2, 32).simplify(1e-4);
    let lid = lidSec.extrude(lidThickness);
    lidSec.delete();

    if (viewMode === 'assembled') {
      const moved = lid.translate([0, 0, outerHeight - lidThickness]);
      lid.delete();
      lid = moved;
    } else if (viewMode === 'exploded') {
      const moved = lid.translate([0, 0, outerHeight + 35]);
      lid.delete();
      lid = moved;
    } else {
      const moved = lid.translate([outerWidth / 2 + lidOuterWidth / 2 + 15, 0, 0]);
      lid.delete();
      lid = moved;
    }
    lidManifold = lid;
  } else if (lidType === 'overfit') {
    const lidOuterSec = outerSection
      .offset(lidClearance + wallThickness, 'Round', 2, 32)
      .simplify(1e-4);
    const lidInnerSec = outerSection.offset(lidClearance, 'Round', 2, 32).simplify(1e-4);

    const topCapRaw = lidOuterSec.extrude(lidThickness);
    const topCap = topCapRaw.translate([0, 0, lidSkirtHeight]);

    const skirtOuter = lidOuterSec.extrude(lidSkirtHeight + 0.1);
    const skirtInnerRaw = lidInnerSec.extrude(lidSkirtHeight + 0.2);
    const skirtInner = skirtInnerRaw.translate([0, 0, -0.1]);
    const skirt = skirtOuter.subtract(skirtInner);

    let lid = topCap.add(skirt);

    lidOuterSec.delete();
    lidInnerSec.delete();
    topCapRaw.delete();
    topCap.delete();
    skirtOuter.delete();
    skirtInnerRaw.delete();
    skirtInner.delete();
    skirt.delete();

    if (viewMode === 'assembled') {
      const moved = lid.translate([0, 0, outerHeight - lidSkirtHeight]);
      lid.delete();
      lid = moved;
    } else if (viewMode === 'exploded') {
      const moved = lid.translate([0, 0, outerHeight + 35]);
      lid.delete();
      lid = moved;
    } else {
      // Pozycja do druku: odwrócona deklem na stół (Z=0), bez podpór
      const flipped = lid.rotate([180, 0, 0]);
      const moved = flipped.translate([
        outerWidth / 2 + lidOuterWidth / 2 + 15,
        0,
        lidSkirtHeight + lidThickness,
      ]);
      lid.delete();
      flipped.delete();
      lid = moved;
    }
    lidManifold = lid;
  } else if (lidType === 'sliding') {
    const topLip = 1.6;
    const grooveDepth = wallThickness * 0.5;
    const zLidBottom = outerHeight - topLip - lidThickness;

    const lidW = innerWidth + 2 * (grooveDepth - lidClearance);
    const lidD = innerDepth + grooveDepth + wallThickness - lidClearance;
    const lidSec = CrossSection.square([lidW, lidD], true);
    let lid = lidSec.extrude(lidThickness);
    lidSec.delete();

    if (viewMode === 'assembled') {
      const yOffset = (lidD - outerDepth) / 2;
      const moved = lid.translate([0, yOffset, zLidBottom]);
      lid.delete();
      lid = moved;
    } else if (viewMode === 'exploded') {
      const yOffset = (lidD - outerDepth) / 2 - outerDepth * 0.65;
      const moved = lid.translate([0, yOffset, zLidBottom]);
      lid.delete();
      lid = moved;
    } else {
      const moved = lid.translate([outerWidth / 2 + lidW / 2 + 15, 0, 0]);
      lid.delete();
      lid = moved;
    }
    lidManifold = lid;
  }

  outerSection.delete();
  innerSection.delete();

  const parts: MeshPartData[] = [];
  let totalVolumeMm3 = 0;

  const boxData = extractMeshBuffers(boxManifold);
  boxManifold.delete();
  totalVolumeMm3 += boxData.volumeMm3;
  parts.push({
    name: 'Korpus',
    color: '#3b82f6',
    ...boxData,
  });

  if (dividersManifold) {
    const divData = extractMeshBuffers(dividersManifold);
    dividersManifold.delete();
    totalVolumeMm3 += divData.volumeMm3;
    parts.push({
      name: 'Przegrody',
      color: '#10b981',
      ...divData,
    });
  }

  if (lidManifold) {
    const lidData = extractMeshBuffers(lidManifold);
    lidManifold.delete();
    totalVolumeMm3 += lidData.volumeMm3;
    parts.push({
      name: 'Pokrywka',
      color: '#f59e0b',
      ...lidData,
    });
  }

  return { parts, totalVolumeMm3 };
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { requestId, params, viewMode, purpose = 'preview' } = event.data;
  const startedAt = performance.now();
  const validation = validateBoxParams(params);

  if (!validation.valid) {
    const response: WorkerResponse = {
      requestId,
      purpose,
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
    const { parts, totalVolumeMm3 } = buildGeometry(api, params, viewMode);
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
    const message = err instanceof Error ? err.message : 'Nieznany błąd podczas generowania geometrii.';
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
};
