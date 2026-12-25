import type { BedSize, BoxParams, ComputedDimensions, ValidationResult } from '../types/cad';

export function makeEvenSplits(count: number): number[] {
  if (count <= 1) return [];
  const splits: number[] = [];
  for (let i = 1; i < count; i++) {
    splits.push(Math.round((i / count) * 1000) / 1000);
  }
  return splits;
}

export const DEFAULT_BOX_PARAMS: BoxParams = {
  shape: 'rect',
  dimensionMode: 'outer',
  width: 120,
  depth: 90,
  height: 55,
  wallThickness: 2.0,
  bottomThickness: 2.0,
  cornerRadius: 6.0,

  lidType: 'none',
  lidThickness: 2.0,
  lidClearance: 0.2,
  lidSkirtHeight: 10.0,
  lidLipWidth: 1.6,
  lidDetent: true,
  lidSide: 'front',
  lidHandle: {
    enabled: false,
    shape: 'arch',
    width: 28,
    depth: 10,
    height: 12,
    offsetX: 0,
    offsetY: 0,
  },
  lidVentilation: {
    enabled: false,
    shape: 'slots',
    direction: 'x',
    layout: 'full',
    width: 1.5,
    slotLength: 0,
    countPerRow: 3,
    rows: 6,
    gap: 3.0,
    margin: 4,
  },

  dividersEnabled: false,
  dividerCols: 2,
  dividerRows: 2,
  dividerThickness: 1.2,
  dividerHeightPercent: 100,
  colSplits: makeEvenSplits(2),
  rowSplits: makeEvenSplits(2),

  patternType: 'none',
  patternMode: 'through',
  patternInlay: false,
  patternEmbossSeparateColor: false,
  patternLayoutMode: 'fill',
  patternCountX: 3,
  patternCountY: 1,
  patternOffsetX: 0,
  patternOffsetY: 0,
  patternCellSize: 9.0,
  patternRibWidth: 2.2,
  patternRotation: 0,
  patternDepth: 0.8,
  patternEdgeMargin: 6.0,
  patternLeftMargin: 6.0,
  patternRightMargin: 6.0,
  patternLinkLR: true,
  patternBottomMargin: 6.0,
  patternTopMargin: 6.0,
  patternLinkTB: true,
  patternFaces: {
    front: true,
    back: true,
    left: true,
    right: true,
    bottom: false,
    lid: false,
  },
  patternZone: 'full',
  patternInvert: false,
  patternSoften: false,

  colors: {
    body: '#2563EB',
    bottom: '#16A34A',
    dividers: '#B8693D',
    lid: '#7C3AED',
    pattern: '#EAB308',
    stripeEnabled: false,
    stripeColor: '#F4F4F0',
    stripeZ: 22,
    stripeHeight: 6,
    dualShellEnabled: false,
    innerShellColor: '#6E7774',
    dualShellClearance: 0.2,
    dualShellSeparatePrint: true,
  },

  skadis: {
    enabled: false,
    mountMode: 'slide_in',
    slotWidth: 5.0,
    slotHeight: 15.0,
    boardThickness: 5.0,
    spacingX: 40.0,
    spacingY: 40.0,
    clearance: 0.2,
    rows: 1,
    disabledSlots: [],
    staggeredSupport: true,
  },

  scoopEnabled: false,
  scoopFaces: 'front_back',
  scoopWidth: 44,
  scoopDepth: 16,
  topRimEnabled: false,

  textEngrave: {
    enabled: false,
    text: 'PUDLO 3D 🔧',
    fontId: 'sans',
    face: 'front',
    mode: 'deboss',
    size: 11,
    depth: 0.8,
    alignX: 'center',
    alignY: 'center',
    offsetX: 0,
    offsetY: 0,
    margin: 6,
  },

  split5Parts: false,
  split5JointType: 'tslot',
  split5Clearance: 0.15,

  bottomChamferEnabled: false,
  dividerFingerScoop: false,
  stackingLipEnabled: false,

  magnetsEnabled: false,
  magnetDiameter: 6,
  magnetThickness: 2,
  snapFitEnabled: false,
  drawerFrameEnabled: false,
  drawerCols: 1,
  drawerRows: 2,
  drawerClearance: 0.4,

  gridfinityEnabled: false,
  gridfinityUnitsX: 2,
  gridfinityUnitsY: 2,
  gridfinityMagnets: true,

  insertCutout: {
    enabled: false,
    imageDataUrl: '',
    targetLengthMm: 65,
    depthMm: 10,
    clearanceMm: 0.4,
    threshold: 175,
    fingerNotch: true,
  },
  qrCode: {
    enabled: false,
    text: 'pudlo3d',
    sizeMm: 28,
    heightMm: 0.8,
  },
  nfcPocketEnabled: false,
  nfcDiameter: 26,

  clips: {
    enabled: false,
    mode: 'both',
    useBoxDims: false,
    targetWallThickness: 2.0,
    targetCornerRadius: 6.0,
    height: 12,
    armLength: 18,
    clipThickness: 1.8,
    clearance: 0.2,
  },

  skadisReady: {
    activeModel: 'none',
    disabledHooks: [],
    tiltDrawer: {
      width: 104.6,
      depth: 58,
      height: 86,
      wallThickness: 2.2,
      clearance: 0.4,
      tiltAngleDeg: 32,
      antiLiftLock: true,
    },
    pullDrawer: {
      width: 85,
      depth: 58,
      height: 60,
      wallThickness: 2.0,
      clearance: 0.3,
      includeLockPin: true,
    },
    modularBin: {
      width: 60,
      depth: 34,
      height: 50,
      frontHeight: 28,
      wallThickness: 2.0,
      interlockSides: true,
    },
    compactBox: {
      width: 75,
      depth: 77,
      height: 50,
      cornerRadius: 8,
      wallThickness: 2.2,
      frontScoop: false,
    },
    miniDrawer: {
      width: 39,
      depth: 60,
      height: 39,
      wallThickness: 1.8,
      clearance: 0.3,
    },
    storageTower: {
      side: 'left',
      levels: 4,
      width: 92,
      depth: 58,
      levelHeight: 20,
      wallThickness: 2.0,
      clearance: 0.3,
      includeDivider: false,
      includeLabel: true,
      antiLiftLock: false,
    },
  },
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeDimensions(params: BoxParams): ComputedDimensions {
  const isRound = params.shape === 'round';
  const w = params.width;
  const d = isRound ? params.width : params.depth;
  const h = params.height;
  const wall = params.wallThickness;
  const bottom = params.bottomThickness;

  const outerWidth = round2(
    params.gridfinityEnabled && !isRound && !params.split5Parts
      ? params.gridfinityUnitsX * 42 - 0.5
      : params.dimensionMode === 'outer'
        ? w
        : w + 2 * wall
  );
  const outerDepth = round2(
    params.gridfinityEnabled && !isRound && !params.split5Parts
      ? params.gridfinityUnitsY * 42 - 0.5
      : params.dimensionMode === 'outer'
        ? d
        : d + 2 * wall
  );
  const outerHeight = round2(params.dimensionMode === 'outer' ? h : h + bottom);
  const innerWidth = round2(outerWidth - 2 * wall);
  const innerDepth = round2(outerDepth - 2 * wall);
  const innerHeight = round2(params.dimensionMode === 'outer' ? h - bottom : h);

  let lidOuterWidth = 0;
  let lidOuterDepth = 0;
  let lidOuterHeight = 0;

  if (params.lidType === 'inset') {
    lidOuterWidth = round2(Math.max(0, innerWidth - 2 * params.lidClearance));
    lidOuterDepth = round2(Math.max(0, innerDepth - 2 * params.lidClearance));
    lidOuterHeight = round2(params.lidThickness);
  } else if (params.lidType === 'overfit') {
    lidOuterWidth = round2(outerWidth + 2 * params.lidClearance + 2 * wall);
    lidOuterDepth = round2(outerDepth + 2 * params.lidClearance + 2 * wall);
    lidOuterHeight = round2(params.lidThickness + params.lidSkirtHeight);
  } else if (params.lidType === 'sliding') {
    const grooveDepth = wall * 0.5;
    lidOuterWidth = round2(Math.max(0, innerWidth + 2 * (grooveDepth - params.lidClearance)));
    lidOuterDepth = round2(Math.max(0, innerDepth + grooveDepth + wall - params.lidClearance));
    lidOuterHeight = round2(params.lidThickness);
  } else if (params.lidType === 'sliding_dovetail') {
    const doveDepth = Math.min(params.lidThickness * 0.85, wall * 0.55);
    lidOuterWidth = round2(Math.max(0, innerWidth + 2 * (doveDepth - params.lidClearance)));
    lidOuterDepth = round2(Math.max(0, innerDepth + doveDepth * 0.6 + wall - params.lidClearance));
    lidOuterHeight = round2(params.lidThickness);
  } else if (params.lidType === 'screw') {
    lidOuterWidth = round2(outerWidth);
    lidOuterDepth = round2(outerDepth);
    lidOuterHeight = round2(params.lidThickness + params.lidSkirtHeight);
  } else if (params.lidType === 'hinge') {
    lidOuterWidth = round2(outerWidth);
    lidOuterDepth = round2(outerDepth + 8);
    lidOuterHeight = round2(params.lidThickness + 7);
  }

  return {
    outerWidth,
    outerDepth,
    outerHeight,
    innerWidth,
    innerDepth,
    innerHeight,
    lidOuterWidth,
    lidOuterDepth,
    lidOuterHeight,
  };
}

export function validateBoxParams(params: BoxParams, bedSize: BedSize = '256'): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const dimensions = computeDimensions(params);

  if (!Number.isFinite(params.width) || params.width <= 0) {
    errors.push('Szerokość musi być liczbą większą od 0 mm.');
  }
  if (params.shape === 'rect' && (!Number.isFinite(params.depth) || params.depth <= 0)) {
    errors.push('Głębokość musi być liczbą większą od 0 mm.');
  }
  if (!Number.isFinite(params.height) || params.height <= 0) {
    errors.push('Wysokość musi być liczbą większą od 0 mm.');
  }
  if (!Number.isFinite(params.wallThickness) || params.wallThickness < 0.4) {
    errors.push('Grubość ścian musi wynosić co najmniej 0,4 mm (szerokość jednej ścieżki dyszy).');
  }
  if (!Number.isFinite(params.bottomThickness) || params.bottomThickness < 0.4) {
    errors.push('Grubość dna musi wynosić co najmniej 0,4 mm.');
  }

  if (dimensions.innerWidth < 4 || dimensions.innerDepth < 4) {
    errors.push(
      'Ściany są zbyt grube względem rozmiaru pudełka — wnętrze musi mieć co najmniej 4 mm szerokości i głębokości.'
    );
  }

  if (dimensions.innerHeight < 2) {
    errors.push('Dno jest zbyt grube względem wysokości — wnętrze musi mieć co najmniej 2 mm wysokości.');
  }

  if (bedSize !== 'none') {
    const bedLimit = Number(bedSize);
    if (dimensions.outerWidth > bedLimit || dimensions.outerDepth > bedLimit) {
      errors.push(
        `Wymiary zewnętrzne (${dimensions.outerWidth} × ${dimensions.outerDepth} mm) przekraczają stół drukarki (${bedLimit} × ${bedLimit} mm).`
      );
    }
    if (dimensions.outerHeight > bedLimit) {
      errors.push(
        `Wysokość pudełka (${dimensions.outerHeight} mm) przekracza wysokość roboczą (${bedLimit} mm).`
      );
    }
  }

  if (params.shape === 'rect') {
    const maxRadius = Math.min(dimensions.outerWidth, dimensions.outerDepth) / 2 - 0.1;
    if (params.cornerRadius < 0) {
      errors.push('Promień zaokrąglenia nie może być ujemny.');
    } else if (params.cornerRadius > maxRadius) {
      errors.push(
        `Promień zaokrąglenia (${params.cornerRadius} mm) jest za duży — maksymalnie ${round2(
          Math.max(0, maxRadius)
        )} mm dla obecnych wymiarów.`
      );
    }
  }

  // Walidacja pokrywek
  if (params.lidType !== 'none') {
    if (!Number.isFinite(params.lidThickness) || params.lidThickness < 0.8) {
      errors.push('Grubość pokrywki musi wynosić co najmniej 0,8 mm.');
    }
    if (!Number.isFinite(params.lidClearance) || params.lidClearance < 0 || params.lidClearance > 1.5) {
      errors.push('Luz pasowania pokrywki powinien mieścić się w zakresie 0–1,5 mm.');
    }
    if (params.lidType === 'overfit' && params.lidHandle.enabled && params.lidHandle.shape !== 'recess') {
      warnings.push(
        'Wystający uchwyt na pokrywce nakładanej będzie skierowany do stołu w pozycji do druku. Wygodniej użyć kształtu "Wgłębienie" lub wydrukować uchwyt z podporami.'
      );
    }
    if (
      params.lidHandle.enabled &&
      params.lidHandle.shape === 'recess' &&
      params.lidHandle.height > params.lidThickness - 0.6
    ) {
      errors.push(
        `Głębokość wgłębienia na palec (${params.lidHandle.height} mm) jest za duża — musi zostać min. 0,6 mm grubości pokrywki.`
      );
    }
  }

  if (params.lidType === 'inset') {
    if (dimensions.innerHeight < params.lidThickness + params.lidLipWidth + 2) {
      errors.push(
        'Pudełko jest za niskie dla pokrywki na rancie (zwiększ wysokość lub zmniejsz grubość pokrywki).'
      );
    }
    if (
      dimensions.innerWidth < 2 * params.lidLipWidth + 6 ||
      dimensions.innerDepth < 2 * params.lidLipWidth + 6
    ) {
      errors.push('Rant pokrywki jest zbyt szeroki względem wnętrza pudełka.');
    }
  }

  if (params.lidType === 'overfit' || params.lidType === 'screw') {
    if (params.lidSkirtHeight < 5 || params.lidSkirtHeight > dimensions.outerHeight - 3) {
      errors.push(
        `Wysokość kołnierza / gwintu musi wynosić od 5 mm do ${round2(
          Math.max(5, dimensions.outerHeight - 3)
        )} mm.`
      );
    }
  }

  if (params.lidType === 'hinge') {
    if (params.shape === 'round') {
      errors.push('Pokrywka na zawiasie jest dostępna dla pudełek prostokątnych.');
    }
    if (dimensions.outerHeight < 14) {
      errors.push('Minimalna wysokość pudełka dla zawiasu bez śrubek to 14 mm.');
    }
    if (dimensions.outerWidth < 32) {
      errors.push('Minimalna szerokość pudełka dla zawiasu bez śrubek to 32 mm.');
    }
  }

  if (params.lidType === 'screw') {
    if (params.shape !== 'round') {
      errors.push('Zakręcana pokrywka z gwintem jest dostępna tylko dla pudełek okrągłych.');
    }
    if (dimensions.outerWidth < 26) {
      errors.push('Minimalna średnica dla zakręcanego pojemnika to 26 mm.');
    }
  }

  if (params.lidType === 'sliding' || params.lidType === 'sliding_dovetail') {
    if (params.shape === 'round') {
      errors.push('Pokrywka wsuwana jest dostępna tylko dla pudełek prostokątnych.');
    }
    if (params.wallThickness < 1.6) {
      errors.push('Pokrywka wsuwana wymaga grubości ścian co najmniej 1,6 mm (na wycięcie prowadnicy).');
    }
    if (dimensions.innerHeight < params.lidThickness + params.lidClearance + 4) {
      errors.push('Pudełko jest za niskie dla prowadnic pokrywki wsuwanej.');
    }
    if (params.cornerRadius > params.wallThickness * 1.5) {
      warnings.push(
        'Przy pokrywce wsuwanej duże zaokrąglenie narożników zwiększa ryzyko odsłonięcia prowadnicy.'
      );
    }
  }

  // Walidacja przegród
  if (params.dividersEnabled) {
    if (params.dividerThickness < 0.4) {
      errors.push('Grubość przegród musi wynosić co najmniej 0,4 mm.');
    }

    const colEdges = [0, ...params.colSplits, 1];
    for (let i = 0; i < colEdges.length - 1; i++) {
      const cellW = (colEdges[i + 1] - colEdges[i]) * dimensions.innerWidth - params.dividerThickness;
      if (cellW < 3) {
        errors.push(
          'Jedna z kolumn organizera ma szerokość poniżej 3 mm — przesuń przegrody lub zmniejsz ich liczbę.'
        );
        break;
      }
    }

    const rowEdges = [0, ...params.rowSplits, 1];
    for (let i = 0; i < rowEdges.length - 1; i++) {
      const cellD = (rowEdges[i + 1] - rowEdges[i]) * dimensions.innerDepth - params.dividerThickness;
      if (cellD < 3) {
        errors.push(
          'Jeden z rzędów organizera ma głębokość poniżej 3 mm — przesuń przegrody lub zmniejsz ich liczbę.'
        );
        break;
      }
    }
  }

  // Walidacja wzorów na ścianach
  if (params.patternType !== 'none') {
    if (params.patternCellSize < 0.4) {
      errors.push('Rozmiar oczka / szczeliny wzoru musi wynosić co najmniej 0,4 mm.');
    }
    if (params.patternRibWidth < 0.4) {
      errors.push('Grubość żeberek wzoru musi wynosić co najmniej 0,4 mm.');
    } else if (params.patternRibWidth < 0.8) {
      warnings.push(
        'Cienkie żeberka (< 0,8 mm) mogą być delikatne przy druku dyszą 0,4 mm.'
      );
    }
    if (params.patternMode !== 'through') {
      if (params.patternDepth < 0.2) {
        errors.push('Głębokość reliefu musi wynosić co najmniej 0,2 mm.');
      }
      if (params.patternMode === 'deboss') {
        const minTargetWall = Math.min(
          params.patternFaces.front ||
            params.patternFaces.back ||
            params.patternFaces.left ||
            params.patternFaces.right
            ? params.wallThickness
            : 99,
          params.patternFaces.bottom ? params.bottomThickness : 99,
          params.patternFaces.lid && params.lidType !== 'none' ? params.lidThickness : 99
        );
        if (params.patternDepth > minTargetWall - 0.6) {
          errors.push(
            `Głębokość wklęsłego wzoru (${params.patternDepth} mm) jest za duża — musi zostać co najmniej 0,6 mm ścianki.`
          );
        }
      }
    }

    const hasSideFace =
      params.patternFaces.front ||
      params.patternFaces.back ||
      params.patternFaces.left ||
      params.patternFaces.right;

    if (params.shape === 'round' && hasSideFace) {
      warnings.push(
        'Wzory na ścianach bocznych są obsługiwane dla pudełek prostokątnych (dla okrągłych działają na dnie i pokrywce).'
      );
    }

    if (
      params.patternMode === 'through' &&
      hasSideFace &&
      (params.patternType === 'squares' || params.patternType === 'circles') &&
      params.patternCellSize > 10 &&
      Math.abs(params.patternRotation % 90) < 15
    ) {
      warnings.push(
        'Duże poziome krawędzie (kwadraty/koła > 10 mm) na ściankach mogą wymagać krótkich mostków przy druku bez podpór. Plaster miodu lub romby drukują się najczyściej.'
      );
    }

    if (params.patternMode === 'emboss' && params.patternFaces.lid && params.lidType === 'overfit') {
      warnings.push(
        'Wypukły wzór na pokrywce nakładanej będzie skierowany do stołu w pozycji do druku — lepiej użyć wzoru wklęsłego lub na wylot.'
      );
    }

    const separatePatternColorActive =
      (params.patternMode === 'emboss' && Boolean(params.patternEmbossSeparateColor)) ||
      (params.patternMode === 'deboss' && params.patternInlay);

    if (
      separatePatternColorActive &&
      hasSideFace &&
      params.colors.pattern.toLowerCase() !== params.colors.body.toLowerCase()
    ) {
      warnings.push(
        'Osobny kolor wzoru na pionowych ściankach wymusza częste zmiany filamentu na każdej warstwie. Do szybkiego druku lepiej użyć poziomego paska koloru lub kolorowego dna/pokrywki.'
      );
    }
  }

  // Walidacja paska wysokości
  if (params.colors.stripeEnabled) {
    if (params.colors.stripeHeight < 0.4) {
      errors.push('Wysokość paska koloru musi wynosić co najmniej 0,4 mm.');
    }
    if (params.colors.stripeZ < 0 || params.colors.stripeZ >= dimensions.outerHeight) {
      errors.push('Pozycja Z paska musi mieścić się w wysokości pudełka.');
    }
  }

  // Walidacja IKEA Skadis
  if (params.skadis.enabled) {
    if (params.shape === 'round') {
      errors.push('Zaczepy IKEA Skadis są dostępne tylko dla pudełek prostokątnych.');
    }
    if (params.skadis.slotWidth < 3 || params.skadis.slotHeight < 8) {
      errors.push('Wymiary otworu Skadis są zbyt małe (min. 3 × 8 mm).');
    }
    if (params.skadis.boardThickness < 2) {
      errors.push('Grubość płyty Skadis musi wynosić co najmniej 2 mm.');
    }
    if (dimensions.outerHeight < 25) {
      errors.push('Wysokość pudełka dla zaczepów Skadis musi wynosić co najmniej 25 mm.');
    }
    if (params.skadis.mountMode === 'integrated') {
      warnings.push(
        'Zintegrowane haki Skadis mają poziome ramię w dół — mogą wymagać podpór pod hakami. Tryb "Wsuwane (bez podpór)" drukuje klipsy płasko na boku.'
      );
    }
  }

  if (params.scoopEnabled) {
    if (params.shape === 'round') {
      errors.push('Wycięcie uchwytowe w górnej krawędzi jest dostępne dla pudełek prostokątnych.');
    }
    if (params.scoopDepth > dimensions.innerHeight - 4) {
      errors.push('Głębokość wycięcia uchwytowego jest za duża względem wysokości pudełka.');
    }
  }

  if (params.colors.dualShellEnabled && params.wallThickness < 1.6) {
    errors.push(
      'Dwukolorowa ścianka (zewnątrz + wkładka) wymaga grubości ścian co najmniej 1,6 mm (po 0,8 mm na każdą warstwę).'
    );
  }

  if (params.textEngrave.enabled && params.textEngrave.mode === 'deboss') {
    const targetWall =
      params.textEngrave.face === 'bottom'
        ? params.bottomThickness
        : params.textEngrave.face === 'lid' && params.lidType !== 'none'
          ? params.lidThickness
          : params.wallThickness;
    if (params.textEngrave.depth > targetWall - 0.6) {
      errors.push(
        `Głębokość graweru napisu (${params.textEngrave.depth} mm) jest za duża — musi zostać min. 0,6 mm ścianki.`
      );
    }
  }

  if (params.split5Parts) {
    if (params.shape !== 'rect') {
      errors.push('Rozdzielenie na 5 części jest dostępne tylko dla pudełek prostokątnych.');
    }
    if (params.wallThickness < 2.0) {
      errors.push('Tryb 5 części wymaga grubości ścian co najmniej 2,0 mm (dla złączy jaskółczy ogon).');
    }
    if (params.bottomThickness < 2.0) {
      errors.push('Tryb 5 części wymaga grubości dna co najmniej 2,0 mm.');
    }
    if (dimensions.outerHeight < 18) {
      errors.push('Minimalna wysokość pudełka w trybie 5 części to 18 mm.');
    }
    if (
      params.lidType === 'sliding' ||
      params.lidType === 'sliding_dovetail' ||
      params.lidType === 'hinge'
    ) {
      errors.push('W trybie 5 części obsługiwane są pokrywki: Brak, Na rancie lub Nakładana.');
    }
    if (params.cornerRadius > 0) {
      warnings.push('W trybie 5 części zaokrąglenie narożników jest wyłączone, aby złącza jaskółczy ogon pasowały szczelnie.');
    }
  }

  if (params.wallThickness >= 0.4 && params.wallThickness < 1.2) {
    warnings.push(
      'Ścianki poniżej 1,2 mm (2–3 obrysy dla dyszy 0,4 mm) mogą być mało sztywne przy większych pudełkach.'
    );
  }

  if (params.bottomThickness >= 0.4 && params.bottomThickness < 1.0) {
    warnings.push('Cienkie dno (< 1,0 mm) może się wyginać przy odrywaniu wydruku ze stołu.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    dimensions,
  };
}
