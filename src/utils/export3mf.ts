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

function get3mfObjectGroup(partName: string): string {
  if (
    partName === 'Korpus' ||
    partName === 'Dno' ||
    partName === 'Pasek' ||
    partName === 'Przegrody' ||
    partName === 'Wzór'
  ) {
    return 'Pudełko';
  }
  if (partName === 'Pokrywka' || partName === 'Wzór pokrywki') {
    return 'Pokrywka';
  }
  return partName;
}

/**
 * Buduje wielokolorowe archiwum 3MF zgodne z OrcaSlicer i ElegooSlicer:
 * - Każdy logiczny element (Pudełko, Pokrywka, Wkładka, Szufladki, Zaczepy, ścianki 5-częściowe)
 *   jest osobnym obiektem w <build>, dzięki czemu nie trzeba ich ręcznie rozdzielać w slicerze.
 * - Kolorowe części w obrębie jednego obiektu (np. Pudełko + Wzór, Pokrywka + Uchwyt/QR)
 *   są połączone jako pod-części jednego obiektu z przypisanym numerem filamentu (extruder 1..N).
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

  const partObjectsXml: string[] = [];
  const groups = new Map<
    string,
    Array<{ id: number; part: MeshPartData; slot: number }>
  >();

  let nextId = 1;
  for (const part of parts) {
    const objId = nextId++;
    const slot = colorToSlot.get(normalizeHex(part.color)) ?? 1;
    partObjectsXml.push(buildPartObjectXml(objId, part, baseMatGroupId, slot - 1));

    const groupName = get3mfObjectGroup(part.name);
    const list = groups.get(groupName) ?? [];
    list.push({ id: objId, part, slot });
    groups.set(groupName, list);
  }

  const assemblyObjectsXml: string[] = [];
  const buildItemsXml: string[] = [];
  const modelSettingsObjectsXml: string[] = [];

  for (const [groupName, items] of groups.entries()) {
    if (items.length === 1) {
      const only = items[0];
      buildItemsXml.push(`    <item objectid="${only.id}" />`);
      modelSettingsObjectsXml.push(
        `  <object id="${only.id}">
    <metadata key="name" value="${escapeXml(groupName)}"/>
    <metadata key="extruder" value="${only.slot}"/>
    <part id="${only.id}" subtype="normal_part">
      <metadata key="name" value="${escapeXml(only.part.name)}"/>
      <metadata key="extruder" value="${only.slot}"/>
    </part>
  </object>`
      );
    } else {
      const assemblyId = nextId++;
      const componentRefs = items
        .map((it) => `        <component objectid="${it.id}" />`)
        .join('\n');
      assemblyObjectsXml.push(
        `    <object id="${assemblyId}" type="model" name="${escapeXml(groupName)}">
      <components>
${componentRefs}
      </components>
    </object>`
      );
      buildItemsXml.push(`    <item objectid="${assemblyId}" />`);

      const partsXml = items
        .map(
          (it) => `    <part id="${it.id}" subtype="normal_part">
      <metadata key="name" value="${escapeXml(it.part.name)}"/>
      <metadata key="extruder" value="${it.slot}"/>
    </part>`
        )
        .join('\n');
      modelSettingsObjectsXml.push(
        `  <object id="${assemblyId}">
    <metadata key="name" value="${escapeXml(groupName)}"/>
    <metadata key="extruder" value="${items[0].slot}"/>
${partsXml}
  </object>`
      );
    }
  }

  const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="pl-PL" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <metadata name="Application">pudlo3d</metadata>
  <resources>
${baseMaterialsXml}
${partObjectsXml.join('\n')}
${assemblyObjectsXml.join('\n')}
  </resources>
  <build>
${buildItemsXml.join('\n')}
  </build>
</model>`;

  const modelSettingsXml = `<?xml version="1.0" encoding="UTF-8"?>
<config>
${modelSettingsObjectsXml.join('\n')}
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
