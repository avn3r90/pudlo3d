import JSZip from 'jszip';
import type { MeshPartData } from '../types/cad';

/**
 * Tworzy binarny plik STL dla podanej listy części (łącząc je w jeden strumień trójkątów).
 * Wszystkie współrzędne pozostają w mm (układ Z-up zgodny ze slicerami FDM).
 */
export function buildBinaryStlBlob(parts: MeshPartData[]): Blob {
  let totalTriangles = 0;
  for (const part of parts) {
    totalTriangles += part.indices.length / 3;
  }

  const bufferLength = 84 + totalTriangles * 50;
  const buffer = new ArrayBuffer(bufferLength);
  const view = new DataView(buffer);

  const header = 'pudlo3d binary STL (units: mm)';
  for (let i = 0; i < header.length && i < 80; i++) {
    view.setUint8(i, header.charCodeAt(i));
  }

  view.setUint32(80, totalTriangles, true);

  let offset = 84;
  for (const part of parts) {
    const { positions, indices } = part;
    const triCount = indices.length / 3;

    for (let t = 0; t < triCount; t++) {
      const i0 = indices[t * 3] * 3;
      const i1 = indices[t * 3 + 1] * 3;
      const i2 = indices[t * 3 + 2] * 3;

      const ax = positions[i0];
      const ay = positions[i0 + 1];
      const az = positions[i0 + 2];

      const bx = positions[i1];
      const by = positions[i1 + 1];
      const bz = positions[i1 + 2];

      const cx = positions[i2];
      const cy = positions[i2 + 1];
      const cz = positions[i2 + 2];

      const ux = bx - ax;
      const uy = by - ay;
      const uz = bz - az;
      const vx = cx - ax;
      const vy = cy - ay;
      const vz = cz - az;

      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz);
      if (len > 1e-12) {
        nx /= len;
        ny /= len;
        nz /= len;
      } else {
        nx = 0;
        ny = 0;
        nz = 1;
      }

      view.setFloat32(offset, nx, true);
      view.setFloat32(offset + 4, ny, true);
      view.setFloat32(offset + 8, nz, true);

      view.setFloat32(offset + 12, ax, true);
      view.setFloat32(offset + 16, ay, true);
      view.setFloat32(offset + 20, az, true);

      view.setFloat32(offset + 24, bx, true);
      view.setFloat32(offset + 28, by, true);
      view.setFloat32(offset + 32, bz, true);

      view.setFloat32(offset + 36, cx, true);
      view.setFloat32(offset + 40, cy, true);
      view.setFloat32(offset + 44, cz, true);

      view.setUint16(offset + 48, 0, true);
      offset += 50;
    }
  }

  return new Blob([buffer], { type: 'application/octet-stream' });
}

/**
 * Pakuje osobne pliki STL dla każdego koloru do jednego archiwum ZIP,
 * zachowując wspólny układ współrzędnych.
 */
export async function buildStlColorZipBlob(parts: MeshPartData[]): Promise<Blob> {
  const zip = new JSZip();
  const byColor = new Map<string, MeshPartData[]>();

  for (const part of parts) {
    const key = part.color.toLowerCase();
    const list = byColor.get(key) ?? [];
    list.push(part);
    byColor.set(key, list);
  }

  let idx = 1;
  for (const [colorHex, group] of byColor.entries()) {
    const names = group.map((p) => p.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')).join('_');
    const cleanHex = colorHex.replace('#', '');
    const stlBlob = buildBinaryStlBlob(group);
    zip.file(`${idx}_${names}_${cleanHex}.stl`, stlBlob);
    idx++;
  }

  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
