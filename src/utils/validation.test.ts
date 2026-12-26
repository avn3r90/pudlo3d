import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BOX_PARAMS,
  computeDimensions,
  makeEvenSplits,
  validateBoxParams,
} from './validation';

describe('makeEvenSplits', () => {
  it('returns empty array for count <= 1', () => {
    expect(makeEvenSplits(0)).toEqual([]);
    expect(makeEvenSplits(1)).toEqual([]);
  });

  it('returns evenly spaced fractions for count > 1', () => {
    expect(makeEvenSplits(2)).toEqual([0.5]);
    expect(makeEvenSplits(4)).toEqual([0.25, 0.5, 0.75]);
  });
});

describe('computeDimensions', () => {
  it('computes inner dimensions from outer dimensions', () => {
    const dims = computeDimensions({
      ...DEFAULT_BOX_PARAMS,
      shape: 'rect',
      dimensionMode: 'outer',
      width: 100,
      depth: 80,
      height: 50,
      wallThickness: 2,
      bottomThickness: 3,
    });

    expect(dims.outerWidth).toBe(100);
    expect(dims.outerDepth).toBe(80);
    expect(dims.outerHeight).toBe(50);
    expect(dims.innerWidth).toBe(96);
    expect(dims.innerDepth).toBe(76);
    expect(dims.innerHeight).toBe(47);
  });

  it('computes outer dimensions from inner dimensions', () => {
    const dims = computeDimensions({
      ...DEFAULT_BOX_PARAMS,
      shape: 'rect',
      dimensionMode: 'inner',
      width: 100,
      depth: 80,
      height: 50,
      wallThickness: 2,
      bottomThickness: 3,
    });

    expect(dims.outerWidth).toBe(104);
    expect(dims.outerDepth).toBe(84);
    expect(dims.outerHeight).toBe(53);
    expect(dims.innerWidth).toBe(100);
    expect(dims.innerDepth).toBe(80);
    expect(dims.innerHeight).toBe(50);
  });

  it('uses width as diameter for round shape', () => {
    const dims = computeDimensions({
      ...DEFAULT_BOX_PARAMS,
      shape: 'round',
      dimensionMode: 'outer',
      width: 90,
      depth: 50,
    });

    expect(dims.outerWidth).toBe(90);
    expect(dims.outerDepth).toBe(90);
  });

  it('snaps width and depth to 42mm Gridfinity units when enabled', () => {
    const dims = computeDimensions({
      ...DEFAULT_BOX_PARAMS,
      gridfinityEnabled: true,
      gridfinityUnitsX: 2,
      gridfinityUnitsY: 3,
    });

    expect(dims.outerWidth).toBe(83.5);
    expect(dims.outerDepth).toBe(125.5);
  });

  it('calculates inset and overfit lid dimensions', () => {
    const insetDims = computeDimensions({
      ...DEFAULT_BOX_PARAMS,
      width: 100,
      depth: 80,
      wallThickness: 2,
      lidType: 'inset',
      lidThickness: 2.5,
      lidClearance: 0.25,
    });
    expect(insetDims.lidOuterWidth).toBe(95.5);
    expect(insetDims.lidOuterDepth).toBe(75.5);
    expect(insetDims.lidOuterHeight).toBe(2.5);

    const overfitDims = computeDimensions({
      ...DEFAULT_BOX_PARAMS,
      width: 100,
      depth: 80,
      wallThickness: 2,
      lidType: 'overfit',
      lidThickness: 2,
      lidSkirtHeight: 10,
      lidClearance: 0.2,
    });
    expect(overfitDims.lidOuterWidth).toBe(104.4);
    expect(overfitDims.lidOuterDepth).toBe(84.4);
    expect(overfitDims.lidOuterHeight).toBe(12);
  });
});

describe('validateBoxParams', () => {
  it('validates DEFAULT_BOX_PARAMS without errors', () => {
    const res = validateBoxParams(DEFAULT_BOX_PARAMS);
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it('rejects overly thick walls that leave no inner space', () => {
    const res = validateBoxParams({
      ...DEFAULT_BOX_PARAMS,
      dimensionMode: 'outer',
      width: 10,
      depth: 10,
      wallThickness: 6,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThan(0);
  });

  it('rejects when model exceeds selected printer bed size', () => {
    const res = validateBoxParams(
      {
        ...DEFAULT_BOX_PARAMS,
        width: 200,
        depth: 200,
      },
      '180'
    );
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThan(0);
  });
});
