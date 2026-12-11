import Module, { type ManifoldToplevel, type CrossSection } from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { BoxParams, MeshPartData, WorkerRequest, WorkerResponse } from '../types/cad';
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
  api: ManifoldToplevel,
  manifold: InstanceType<ManifoldToplevel['Manifold']>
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

  // Verify api is referenced cleanly if needed
  void api;

  return { positions, indices, volumeMm3, triangleCount };
}

function buildBoxGeometry(api: ManifoldToplevel, params: BoxParams): {
  parts: MeshPartData[];
  totalVolumeMm3: number;
} {
  const { dimensions } = validateBoxParams(params);
  const { outerWidth, outerDepth, outerHeight } = dimensions;
  const { wallThickness, bottomThickness, cornerRadius, shape } = params;

  const outerSection = createBaseCrossSection(api, outerWidth, outerDepth, cornerRadius, shape);
  const innerSection = outerSection.offset(-wallThickness, 'Round', 2, 32).simplify(1e-4);

  const outerSolid = outerSection.extrude(outerHeight);
  // Extra 1 mm above outerHeight ensures clean boolean subtraction at the top face
  const cavityHeight = outerHeight - bottomThickness + 1;
  const innerRaw = innerSection.extrude(cavityHeight);
  const innerCavity = innerRaw.translate([0, 0, bottomThickness]);

  const boxManifold = outerSolid.subtract(innerCavity);

  outerSection.delete();
  innerSection.delete();
  outerSolid.delete();
  innerRaw.delete();
  innerCavity.delete();

  const { positions, indices, volumeMm3, triangleCount } = extractMeshBuffers(api, boxManifold);
  boxManifold.delete();

  return {
    parts: [
      {
        name: 'Korpus',
        color: '#3b82f6',
        positions,
        indices,
        volumeMm3,
        triangleCount,
      },
    ],
    totalVolumeMm3: volumeMm3,
  };
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { requestId, params } = event.data;
  const startedAt = performance.now();
  const validation = validateBoxParams(params);

  if (!validation.valid) {
    const response: WorkerResponse = {
      requestId,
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
    const { parts, totalVolumeMm3 } = buildBoxGeometry(api, params);
    const buildTimeMs = Math.round(performance.now() - startedAt);

    const transferables: Transferable[] = [];
    for (const part of parts) {
      transferables.push(part.positions.buffer, part.indices.buffer);
    }

    const response: WorkerResponse = {
      requestId,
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
      parts: [],
      dimensions: validation.dimensions,
      totalVolumeMm3: 0,
      buildTimeMs: Math.round(performance.now() - startedAt),
      error: message,
    };
    self.postMessage(response);
  }
};
