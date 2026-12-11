import type { CrossSection, Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { BoxParams } from '../types/cad';

function roundedRectSection(
  api: ManifoldToplevel,
  w: number,
  d: number,
  r: number
): CrossSection {
  const hw = w / 2;
  const hd = d / 2;
  const rad = Math.min(r, hw - 0.1, hd - 0.1);
  const segs = 8;
  const pts: Vec2[] = [];
  const corners: Array<{ cx: number; cy: number; a0: number }> = [
    { cx: hw - rad, cy: -hd + rad, a0: -Math.PI / 2 },
    { cx: hw - rad, cy: hd - rad, a0: 0 },
    { cx: -hw + rad, cy: hd - rad, a0: Math.PI / 2 },
    { cx: -hw + rad, cy: -hd + rad, a0: Math.PI },
  ];
  for (const c of corners) {
    for (let i = 0; i <= segs; i++) {
      const a = c.a0 + (i / segs) * (Math.PI / 2);
      pts.push([c.cx + Math.cos(a) * rad, c.cy + Math.sin(a) * rad]);
    }
  }
  return api.CrossSection.ofPolygons([pts]);
}

function buildSingleFoot(api: ManifoldToplevel, withMagnets: boolean): Manifold {
  const { Manifold } = api;

  // Standardowa stopka Gridfinity 42 mm (wysokość całkowita 4.75 mm, skosy 45° bez podpór)
  const s0 = roundedRectSection(api, 35.6, 35.6, 0.8);
  const s1 = roundedRectSection(api, 37.2, 37.2, 1.6);
  const s2 = roundedRectSection(api, 41.5, 41.5, 3.75);

  const l0 = s0.extrude(0.01);
  const l1 = s1.extrude(0.01).translate([0, 0, 0.8]);
  const tier1 = Manifold.hull([l0, l1]);

  const tier2 = s1.extrude(1.8).translate([0, 0, 0.8]);

  const l2a = s1.extrude(0.01).translate([0, 0, 2.6]);
  const l2b = s2.extrude(0.01).translate([0, 0, 4.75]);
  const tier3 = Manifold.hull([l2a, l2b]);

  let foot = tier1.add(tier2).add(tier3);

  s0.delete();
  s1.delete();
  s2.delete();
  l0.delete();
  l1.delete();
  tier1.delete();
  tier2.delete();
  l2a.delete();
  l2b.delete();
  tier3.delete();

  if (withMagnets) {
    const magOff = 13.0;
    const holes: Manifold[] = [];
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        holes.push(
          Manifold.cylinder(2.5, 3.25, 3.25, 24).translate([
            sx * magOff,
            sy * magOff,
            -0.1,
          ])
        );
      }
    }
    const allHoles = Manifold.union(holes);
    for (const h of holes) h.delete();
    const withHoles = foot.subtract(allHoles);
    foot.delete();
    allHoles.delete();
    foot = withHoles;
  }

  return foot;
}

/**
 * Tworzy podstawę Gridfinity (siatka 42×42 mm, wysokość stopek 4.75 mm)
 * pod wybraną liczbę jednostek X × Y.
 */
export function buildGridfinityBase(
  api: ManifoldToplevel,
  params: BoxParams
): Manifold {
  const { Manifold } = api;
  const nx = Math.max(1, Math.min(6, Math.round(params.gridfinityUnitsX)));
  const ny = Math.max(1, Math.min(6, Math.round(params.gridfinityUnitsY)));

  const singleFoot = buildSingleFoot(api, params.gridfinityMagnets);
  const feet: Manifold[] = [];
  for (let ix = 0; ix < nx; ix++) {
    const cx = (ix - (nx - 1) / 2) * 42;
    for (let iy = 0; iy < ny; iy++) {
      const cy = (iy - (ny - 1) / 2) * 42;
      feet.push(singleFoot.translate([cx, cy, 0]));
    }
  }
  singleFoot.delete();

  if (feet.length === 1) return feet[0];
  const combined = Manifold.union(feet);
  for (const f of feet) f.delete();
  return combined;
}
