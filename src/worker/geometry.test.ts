import Module, { type ManifoldToplevel } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import type { BoxParams } from '../types/cad';
import { DEFAULT_BOX_PARAMS, computeDimensions } from '../utils/validation';
import { buildGridfinityBase } from './gridfinityBuilder';
import { buildLidHandleManifold } from './handleBuilder';
import { buildLidVentilationManifold } from './lidVentilationBuilder';
import { buildSkadisReadyParts } from './skadisReadyModelsBuilder';
import { buildToleranceTestParts } from './toleranceTestBuilder';

let api: ManifoldToplevel;

beforeAll(async () => {
  const wasm = await Module();
  wasm.setup();
  api = wasm;
});

describe('manifold-3d geometry builders', () => {
  it('builds Gridfinity base with positive volume', () => {
    const params: BoxParams = {
      ...DEFAULT_BOX_PARAMS,
      gridfinityEnabled: true,
      gridfinityUnitsX: 2,
      gridfinityUnitsY: 1,
      gridfinityMagnets: true,
    };
    const base = buildGridfinityBase(api, params);
    try {
      expect(base.volume()).toBeGreaterThan(1000);
    } finally {
      base.delete();
    }
  });

  it('builds tolerance test STL parts for lid and split5', () => {
    const lidTest = buildToleranceTestParts(api, DEFAULT_BOX_PARAMS, 'lid');
    expect(lidTest.parts).toHaveLength(1);
    expect(lidTest.totalVolumeMm3).toBeGreaterThan(100);

    const splitTest = buildToleranceTestParts(api, DEFAULT_BOX_PARAMS, 'split5');
    expect(splitTest.parts).toHaveLength(1);
    expect(splitTest.totalVolumeMm3).toBeGreaterThan(100);
  });

  it('builds lid handle and lid ventilation cutout manifolds', () => {
    const params: BoxParams = {
      ...DEFAULT_BOX_PARAMS,
      lidType: 'overfit',
      lidHandle: {
        ...DEFAULT_BOX_PARAMS.lidHandle,
        enabled: true,
        shape: 'arch',
      },
      lidVentilation: {
        enabled: true,
        shape: 'slots',
        direction: 'x',
        layout: 'full',
        width: 1.5,
        slotLength: 0,
        countPerRow: 3,
        rows: 4,
        gap: 3,
        margin: 4,
      },
    };
    const dims = computeDimensions(params);

    const handleRes = buildLidHandleManifold(api, params);
    expect(handleRes).not.toBeNull();
    try {
      expect(handleRes!.manifold.volume()).toBeGreaterThan(50);
    } finally {
      handleRes?.manifold.delete();
    }

    const vent = buildLidVentilationManifold(api, params, dims, dims.lidOuterHeight);
    expect(vent).not.toBeNull();
    try {
      expect(vent!.volume()).toBeGreaterThan(50);
    } finally {
      vent?.delete();
    }
  });

  it.each([
    'tilt_drawer',
    'pull_drawer',
    'modular_bin',
    'compact_box',
    'mini_drawer',
    'storage_tower',
  ] as const)('builds SKADIS ready model "%s" with non-empty geometry', (model) => {
    const params: BoxParams = {
      ...DEFAULT_BOX_PARAMS,
      skadisReady: {
        ...DEFAULT_BOX_PARAMS.skadisReady!,
        activeModel: model,
      },
    };
    const dims = computeDimensions(params);
    const res = buildSkadisReadyParts(api, params, dims, 'assembled');

    try {
      expect(res.primary).not.toBeNull();
      expect(res.primary!.volume()).toBeGreaterThan(500);
    } finally {
      res.primary?.delete();
      res.secondary?.delete();
      res.lockPin?.delete();
    }
  });
});
