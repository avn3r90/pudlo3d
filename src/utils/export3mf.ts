import JSZip from 'jszip';
import type { MeshPartData } from '../types/cad';

function fmtNum(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(4).replace(/\.?0+$/, '');
}

function buildPartObjectXml(objectId: number, part: MeshPartData): string {
  const { positions, indices } = part;
  const numVerts = positions.length / 3;
  const numTris = indices.length / 3;

  const lines: string[] = [];
  lines.push(`    <object id="${objectId}" type="model">`);
  lines.push('      <mesh>');
  lines.push('        <vertices>');

  for (let i = 0; i < numVerts; i++) {
    const o = i * 3;
    lines.push(
      `          <vertex x="${fmtNum(positions[o])}" y="${fmtNum(positions[o + 1])}" z="${fmtNum(positions[o + 2])}" />`
    );
  }

  lines.push('        </vertices>');
  lines.push('        <triangles>');

  for (let t = 0; t < numTris; t++) {
    const o = t * 3;
    lines.push(
      `          <triangle v1="${indices[o]}" v2="${indices[o + 1]}" v3="${indices[o + 2]}" />`
    );
  }

  lines.push('        </triangles>');
  lines.push('      </mesh>');
  lines.push('    </object>');
  return lines.join('\n');
}

/**
 * Buduje archiwum 3MF (jednostki: milimetry, układ Z-up).
 * W Etapie 4 zostanie rozszerzone o pełne metadane wielokolorowe dla OrcaSlicer / ElegooSlicer.
 */
export async function build3mfBlob(parts: MeshPartData[]): Promise<Blob> {
  const zip = new JSZip();

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" />
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml" />
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" />
</Relationships>`;

  const objectBlocks = parts.map((part, idx) => buildPartObjectXml(idx + 1, part)).join('\n');
  const buildItems = parts
    .map((_, idx) => `    <item objectid="${idx + 1}" />`)
    .join('\n');

  const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="pl-PL" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <metadata name="Application">pudlo3d</metadata>
  <resources>
${objectBlocks}
  </resources>
  <build>
${buildItems}
  </build>
</model>`;

  zip.file('[Content_Types].xml', contentTypesXml);
  zip.folder('_rels')?.file('.rels', relsXml);
  zip.folder('3D')?.file('3dmodel.model', modelXml);

  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}
