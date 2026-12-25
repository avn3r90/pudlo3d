export type BoxShape = 'rect' | 'round';
export type DimensionMode = 'outer' | 'inner';
export type BedSize = 'none' | '180' | '220' | '256';
export type LidType = 'none' | 'inset' | 'overfit' | 'sliding' | 'sliding_dovetail' | 'screw' | 'hinge';
export type ViewMode = 'assembled' | 'exploded' | 'print';
export type PartOffsetMap = Record<string, { x: number; y: number }>;

export type PatternType =
  | 'none'
  | 'honeycomb'
  | 'squares'
  | 'diamonds'
  | 'circles'
  | 'dots'
  | 'slots'
  | 'stripes'
  | 'triangles'
  | 'stars'
  | 'chevron'
  | 'plus'
  | 'octagons'
  | 'hearts'
  | 'knurl'
  | 'basket_mesh'
  | 'braid'
  | 'waves'
  | 'louvers'
  | 'gradient_dots'
  | 'bricks'
  | 'bubbles';
export type PatternMode = 'through' | 'emboss' | 'deboss';
export type PatternLayoutMode = 'fill' | 'count';
export type PatternZone = 'full' | 'top' | 'bottom';

export interface PatternFaces {
  front: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  bottom: boolean;
  lid: boolean;
}

export interface ColorSettings {
  body: string;
  bottom: string;
  dividers: string;
  lid: string;
  pattern: string;
  stripeEnabled: boolean;
  stripeColor: string;
  stripeZ: number;
  stripeHeight: number;
  dualShellEnabled: boolean;
  innerShellColor: string;
  dualShellClearance: number;
  dualShellSeparatePrint: boolean;
}

export type LidHandleShape =
  | 'bar'
  | 'arch'
  | 'knob'
  | 'cylinder'
  | 'hex_knob'
  | 'tab'
  | 'ring'
  | 'recess'
  | 't_handle'
  | 'cone'
  | 'chamfer_bar';

export interface LidHandleSettings {
  enabled: boolean;
  shape: LidHandleShape;
  width: number;
  depth: number;
  height: number;
  offsetX: number;
  offsetY: number;
}

export type LidVentilationShape = 'slots' | 'holes';
export type LidVentilationDirection = 'x' | 'y' | 'diag45';
export type LidVentilationLayout = 'full' | 'center' | 'sides';
export type LidSide = 'front' | 'back' | 'left' | 'right';

export interface LidVentilationSettings {
  enabled: boolean;
  shape: LidVentilationShape;
  direction: LidVentilationDirection;
  layout: LidVentilationLayout;
  width: number;
  slotLength: number;
  countPerRow: number;
  rows: number;
  gap: number;
  margin: number;
}

export type SkadisMountMode = 'slide_in' | 'integrated';

export interface SkadisSettings {
  enabled: boolean;
  mountMode: SkadisMountMode;
  slotWidth: number;
  slotHeight: number;
  boardThickness: number;
  spacingX: number;
  spacingY: number;
  clearance: number;
  rows: number;
  disabledSlots: string[];
  staggeredSupport?: boolean;
}

export type ScoopFaces = 'front' | 'front_back' | 'left_right';

export type TextAlignX = 'left' | 'center' | 'right';
export type TextAlignY = 'top' | 'center' | 'bottom';
export type TextFace = 'front' | 'back' | 'left' | 'right' | 'bottom' | 'lid';

export interface TextEngraveSettings {
  enabled: boolean;
  text: string;
  fontId: string;
  face: TextFace;
  mode: PatternMode;
  size: number;
  depth: number;
  alignX: TextAlignX;
  alignY: TextAlignY;
  offsetX: number;
  offsetY: number;
  margin: number;
}

export type Split5JointType = 'dovetail' | 'tslot';
export type CornerClipMode = '4_corners' | '2_walls' | 'both';

