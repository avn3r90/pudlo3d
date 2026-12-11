import type { BoxParams, ComputedDimensions, ValidationResult } from '../types/cad';

export const DEFAULT_BOX_PARAMS: BoxParams = {
  shape: 'rect',
  dimensionMode: 'outer',
  width: 100,
  depth: 80,
  height: 50,
  wallThickness: 2.0,
  bottomThickness: 2.0,
  cornerRadius: 6.0,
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

  if (params.dimensionMode === 'outer') {
    return {
      outerWidth: round2(w),
      outerDepth: round2(d),
      outerHeight: round2(h),
      innerWidth: round2(w - 2 * wall),
      innerDepth: round2(d - 2 * wall),
      innerHeight: round2(h - bottom),
    };
  }

  return {
    outerWidth: round2(w + 2 * wall),
    outerDepth: round2(d + 2 * wall),
    outerHeight: round2(h + bottom),
    innerWidth: round2(w),
    innerDepth: round2(d),
    innerHeight: round2(h),
  };
}

export function validateBoxParams(params: BoxParams): ValidationResult {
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

  if (dimensions.innerWidth < 2 || dimensions.innerDepth < 2) {
    errors.push(
      'Ściany są zbyt grube względem rozmiaru pudełka — wnętrze musi mieć co najmniej 2 mm szerokości i głębokości.'
    );
  }

  if (dimensions.innerHeight < 1) {
    errors.push('Dno jest zbyt grube względem wysokości — wnętrze musi mieć co najmniej 1 mm wysokości.');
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
