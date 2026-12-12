import type { Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { BoxParams } from '../types/cad';

/**
 * Buduje bryłę uchwytu pokrywki na wysokości bazowej z=0 (w górę +Z, lub w dół -Z dla 'recess').
 */
export function buildLidHandleManifold(
  api: ManifoldToplevel,
  params: BoxParams
): { manifold: Manifold; isSubtract: boolean } | null {
  const { CrossSection, Manifold } = api;
  const { lidHandle } = params;
  if (!lidHandle.enabled || params.lidType === 'none') return null;

  const w = Math.max(6, lidHandle.width);
  const d = Math.max(4, lidHandle.depth);
  const h = Math.max(2, lidHandle.height);
  const ox = lidHandle.offsetX;
  const oy = lidHandle.offsetY;
  const overlap = 0.25;

  let m: Manifold;
  let isSubtract = false;

  switch (lidHandle.shape) {
    case 'recess': {
      // Wgłębienie na palec w pokrywce (w dół od górnej powierzchni)
      const r = Math.min(w, d) * 0.45;
      const base = CrossSection.square([Math.max(0.5, w - 2 * r), Math.max(0.5, d - 2 * r)], true);
      const sec = base.offset(r, 'Round', 2, 24).simplify(1e-4);
      base.delete();
      const raw = sec.extrude(h + 0.4);
      sec.delete();
      m = raw.translate([ox, oy, -h]);
      raw.delete();
      isSubtract = true;
      break;
    }

    case 'knob': {
      // Okrągła gałka z węższą nóżką
      const stemR = Math.max(2, (w * 0.35) / 2);
      const headR = w / 2;
      const stemH = Math.max(1.5, h * 0.55);
      const headH = Math.max(1.5, h - stemH);
      const stem = Manifold.cylinder(stemH + overlap, stemR, stemR, 32).translate([0, 0, -overlap]);
      const head = Manifold.cylinder(headH, stemR, headR, 32).translate([0, 0, stemH]);
      const combined = stem.add(head);
      stem.delete();
      head.delete();
      m = combined.translate([ox, oy, 0]);
      combined.delete();
      break;
    }

    case 'cylinder': {
      // Zwykły walec pionowy
      const r = Math.max(2, w / 2);
      m = Manifold.cylinder(h + overlap, r, r, 48).translate([ox, oy, -overlap]);
      break;
    }

    case 'hex_knob': {
      // Sześciokątna gałka
      const stemR = Math.max(2, (w * 0.38) / 2);
      const headR = w / 2;
      const stemH = Math.max(1.5, h * 0.5);
      const headH = Math.max(1.5, h - stemH);
      const stem = Manifold.cylinder(stemH + overlap, stemR, stemR, 6).translate([0, 0, -overlap]);
      const head = Manifold.cylinder(headH, headR * 0.85, headR, 6).translate([0, 0, stemH]);
      const combined = stem.add(head);
      stem.delete();
      head.delete();
      m = combined.translate([ox, oy, 0]);
      combined.delete();
      break;
    }

    case 'cone': {
      // Stożek / grzybek ze skosem 45° (bez podpór)
      const rBot = Math.max(2, w * 0.28);
      const rTop = Math.max(rBot + 1, w / 2);
      const raw = Manifold.cylinder(h + overlap, rBot, rTop, 36).translate([0, 0, -overlap]);
      m = raw.translate([ox, oy, 0]);
      raw.delete();
      break;
    }

    case 'tab': {
      // Płaska wypustka / język
      const r = Math.min(w, d) * 0.35;
      const base = CrossSection.square([Math.max(0.5, w - 2 * r), Math.max(0.5, d - 2 * r)], true);
      const sec = base.offset(r, 'Round', 2, 20).simplify(1e-4);
      base.delete();
      const raw = sec.extrude(h + overlap).translate([0, 0, -overlap]);
      sec.delete();
      m = raw.translate([ox, oy, 0]);
      raw.delete();
      break;
    }

    case 'chamfer_bar': {
      // Listwa trapezowa ze skosem 45° (bez podpór)
      const hw = d / 2;
      const topHw = hw + Math.min(h * 0.55, 4);
      const pts: Vec2[] = [
        [-hw, -overlap],
        [hw, -overlap],
        [topHw, h],
        [-topHw, h],
      ];
      const prof = new CrossSection([pts]);
      const raw = prof.extrude(w).translate([0, 0, -w / 2]);
      prof.delete();
      const r1 = raw.rotate([90, 0, 0]);
      const r2 = r1.rotate([0, 0, 90]);
      raw.delete();
      r1.delete();
      m = r2.translate([ox, oy, 0]);
      r2.delete();
      break;
    }

    case 't_handle': {
      // Uchwyt T (młoteczek)
      const stemW = Math.max(4, w * 0.32);
      const stemH = Math.max(2, h * 0.6);
      const barH = Math.max(2, h - stemH);
      const stem = Manifold.cube([stemW, d * 0.75, stemH + overlap], true).translate([
        0,
        0,
        (stemH - overlap) / 2,
      ]);
      const topBar = Manifold.cube([w, d, barH], true).translate([0, 0, stemH + barH / 2]);
      const combined = stem.add(topBar);
      stem.delete();
      topBar.delete();
      m = combined.translate([ox, oy, 0]);
      combined.delete();
      break;
    }

    case 'ring': {
      // Pierścień / oko uchwytu
      const outerR = Math.max(5, h / 2 + 1.5);
      const innerR = Math.max(2.5, outerR - Math.max(2.2, d * 0.35));
      const outerC = CrossSection.circle(outerR, 32);
      const innerC = CrossSection.circle(innerR, 24);
      const ring2d = outerC.subtract(innerC);
      outerC.delete();
      innerC.delete();
      const raw = ring2d.extrude(d).translate([0, 0, -d / 2]);
      ring2d.delete();
      const rotated = raw.rotate([90, 0, 0]);
      raw.delete();
      const lifted = rotated.translate([ox, oy, outerR - 1.2]);
      rotated.delete();
      m = lifted;
      break;
    }

    case 'arch': {
      // Łuk / mostek
      const barT = Math.max(2.5, Math.min(h * 0.4, d * 0.75));
      const outerR = Math.max(4, w / 2);
      const innerR = Math.max(1.5, outerR - barT);
      const outerC = CrossSection.circle(outerR, 32);
      const innerC = CrossSection.circle(innerR, 24);
      const clipRect = CrossSection.square([w + 4, outerR + 2], true).translate([
        0,
        (outerR + 2) / 2,
      ]);
      const ring = outerC.subtract(innerC);
      const arch2d = ring.intersect(clipRect);
      outerC.delete();
      innerC.delete();
      clipRect.delete();
      ring.delete();
      const raw = arch2d.extrude(d).translate([0, 0, -d / 2]);
      arch2d.delete();
      const rotated = raw.rotate([90, 0, 0]);
      raw.delete();
      const scaleZ = h / outerR;
      const scaled = rotated.scale([1, 1, scaleZ]);
      rotated.delete();
      m = scaled.translate([ox, oy, -overlap]);
      scaled.delete();
      break;
    }

    case 'bar':
    default: {
      // Klasyczny pałąk prosty (U-uchwyt)
      const postW = Math.max(3, Math.min(w * 0.22, d));
      const barH = Math.max(2.5, Math.min(h * 0.4, 5));
      const legH = Math.max(2, h - barH);
      const leftLeg = Manifold.cube([postW, d, legH + overlap], true).translate([
        -(w - postW) / 2,
        0,
        (legH - overlap) / 2,
      ]);
      const rightLeg = Manifold.cube([postW, d, legH + overlap], true).translate([
        (w - postW) / 2,
        0,
        (legH - overlap) / 2,
      ]);
      const topBar = Manifold.cube([w, d, barH], true).translate([0, 0, legH + barH / 2]);
      const combined = Manifold.union([leftLeg, rightLeg, topBar]);
      leftLeg.delete();
      rightLeg.delete();
      topBar.delete();
      m = combined.translate([ox, oy, 0]);
      combined.delete();
      break;
    }
  }

  return { manifold: m, isSubtract };
}