export interface CornerClipSettings {
  enabled: boolean;
  mode: CornerClipMode;
  useBoxDims: boolean;
  targetWallThickness: number;
  targetCornerRadius: number;
  height: number;
  armLength: number;
  clipThickness: number;
  clearance: number;
}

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
  lidDetent: boolean;
  lidSide?: LidSide;
  lidHandle: LidHandleSettings;
  lidVentilation?: LidVentilationSettings;

  // Etap 2: Organizer z przegrodami
  dividersEnabled: boolean;
  dividerCols: number;
  dividerRows: number;
  dividerThickness: number;
  dividerHeightPercent: number;
  colSplits: number[];
  rowSplits: number[];

  // Etap 3: Wzory na ścianach
  patternType: PatternType;
  patternMode: PatternMode;
  patternInlay: boolean;
  patternEmbossSeparateColor?: boolean;
  patternLayoutMode: PatternLayoutMode;
  patternCountX: number;
  patternCountY: number;
  patternOffsetX: number;
  patternOffsetY: number;
  patternCellSize: number;
  patternRibWidth: number;
  patternRotation: number;
  patternDepth: number;
  patternEdgeMargin: number;
  patternLeftMargin: number;
  patternRightMargin: number;
  patternLinkLR: boolean;
  patternBottomMargin: number;
  patternTopMargin: number;
  patternLinkTB: boolean;
  patternFaces: PatternFaces;
  patternZone: PatternZone;
  patternInvert: boolean;
  patternSoften: boolean;

  // Etap 4: Kolory i pasek wysokości
  colors: ColorSettings;

  // Etap 5: Zaczepy IKEA Skadis
  skadis: SkadisSettings;

  // Wycięcie uchwytowe i wzmocniona górna krawędź (styl koszykowy)
  scoopEnabled: boolean;
  scoopFaces: ScoopFaces;
  scoopWidth: number;
  scoopDepth: number;
  topRimEnabled: boolean;

  // Grawerowanie napisów
  textEngrave: TextEngraveSettings;

  // Rozdzielenie pudełka na 5 płaskich części (4 ścianki + dno) na jaskółczy ogon / T-slot
  split5Parts: boolean;
  split5JointType: Split5JointType;
  split5Clearance: number;

  // Etap B: Ergonomia druku i składania
  bottomChamferEnabled: boolean;
  dividerFingerScoop: boolean;
  stackingLipEnabled: boolean;

  // Etap D: Magnesy, zatrzaski klikające i regał na szufladki
  magnetsEnabled: boolean;
  magnetDiameter: number;
  magnetThickness: number;
  snapFitEnabled: boolean;
  drawerFrameEnabled: boolean;
  drawerCols: number;
  drawerRows: number;
  drawerClearance: number;

  // Etap E: Standard Gridfinity (42 mm)
  gridfinityEnabled: boolean;
  gridfinityUnitsX: number;
  gridfinityUnitsY: number;
  gridfinityMagnets: boolean;

  // Etap F: Wkładka z obrysu przedmiotu oraz kod QR / tag NFC
  insertCutout: {
    enabled: boolean;
    imageDataUrl: string;
    targetLengthMm: number;
    depthMm: number;
    clearanceMm: number;
    threshold: number;
    fingerNotch: boolean;
  };
  qrCode: {
    enabled: boolean;
    text: string;
    sizeMm: number;
    heightMm: number;
  };
  nfcPocketEnabled: boolean;
  nfcDiameter: number;

  // Łączniki narożne i ścienne (2 lub 4 pudełka)
  clips: CornerClipSettings;

  skadisReady?: {
    activeModel:
      | 'none'
      | 'tilt_drawer'
      | 'pull_drawer'
      | 'modular_bin'
      | 'compact_box'
      | 'mini_drawer'
      | 'storage_tower';
    disabledHooks?: string[];
    tiltDrawer?: {
      width: number;
      depth: number;
      height: number;
      wallThickness: number;
      clearance: number;
      tiltAngleDeg: number;
      antiLiftLock?: boolean;
      compartments?: number;
      dividerHeightPercent?: number;
    };
    pullDrawer: {
      width: number;
      depth: number;
      height: number;
      wallThickness: number;
      clearance: number;
      includeLockPin: boolean;
      compartments?: number;
      dividerHeightPercent?: number;
    };
    modularBin: {
      width: number;
      depth: number;
      height: number;
      frontHeight: number;
      wallThickness: number;
      interlockSides: boolean;
      compartments?: number;
      dividerHeightPercent?: number;
    };
    compactBox: {
      width: number;
      depth: number;
      height: number;
      cornerRadius: number;
      wallThickness: number;
      frontScoop: boolean;
      compartments?: number;
      dividerHeightPercent?: number;
    };
    miniDrawer?: {
      width: number;
      depth: number;
      height: number;
      wallThickness: number;
      clearance: number;
      compartments?: number;
      dividerHeightPercent?: number;
    };
    storageTower?: {
      side: 'left' | 'right';
      levels: number;
      width: number;
      depth: number;
      levelHeight: number;
      wallThickness: number;
      clearance: number;
      includeDivider: boolean;
      compartments?: number;
      dividerHeightPercent?: number;
      includeLabel: boolean;
      antiLiftLock?: boolean;
    };
  };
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

export type WorkerPurpose =
  | 'preview'
  | 'export-stl'
  | 'export-stl-zip'
  | 'export-3mf'
  | 'export-tolerance-stl';

export type ToleranceTestTarget = 'lid' | 'split5';

export interface WorkerRequest {
  requestId: number;
  params: BoxParams;
  viewMode: ViewMode;
  purpose?: WorkerPurpose;
  toleranceTarget?: ToleranceTestTarget;
  textVector?: {
    polygons: [number, number][][];
    widthMm: number;
    heightMm: number;
  } | null;
  insertContour?: {
    polygons: [number, number][][];
    aspectRatio: number;
  } | null;
  qrMatrix?: boolean[][] | null;
}

export interface WorkerResponse {
  requestId: number;
  purpose: WorkerPurpose;
  parts: MeshPartData[];
  dimensions: ComputedDimensions;
  totalVolumeMm3: number;
  buildTimeMs: number;
  error?: string;
}
