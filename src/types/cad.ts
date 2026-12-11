export type BoxShape = 'rect' | 'round';
export type DimensionMode = 'outer' | 'inner';
export type BedSize = 'none' | '180' | '220' | '256';
export type LidType = 'none' | 'inset' | 'overfit' | 'sliding';
export type ViewMode = 'assembled' | 'exploded' | 'print';

export interface BoxParams {
  shape: BoxShape;
  dimensionMode: DimensionMode;
  width: number;
  depth: number;
  height: number;
  wallThickness: number;
  bottomThickness: number;
  cornerRadius: number;

  // Etap 2: Pokrywki
  lidType: LidType;
  lidThickness: number;
  lidClearance: number;
  lidSkirtHeight: number;
  lidLipWidth: number;

  // Etap 2: Organizer z przegrodami
  dividersEnabled: boolean;
  dividerCols: number;
  dividerRows: number;
  dividerThickness: number;
  colSplits: number[];
  rowSplits: number[];
}

export interface ComputedDimensions {
  outerWidth: number;
  outerDepth: number;
  outerHeight: number;
  innerWidth: number;
  innerDepth: number;
  innerHeight: number;
  lidOuterWidth: number;
  lidOuterDepth: number;
  lidOuterHeight: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  dimensions: ComputedDimensions;
}

export interface MeshPartData {
  name: string;
  color: string;
  positions: Float32Array;
  indices: Uint32Array;
  volumeMm3: number;
  triangleCount: number;
}

export interface WorkerRequest {
  requestId: number;
  params: BoxParams;
  viewMode: ViewMode;
  purpose?: 'preview' | 'export-stl' | 'export-3mf';
}

export interface WorkerResponse {
  requestId: number;
  purpose: 'preview' | 'export-stl' | 'export-3mf';
  parts: MeshPartData[];
  dimensions: ComputedDimensions;
  totalVolumeMm3: number;
  buildTimeMs: number;
  error?: string;
}
