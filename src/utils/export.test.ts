import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import type { MeshPartData } from '../types/cad';
import { build3mfBlob } from './export3mf';
import { buildBinaryStlBlob, buildStlColorZipBlob } from './exportStl';

function createTetrahedronPart(name: string, color: string): MeshPartData {
  // Single right-angled tetrahedron in Z-up space
  const positions = new Float32Array([
    0, 0, 0,
    10, 0, 0,
    0, 10, 0,
    0, 0, 10,
  ]);
  const indices = new Uint32Array([
    0, 2, 1,
    0, 1, 3,
    1, 2, 3,
    2, 0, 3,
  ]);
  return {
    name,
    color,
    positions,
    indices,
    volumeMm3: 1000 / 6,
    triangleCount: 4,
  };
}

describe('buildBinaryStlBlob', () => {
  it('produces valid binary STL header, triangle count and byte length', async () => {
    const part = createTetrahedronPart('Korpus', '#3B82F6');
    const blob = buildBinaryStlBlob([part]);
    const buffer = await blob.arrayBuffer();

    expect(buffer.byteLength).toBe(84 + 4 * 50);

    const view = new DataView(buffer);
    const headerBytes = new Uint8Array(buffer, 0, 30);
    const headerText = new TextDecoder().decode(headerBytes);
    expect(headerText).toBe('pudlo3d binary STL (units: mm)');
    expect(view.getUint32(80, true)).toBe(4);
  });
});

describe('buildStlColorZipBlob', () => {
  it('groups parts by color into separate STL files inside a ZIP archive', async () => {
    const body = createTetrahedronPart('Korpus', '#3b82f6');
    const bottom = createTetrahedronPart('Dno', '#3B82F6');
    const lid = createTetrahedronPart('Pokrywka', '#EF4444');

    const zipBlob = await buildStlColorZipBlob([body, bottom, lid]);
    const zip = await JSZip.loadAsync(await zipBlob.arrayBuffer());
    const fileNames = Object.keys(zip.files).sort();

    expect(fileNames).toHaveLength(2);
    expect(fileNames[0]).toContain('korpus_dno_3b82f6.stl');
    expect(fileNames[1]).toContain('pokrywka_ef4444.stl');
  });
});

describe('build3mfBlob', () => {
  it('creates a valid 3MF archive with 3D/3dmodel.model containing parts and colors', async () => {
    const body = createTetrahedronPart('Korpus', '#10B981');
    const lid = createTetrahedronPart('Pokrywka', '#F59E0B');

    const blob = await build3mfBlob([body, lid]);
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());

    expect(zip.file('[Content_Types].xml')).not.toBeNull();
    expect(zip.file('_rels/.rels')).not.toBeNull();
    const modelFile = zip.file('3D/3dmodel.model');
    expect(modelFile).not.toBeNull();

    const modelXml = await modelFile!.async('string');
    expect(modelXml).toContain('unit="millimeter"');
    expect(modelXml).toContain('name="Korpus"');
    expect(modelXml).toContain('name="Pokrywka"');
    expect(modelXml).toContain('#10B981');
    expect(modelXml).toContain('#F59E0B');
  });
});
