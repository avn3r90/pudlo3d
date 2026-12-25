import type { BoxParams } from '../types/cad';
import { DEFAULT_BOX_PARAMS, makeEvenSplits } from './validation';

export interface PresetItem {
  id: string;
  name: string;
  description: string;
  params: BoxParams;
}

export const PRESETS: PresetItem[] = [
  {
    id: 'default',
    name: 'Pudełko z pokrywką',
    description: 'Uniwersalne pudełko 120×90×55 mm z pokrywką na rancie',
    params: DEFAULT_BOX_PARAMS,
  },
  {
    id: 'screws',
    name: 'Organizer na śrubki (3×2)',
    description: 'Niski organizer z 6 komorami i pokrywką wsuwaną',
    params: {
      ...DEFAULT_BOX_PARAMS,
      width: 150,
      depth: 100,
      height: 36,
      wallThickness: 2.0,
      cornerRadius: 2.5,
      lidType: 'sliding',
      dividersEnabled: true,
      dividerCols: 3,
      dividerRows: 2,
      dividerThickness: 1.2,
      colSplits: makeEvenSplits(3),
      rowSplits: makeEvenSplits(2),
      colors: {
        ...DEFAULT_BOX_PARAMS.colors,
        body: '#334155',
        bottom: '#334155',
        dividers: '#f59e0b',
        lid: '#94a3b8',
      },
    },
  },
  {
    id: 'skadis',
    name: 'Pojemnik IKEA Skadis',
    description: 'Zawieszany na tablicę Skadis z wsuwanymi klipami (bez podpór)',
    params: {
      ...DEFAULT_BOX_PARAMS,
      width: 100,
      depth: 70,
      height: 85,
      cornerRadius: 5,
      lidType: 'none',
      patternType: 'honeycomb',
      patternMode: 'through',
      patternFaces: {
        front: true,
        back: false,
        left: true,
        right: true,
        bottom: false,
        lid: false,
      },
      skadis: {
        ...DEFAULT_BOX_PARAMS.skadis,
        enabled: true,
        mountMode: 'slide_in',
        rows: 1,
      },
      colors: {
        ...DEFAULT_BOX_PARAMS.colors,
        body: '#0ea5e9',
        bottom: '#0ea5e9',
        stripeEnabled: true,
        stripeColor: '#f8fafc',
        stripeZ: 70,
        stripeHeight: 5,
      },
    },
  },
  {
    id: 'round-cup',
    name: 'Okrągły pojemnik na biurko',
    description: 'Pojemnik o średnicy 85 mm z kontrastowym dnem i paskiem',
    params: {
      ...DEFAULT_BOX_PARAMS,
      shape: 'round',
      width: 85,
      depth: 85,
      height: 95,
      lidType: 'none',
      colors: {
        ...DEFAULT_BOX_PARAMS.colors,
        body: '#1e293b',
        bottom: '#f59e0b',
        stripeEnabled: true,
        stripeColor: '#f59e0b',
        stripeZ: 75,
        stripeHeight: 6,
      },
    },
  },
];

export function mergeWithDefaultParams(raw: unknown): BoxParams {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Nieprawidłowy format pliku JSON.');
  }
  const obj = raw as Partial<BoxParams>;
  return {
    ...DEFAULT_BOX_PARAMS,
    ...obj,
    patternFaces: {
      ...DEFAULT_BOX_PARAMS.patternFaces,
      ...(obj.patternFaces ?? {}),
    },
    colors: {
      ...DEFAULT_BOX_PARAMS.colors,
      ...(obj.colors ?? {}),
    },
    skadis: {
      ...DEFAULT_BOX_PARAMS.skadis,
      ...(obj.skadis ?? {}),
    },
    lidHandle: {
      ...DEFAULT_BOX_PARAMS.lidHandle,
      ...(obj.lidHandle ?? {}),
    },
    lidVentilation: {
      ...DEFAULT_BOX_PARAMS.lidVentilation!,
      ...(obj.lidVentilation ?? {}),
    },
    textEngrave: {
      ...DEFAULT_BOX_PARAMS.textEngrave,
      ...(obj.textEngrave ?? {}),
    },
  };
}

const CUSTOM_PRESETS_KEY = 'pudlo3d_custom_presets_v1';

export function loadCustomPresets(): PresetItem[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: PresetItem[] = [];
    for (const item of parsed) {
      if (item && typeof item.id === 'string' && typeof item.name === 'string' && item.params) {
        valid.push({
          id: item.id,
          name: item.name,
          description: typeof item.description === 'string' ? item.description : 'Własny preset',
          params: mergeWithDefaultParams(item.params),
        });
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveCustomPresets(presets: PresetItem[]): void {
  try {
    localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // Ignoruj błąd przepełnienia localStorage
  }
}
