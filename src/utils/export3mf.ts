import JSZip from 'jszip';
import type { MeshPartData } from '../types/cad';

function fmtNum(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(4).replace(/\.?0+$/, '');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeHex(hex: string): string {
  const clean = hex.trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(clean) ? clean : '#3B82F6';
}

function buildPartObjectXml(
  objectId: number,
  part: MeshPartData,
  baseMatGroupId: number,
  matIndex: number
): string {
  const { positions, indices } = part;
  const numVerts = positions.length / 3;
  const numTris = indices.length / 3;

  const lines: string[] = [];
  lines.push(
    `    <object id="${objectId}" type="model" name="${escapeXml(part.name)}" pid="${baseMatGroupId}" pindex="${matIndex}">`
  );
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
 * Buduje wielokolorowe archiwum 3MF zgodne z OrcaSlicer i ElegooSlicer:
 * - Wszystkie części w jednym obiekcie złożonym (wspólny układ współrzędnych)
 * - Unikalne kolory zmapowane na numery filamentów (extruder 1..N)
 * - Metadane Metadata/model_settings.config oraz Metadata/project_settings.config
 */
export async function build3mfBlob(parts: MeshPartData[]): Promise<Blob> {
  const zip = new JSZip();

  // Mapowanie unikalnych kolorów na sloty filamentów (1-based dla OrcaSlicer)
  const palette: string[] = [];
  const colorToSlot = new Map<string, number>();

  for (const part of parts) {
    const hex = normalizeHex(part.color);
    if (!colorToSlot.has(hex)) {
      palette.push(hex);
      colorToSlot.set(hex, palette.length);
    }
  }

  const baseMatGroupId = 1000;
  const assemblyId = parts.length + 1;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" />
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml" />
  <Default Extension="config" ContentType="text/plain" />
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" />
</Relationships>`;

  const baseMaterialsXml = [
    `    <basematerials id="${baseMatGroupId}">`,
    ...palette.map(
      (hex, idx) => `      <base name="Filament ${idx + 1}" displaycolor="${hex}" />`
    ),
    '    </basematerials>',
  ].join('\n');

  const objectBlocks = parts
    .map((part, idx) => {
      const slot = colorToSlot.get(normalizeHex(part.color)) ?? 1;
      return buildPartObjectXml(idx + 1, part, baseMatGroupId, slot - 1);
    })
    .join('\n');

  const componentRefs = parts
    .map((_, idx) => `        <component objectid="${idx + 1}" />`)
    .join('\n');

  const assemblyXml = `    <object id="${assemblyId}" type="model" name="pudlo3d">
      <components>
${componentRefs}
      </components>
    </object>`;

  const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="pl-PL" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <metadata name="Application">pudlo3d</metadata>
  <resources>
${baseMaterialsXml}
${objectBlocks}
${assemblyXml}
  </resources>
  <build>
    <item objectid="${assemblyId}" />
  </build>
</model>`;

  const modelSettingsPartsXml = parts
    .map((part, idx) => {
      const slot = colorToSlot.get(normalizeHex(part.color)) ?? 1;
      return `    <part id="${idx + 1}" subtype="normal_part">
      <metadata key="name" value="${escapeXml(part.name)}"/>
      <metadata key="extruder" value="${slot}"/>
    </part>`;
    })
    .join('\n');

  const modelSettingsXml = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <object id="${assemblyId}">
    <metadata key="name" value="pudlo3d"/>
    <metadata key="extruder" value="1"/>
${modelSettingsPartsXml}
  </object>
</config>`;

  const projectSettingsJson = JSON.stringify(
    {
      filament_colour: palette,
      filament_type: palette.map(() => 'PLA'),
    },
    null,
    2
  );

  zip.file('[Content_Types].xml', contentTypesXml);
  zip.folder('_rels')?.file('.rels', relsXml);
  zip.folder('3D')?.file('3dmodel.model', modelXml);
  const metaFolder = zip.folder('Metadata');
  metaFolder?.file('model_settings.config', modelSettingsXml);
  metaFolder?.file('project_settings.config', projectSettingsJson);

  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}
