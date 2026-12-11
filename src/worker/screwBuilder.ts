import type { CrossSection, Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { BoxParams, ComputedDimensions } from '../types/cad';

function makeHelixThreadProfile(
  api: ManifoldToplevel,
  baseRadius: number,
  threadDepth: number,
  starts = 4
): CrossSection {
  const { CrossSection } = api;
  const segments = 96;
  const pts: Vec2[] = [];
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const r = baseRadius + threadDepth * (0.5 + 0.5 * Math.cos(starts * theta));
    pts.push([r * Math.cos(theta), r * Math.sin(theta)]);
  }
  return new CrossSection([pts]);
}

function makeKnurledCylinderSection(
  api: ManifoldToplevel,
  outerRadius: number,
  grooveDepth = 0.55
): CrossSection {
  const { CrossSection } = api;
  const flutes = Math.max(24, Math.min(72, Math.round(outerRadius * 1.1)));
  const segs = flutes * 2;
  const pts: Vec2[] = [];
  for (let i = 0; i < segs; i++) {
    const theta = (i / segs) * Math.PI * 2;
    const r = i % 2 === 0 ? outerRadius : outerRadius - grooveDepth;
    pts.push([r * Math.cos(theta), r * Math.sin(theta)]);
  }
  return new CrossSection([pts]);
}

export function applyScrewClosure(
  api: ManifoldToplevel,
  boxManifold: Manifold,
  params: BoxParams,
  dimensions: ComputedDimensions
): { box: Manifold; lid: Manifold } {
  const { CrossSection, Manifold } = api;
  const outerR = dimensions.outerWidth / 2;
  const innerR = dimensions.innerWidth / 2;
  const outerH = dimensions.outerHeight;
  const skirtH = params.lidSkirtHeight;
  const lidT = params.lidThickness;
  const clr = params.lidClearance;

  const threadDepth = Math.min(1.1, Math.max(0.65, outerR * 0.04));
  const lidMinWall = Math.max(1.0, params.wallThickness * 0.7);
  const femalePeakR = outerR - lidMinWall;
  const femaleBaseR = femalePeakR - threadDepth;
  const maleBaseR = femaleBaseR - clr;
  const neckInnerR = Math.max(3, maleBaseR - Math.max(1.2, params.wallThickness * 0.8));

  const threadH = Math.max(3, skirtH - 1.5);
  const twistPerMm = 180 / threadH; // 180° na pełnej wysokości gwintu (szybkie zamykanie)

  // 1. Odcinamy zewnętrzną ściankę korpusu w strefie gwintu i zastępujemy szyjką z gwintem
  const cutOuterRing = CrossSection.circle(outerR + 2, 72)
    .subtract(CrossSection.circle(maleBaseR, 72));
  const cutRaw = cutOuterRing.extrude(skirtH + 1);
  const cutRing = cutRaw.translate([0, 0, outerH - skirtH]);
  cutOuterRing.delete();
  cutRaw.delete();

  let nextBox = boxManifold.subtract(cutRing);
  cutRing.delete();

  // Wewnętrzne wzmocnienie szyjki (ze skosem 45° od spodu, jeśli neckInnerR < innerR)
  if (neckInnerR < innerR - 0.1) {
    const neckWallSec = CrossSection.circle(maleBaseR + 0.1, 72)
      .subtract(CrossSection.circle(neckInnerR, 72));
    const neckRaw = neckWallSec.extrude(skirtH);
    const neck = neckRaw.translate([0, 0, outerH - skirtH]);
    const merged = nextBox.add(neck);
    nextBox.delete();
    nextBox = merged;
    neckWallSec.delete();
    neckRaw.delete();
    neck.delete();

    // Skos 45° pod szyjką (3 schodki)
    const diffR = innerR - neckInnerR;
    const steps = 3;
    for (let s = 1; s < steps; s++) {
      const rIn = neckInnerR + (s * diffR) / steps;
      const stepH = diffR / steps;
      const stepSec = CrossSection.circle(innerR + 0.1, 72).subtract(CrossSection.circle(rIn, 72));
      const stepRaw = stepSec.extrude(stepH + 0.05);
      const step = stepRaw.translate([0, 0, outerH - skirtH - s * stepH]);
      const m2 = nextBox.add(step);
      nextBox.delete();
      nextBox = m2;
      stepSec.delete();
      stepRaw.delete();
      step.delete();
    }
  }

  // Męski gwint wielozwojowy na szyjce
  const maleProf = makeHelixThreadProfile(api, maleBaseR - 0.15, threadDepth + 0.15, 4);
  const maleThreadRaw = maleProf.extrude(threadH, 48, threadH * twistPerMm);
  const maleThread = maleThreadRaw.translate([0, 0, outerH - skirtH + 0.8]);
  const maleCoreCut = Manifold.cylinder(threadH + 2, neckInnerR, neckInnerR, 72).translate([
    0,
    0,
    outerH - skirtH,
  ]);
  const cleanThread = maleThread.subtract(maleCoreCut);
  const boxWithThread = nextBox.add(cleanThread);
  nextBox.delete();
  maleProf.delete();
  maleThreadRaw.delete();
  maleThread.delete();
  maleCoreCut.delete();
  cleanThread.delete();

  // Opcjonalne radełkowanie dolnej części korpusu przy wzorze 'knurl'
  let finalBox = boxWithThread;
  if (params.patternType === 'knurl') {
    const knurlH = Math.max(4, outerH - skirtH - 4);
    const knurlSec = makeKnurledCylinderSection(api, outerR + 0.15, 0.7);
    const outerSmooth = CrossSection.circle(outerR + 2, 72);
    const knurlCutSec = outerSmooth.subtract(knurlSec);
    const knurlCutRaw = knurlCutSec.extrude(knurlH);
    const knurlCut = knurlCutRaw.translate([0, 0, 2]);
    const knurledBox = finalBox.subtract(knurlCut);
    finalBox.delete();
    knurlSec.delete();
    outerSmooth.delete();
    knurlCutSec.delete();
    knurlCutRaw.delete();
    knurlCut.delete();
    finalBox = knurledBox;
  }

  // 2. Zakrętka (zawsze z subtelnym lub pełnym radełkowaniem na obwodzie do chwytu)
  const useKnurlGrip = params.patternType === 'knurl';
  const lidOuterSec = useKnurlGrip
    ? makeKnurledCylinderSection(api, outerR, 0.7)
    : makeKnurledCylinderSection(api, outerR, 0.35);
  const lidSolid = lidOuterSec.extrude(skirtH + lidT);
  lidOuterSec.delete();

  const femaleProf = makeHelixThreadProfile(api, femaleBaseR, threadDepth, 4);
  const cutH = skirtH + 0.2;
  const femaleCutRaw = femaleProf.extrude(cutH, 52, cutH * twistPerMm);
  const femaleCut = femaleCutRaw.translate([0, 0, -0.2]);
  const lid = lidSolid.subtract(femaleCut);

  lidSolid.delete();
  femaleProf.delete();
  femaleCutRaw.delete();
  femaleCut.delete();

  return { box: finalBox, lid };
}
