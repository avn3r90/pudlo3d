export type BoxShape = 'rect' | 'round';
export type DimensionMode = 'outer' | 'inner';
export type BedSize = 'none' | '180' | '220' | '256';

export interface BoxParams {
  shape: BoxShape;
  dimensionMode: DimensionMode;
  width: number;
  depth: number;
  height: number;
  wallThickness: number;
  bottomThickness: number;
  cornerRadius: number;
}

export interface ComputedDimensions {
  outerWidth: number;
  outerDepth: number;
  outerHeight: number;
  innerWidth: number;
  innerDepth: number;
  innerHeight: number;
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
}

export interface WorkerResponse {
  requestId: number;
  parts: MeshPartData[];
  dimensions: ComputedDimensions;
  totalVolumeMm3: number;
  buildTimeMs: number;
  error?: string;
}
