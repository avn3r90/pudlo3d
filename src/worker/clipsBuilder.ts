import type { CrossSection, Manifold, ManifoldToplevel } from 'manifold-3d';
import type { BoxParams, ComputedDimensions, ViewMode } from '../types/cad';

function roundedSquare(api: ManifoldToplevel, size: number, r: number): CrossSection {
  const { CrossSection } = api;
  const maxR = size / 2 - 0.1;
  const rad = Math.max(0, Math.min(r, maxR));
  if (rad <= 0.05) {
    return CrossSection.square([size, size], true);
  }
  const inner = CrossSection.square([size - 2 * rad, size - 2 * rad], true);
  const rounded = inner.offset(rad, 'Round', 2, 20).simplify(1e-4);
  inner.delete();
  return rounded;
}

function makeCornerWall2D(
  api: ManifoldToplevel,
  wallT: number,
  cornerR: number,
  clearance: number
): CrossSection {
  const boxSize = 70;
  const outer = roundedSquare(api, boxSize, cornerR);
  const inner = outer.offset(-wallT, 'Round', 2, 20).simplify(1e-4);
  const wallRing = outer.subtract(inner);
  outer.delete();
  inner.delete();

  // Przesunięcie tak, aby narożnik (-boxSize/2, -boxSize/2) leżał w (0, 0)
  const shifted = wallRing.translate([boxSize / 2, boxSize / 2]);
  wallRing.delete();

  if (clearance > 0.005) {
    const widened = shifted.offset(clearance, 'Round', 2, 12).simplify(1e-4);
    shifted.delete();
    return widened;
  }
  return shifted;
}

function build4CornerClip(
  api: ManifoldToplevel,
  wallT: number,
  cornerR: number,
  height: number,
  arm: number,
  clipT: number,
  clearance: number
): Manifold {
  const { CrossSection } = api;

  const q1 = makeCornerWall2D(api, wallT, cornerR, clearance);
  const q2 = q1.rotate(90);
  const q3 = q1.rotate(180);
  const q4 = q1.rotate(270);
  const allWalls2d = CrossSection.union([q1, q2, q3, q4]);
  q1.delete();
  q2.delete();
  q3.delete();
  q4.delete();

  const slotW = wallT * 2 + clearance * 2;
  const outerArmW = slotW + clipT * 2;
  const barX = CrossSection.square([arm * 2, outerArmW], true);
  const barY = CrossSection.square([outerArmW, arm * 2], true);
  const centerPad = CrossSection.square(
    [outerArmW + Math.min(cornerR, 12) * 0.7, outerArmW + Math.min(cornerR, 12) * 0.7],
    true
  );
  const cap2d = CrossSection.union([barX, barY, centerPad]);
  barX.delete();
  barY.delete();
  centerPad.delete();

  const totalH = height + clipT;
  const cap3d = cap2d.extrude(totalH);
  cap2d.delete();

  const walls3d = allWalls2d.extrude(height + 0.2).translate([0, 0, -0.1]);
  allWalls2d.delete();

  const clip = cap3d.subtract(walls3d);
  cap3d.delete();
  walls3d.delete();

  // Do druku (płaskim daszkiem w dół na stół, zero podpór)
  const flipped = clip.rotate([180, 0, 0]).translate([0, 0, totalH]);
  clip.delete();
  return flipped;
}

function build2WallClip(
  api: ManifoldToplevel,
  wallT: number,
  height: number,
  arm: number,
  clipT: number,
  clearance: number
): Manifold {
  const { CrossSection } = api;

  const len = arm * 1.6;
  const slotW = wallT * 2 + clearance * 2;
  const outerW = slotW + clipT * 2;
  const totalH = height + clipT;

  const cap2d = CrossSection.square([outerW, len], true);
  const cap3d = cap2d.extrude(totalH);
  cap2d.delete();

  const slotLeft = CrossSection.square([wallT + clearance * 2, len + 2], true).translate([
    -(wallT / 2),
    0,
  ]);
  const slotRight = CrossSection.square([wallT + clearance * 2, len + 2], true).translate([
    wallT / 2,
    0,
  ]);
  const slots2d = slotLeft.add(slotRight);
  slotLeft.delete();
  slotRight.delete();

  const slots3d = slots2d.extrude(height + 0.2).translate([0, 0, -0.1]);
  slots2d.delete();

  const clip = cap3d.subtract(slots3d);
  cap3d.delete();
  slots3d.delete();

  const flipped = clip.rotate([180, 0, 0]).translate([0, 0, totalH]);
  clip.delete();
  return flipped;
}

export function buildCornerClipParts(
  api: ManifoldToplevel,
  params: BoxParams,
  dimensions: ComputedDimensions,
  viewMode: ViewMode
): { clip4: Manifold | null; clip2: Manifold | null } {
  const c = params.clips;
  if (!c || !c.enabled) {
    return { clip4: null, clip2: null };
  }

  const wallT = Math.max(
    0.8,
    c.useBoxDims ? params.wallThickness : c.targetWallThickness
  );
  const cornerR = Math.max(
    0,
    c.useBoxDims ? params.cornerRadius : c.targetCornerRadius
  );
  const height = Math.max(4, Math.min(40, c.height));
  const arm = Math.max(10, Math.min(45, c.armLength));
  const clipT = Math.max(1.0, Math.min(4.0, c.clipThickness));
  const clr = Math.max(0.05, Math.min(0.8, c.clearance));

  let clip4: Manifold | null = null;
  let clip2: Manifold | null = null;

  const baseX = -(dimensions.outerWidth / 2 + arm + 18);

  if (c.mode === '4_corners' || c.mode === 'both') {
    const raw4 = build4CornerClip(api, wallT, cornerR, height, arm, clipT, clr);
    const yOff = c.mode === 'both' ? arm + 10 : 0;
    clip4 = raw4.translate([baseX, yOff, 0]);
    raw4.delete();
  }

  if (c.mode === '2_walls' || c.mode === 'both') {
    const raw2 = build2WallClip(api, wallT, height, arm, clipT, clr);
    const yOff = c.mode === 'both' ? -(arm + 10) : 0;
    clip2 = raw2.translate([baseX, yOff, 0]);
    raw2.delete();
  }

  void viewMode;
  return { clip4, clip2 };
}
