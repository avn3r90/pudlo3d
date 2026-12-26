import type { CrossSection, Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { BoxParams } from '../types/cad';
import { withWasmScope } from './wasmScope';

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

  return withWasmScope((scope) => {
    // Standardowa stopka Gridfinity 42 mm (wysokość całkowita 4.75 mm, skosy 45° bez podpór)
    const s0 = scope.track(roundedRectSection(api, 35.6, 35.6, 0.8));
    const s1 = scope.track(roundedRectSection(api, 37.2, 37.2, 1.6));
    const s2 = scope.track(roundedRectSection(api, 41.5, 41.5, 3.75));

    const l0 = scope.track(s0.extrude(0.01));
    const l1 = scope.track(s1.extrude(0.01).translate([0, 0, 0.8]));
    const tier1 = scope.track(Manifold.hull([l0, l1]));

    const tier2 = scope.track(s1.extrude(1.8).translate([0, 0, 0.8]));

    const l2a = scope.track(s1.extrude(0.01).translate([0, 0, 2.6]));
    const l2b = scope.track(s2.extrude(0.01).translate([0, 0, 4.75]));
    const tier3 = scope.track(Manifold.hull([l2a, l2b]));

    let foot = scope.track(tier1.add(tier2).add(tier3));

    if (withMagnets) {
      const magOff = 13.0;
      const holes: Manifold[] = [];
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          holes.push(
            scope.track(
              Manifold.cylinder(2.5, 3.25, 3.25, 24).translate([
                sx * magOff,
                sy * magOff,
                -0.1,
              ])
            )
          );
        }
      }
      const allHoles = scope.track(Manifold.union(holes));
      foot = scope.track(foot.subtract(allHoles));
    }

    return scope.keep(foot);
  });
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

  return withWasmScope((scope) => {
    const singleFoot = scope.track(buildSingleFoot(api, params.gridfinityMagnets));
    const feet: Manifold[] = [];
    for (let ix = 0; ix < nx; ix++) {
      const cx = (ix - (nx - 1) / 2) * 42;
      for (let iy = 0; iy < ny; iy++) {
        const cy = (iy - (ny - 1) / 2) * 42;
        feet.push(scope.track(singleFoot.translate([cx, cy, 0])));
      }
    }

    if (feet.length === 1) return scope.keep(feet[0]);
    return scope.keep(Manifold.union(feet));
  });
}
