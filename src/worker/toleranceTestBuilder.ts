import type { Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { BoxParams, MeshPartData, ToleranceTestTarget } from '../types/cad';

function manifoldToPart(name: string, color: string, m: Manifold): MeshPartData {
  const mesh = m.getMesh();
  const numVert = mesh.numVert;
  const positions = new Float32Array(numVert * 3);
  for (let i = 0; i < numVert; i++) {
    positions[i * 3] = mesh.vertProperties[i * mesh.numProp];
    positions[i * 3 + 1] = mesh.vertProperties[i * mesh.numProp + 1];
    positions[i * 3 + 2] = mesh.vertProperties[i * mesh.numProp + 2];
  }
  const indices = new Uint32Array(mesh.triVerts);
  return {
    name,
    color,
    positions,
    indices,
    volumeMm3: Math.max(0, m.volume()),
    triangleCount: indices.length / 3,
  };
}

function makeCenteredCube(api: ManifoldToplevel, x: number, y: number, z: number): Manifold {
  return api.Manifold.cube([x, y, z], true);
}

/**
 * Tworzy 1, 2 lub 3 nacięcia na przedniej krawędzi płytki testowej,
 * aby po wydruku łatwo rozróżnić warianty luzu:
 * 1 nacięcie = ciaśniej (-0.05 mm), 2 = obecnie, 3 = luźniej (+0.05 mm).
 */
function carveStepNotches(
  api: ManifoldToplevel,
  base: Manifold,
  slotCentersX: number[],
  frontY: number,
  topZ: number
): Manifold {
  let result = base;
  for (let idx = 0; idx < slotCentersX.length; idx++) {
    const cx = slotCentersX[idx];
    const count = idx + 1;
    const spacing = 2.6;
    const startX = cx - ((count - 1) * spacing) / 2;
    for (let n = 0; n < count; n++) {
      const notch = makeCenteredCube(api, 1.2, 3.2, 2.2).translate([
        startX + n * spacing,
        frontY + 1.0,
        topZ - 0.8,
      ]);
      const next = result.subtract(notch);
      result.delete();
      notch.delete();
      result = next;
    }
  }
  return result;
}

function extrudePolygon(api: ManifoldToplevel, pts: Vec2[], height: number): Manifold {
  const cs = api.CrossSection.ofPolygons([pts]);
  const solid = cs.extrude(height);
  cs.delete();
  return solid;
}

export function buildToleranceTestParts(
  api: ManifoldToplevel,
  params: BoxParams,
  target: ToleranceTestTarget
): { parts: MeshPartData[]; totalVolumeMm3: number } {
  const baseClr =
    target === 'split5' ? params.split5Clearance : params.lidClearance;
  const clearances = [
    Math.max(0.05, Math.round((baseClr - 0.05) * 100) / 100),
    Math.round(baseClr * 100) / 100,
    Math.round((baseClr + 0.05) * 100) / 100,
  ];

  const slotCentersX = [-24, 0, 24];
  const blockW = 74;
  const blockD = 26;
  const blockH = 10;

  let base = makeCenteredCube(api, blockW, blockD, blockH).translate([
    0,
    0,
    blockH / 2,
  ]);
  base = carveStepNotches(api, base, slotCentersX, -blockD / 2, blockH);

  let keyPart: Manifold;

  if (target === 'split5' && params.split5JointType === 'tslot') {
    const stemW = 4.2;
    const headW = 8.4;
    const neckD = 4.0;
    const headD = 4.5;

    for (let i = 0; i < 3; i++) {
      const c = clearances[i];
      const cx = slotCentersX[i];
      const sw = stemW + c * 2;
      const hw = headW + c * 2;
      const pts: Vec2[] = [
        [-sw / 2, blockD / 2 + 0.5],
        [sw / 2, blockD / 2 + 0.5],
        [sw / 2, blockD / 2 - neckD - c],
        [hw / 2, blockD / 2 - neckD - c],
        [hw / 2, blockD / 2 - neckD - headD - c * 2],
        [-hw / 2, blockD / 2 - neckD - headD - c * 2],
        [-hw / 2, blockD / 2 - neckD - c],
        [-sw / 2, blockD / 2 - neckD - c],
      ];
      const cut = extrudePolygon(api, pts, blockH + 1).translate([cx, 0, -0.5]);
      const next = base.subtract(cut);
      base.delete();
      cut.delete();
      base = next;
    }

    const keyPts: Vec2[] = [
      [-10, 0],
      [10, 0],
      [10, 8],
      [stemW / 2, 8],
      [stemW / 2, 8 + neckD],
      [headW / 2, 8 + neckD],
      [headW / 2, 8 + neckD + headD],
      [-headW / 2, 8 + neckD + headD],
      [-headW / 2, 8 + neckD],
      [-stemW / 2, 8 + neckD],
      [-stemW / 2, 8],
      [-10, 8],
    ];
    keyPart = extrudePolygon(api, keyPts, blockH - 0.4).translate([0, 22, 0]);
  } else if (
    (target === 'split5' && params.split5JointType === 'dovetail') ||
    (target === 'lid' && params.lidType === 'sliding_dovetail')
  ) {
    const neckW = 6.0;
    const tailW = 10.2;
    const depth = 7.5;

    for (let i = 0; i < 3; i++) {
      const c = clearances[i];
      const cx = slotCentersX[i];
      const pts: Vec2[] = [
        [-(neckW / 2 + c), blockD / 2 + 0.5],
        [neckW / 2 + c, blockD / 2 + 0.5],
        [tailW / 2 + c, blockD / 2 - depth - c],
        [-(tailW / 2 + c), blockD / 2 - depth - c],
      ];
      const cut = extrudePolygon(api, pts, blockH + 1).translate([cx, 0, -0.5]);
      const next = base.subtract(cut);
      base.delete();
      cut.delete();
      base = next;
    }

    const keyPts: Vec2[] = [
      [-10, 0],
      [10, 0],
      [10, 8],
      [neckW / 2, 8],
      [tailW / 2, 8 + depth],
      [-tailW / 2, 8 + depth],
      [-neckW / 2, 8],
      [-10, 8],
    ];
    keyPart = extrudePolygon(api, keyPts, blockH - 0.4).translate([0, 22, 0]);
  } else if (target === 'lid' && params.lidType === 'hinge') {
    const pinR = 2.0;
    for (let i = 0; i < 3; i++) {
      const c = clearances[i];
      const cx = slotCentersX[i];
      const hole = api.Manifold.cylinder(blockH + 1, pinR + c, pinR + c, 32)
        .translate([cx, 0, -0.5]);
      const slot = makeCenteredCube(api, (pinR + c) * 1.4, blockD / 2 + 1, blockH + 1)
        .translate([cx, blockD / 4, blockH / 2]);
      const cut = hole.add(slot);
      hole.delete();
      slot.delete();
      const next = base.subtract(cut);
      base.delete();
      cut.delete();
      base = next;
    }

    const pin = api.Manifold.cylinder(blockH - 0.4, pinR, pinR, 32).translate([
      0,
      30,
      0,
    ]);
    const arm = makeCenteredCube(api, 18, 6, blockH - 0.4).translate([
      9,
      30,
      (blockH - 0.4) / 2,
    ]);
    keyPart = pin.add(arm);
    pin.delete();
    arm.delete();
  } else {
    // Uniwersalny próbnik wsuwany / na rancie / nakładana / gwint: 3 gniazda prostokątne o szerokości bazowej 10 mm + 2*luz
    const plugW = 10.0;
    const plugD = 9.0;
    for (let i = 0; i < 3; i++) {
      const c = clearances[i];
      const cx = slotCentersX[i];
      const cut = makeCenteredCube(
        api,
        plugW + c * 2,
        plugD + c * 2 + 2,
        blockH + 1
      ).translate([cx, blockD / 2 - (plugD + c * 2) / 2 + 1, blockH / 2]);
      const next = base.subtract(cut);
      base.delete();
      cut.delete();
      base = next;
    }

    const handle = makeCenteredCube(api, 20, 8, blockH - 0.4).translate([
      0,
      26,
      (blockH - 0.4) / 2,
    ]);
    const tab = makeCenteredCube(api, plugW, plugD, blockH - 0.4).translate([
      0,
      26 + 4 + plugD / 2,
      (blockH - 0.4) / 2,
    ]);
    keyPart = handle.add(tab);
    handle.delete();
    tab.delete();
  }

  const combined = base.add(keyPart);
  base.delete();
  keyPart.delete();

  const part = manifoldToPart('Próbnik luzu', params.colors.body, combined);
  combined.delete();

  return {
    parts: [part],
    totalVolumeMm3: part.volumeMm3,
  };
}
