export interface VectorizedContour {
  polygons: [number, number][][];
  aspectRatio: number; // height / width
}

function traceContourGrid(grid: Uint8Array, w: number, h: number): [number, number][][] {
  const dirs: [number, number][] = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ];
  const edges = new Map<string, [number, number][]>();

  const addEdge = (x0: number, y0: number, x1: number, y1: number) => {
    const key = `${x0},${y0}`;
    const list = edges.get(key) ?? [];
    list.push([x1, y1]);
    edges.set(key, list);
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y * w + x] === 0) continue;
      if (y === 0 || grid[(y - 1) * w + x] === 0) addEdge(x, y, x + 1, y);
      if (x === w - 1 || grid[y * w + (x + 1)] === 0) addEdge(x + 1, y, x + 1, y + 1);
      if (y === h - 1 || grid[(y + 1) * w + x] === 0) addEdge(x + 1, y + 1, x, y + 1);
      if (x === 0 || grid[y * w + (x - 1)] === 0) addEdge(x, y + 1, x, y);
    }
  }

  const loops: [number, number][][] = [];
  while (edges.size > 0) {
    const firstKey = edges.keys().next().value as string;
    const [sx, sy] = firstKey.split(',').map(Number);
    const list = edges.get(firstKey)!;
    const nextPt = list.pop()!;
    if (list.length === 0) edges.delete(firstKey);

    const pts: [number, number][] = [[sx, sy]];
    let cx = nextPt[0];
    let cy = nextPt[1];
    let guard = 0;
    while ((cx !== sx || cy !== sy) && guard++ < 50000) {
      pts.push([cx, cy]);
      const k = `${cx},${cy}`;
      const cand = edges.get(k);
      if (!cand || cand.length === 0) break;
      const nxt = cand.pop()!;
      if (cand.length === 0) edges.delete(k);
      cx = nxt[0];
      cy = nxt[1];
    }

    // Simplify collinear vertices
    if (pts.length >= 4) {
      const simplified: [number, number][] = [];
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[(i - 1 + pts.length) % pts.length];
        const p1 = pts[i];
        const p2 = pts[(i + 1) % pts.length];
        const dx1 = p1[0] - p0[0];
        const dy1 = p1[1] - p0[1];
        const dx2 = p2[0] - p1[0];
        const dy2 = p2[1] - p1[1];
        if (dx1 * dy2 - dy1 * dx2 !== 0) {
          simplified.push(p1);
        }
      }
      if (simplified.length >= 3) loops.push(simplified);
    }
  }

  void dirs;
  return loops;
}

/**
 * Wczytuje obrazek (PNG/JPG/SVG) z DataURL/ObjectURL, wykrywa ciemny obiekt na jasnym tle
 * (lub nieprzezroczyste piksele SVG/PNG) i zwraca znormalizowane wielokąty 2D (szerokość = 1.0).
 */
export async function vectorizeImageToContour(
  src: string,
  threshold = 175
): Promise<VectorizedContour | null> {
  if (typeof document === 'undefined') return null;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Nie udało się wczytać obrazka.'));
    el.src = src;
  });

  const maxDim = 96;
  const scale = Math.min(maxDim / Math.max(1, img.width), maxDim / Math.max(1, img.height));
  const w = Math.max(12, Math.round(img.width * scale));
  const h = Math.max(12, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const data = ctx.getImageData(0, 0, w, h).data;
  const grid = new Uint8Array(w * h);

  let minX = w;
  let maxX = -1;
  let minY = h;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      if (lum < threshold) {
        grid[y * w + x] = 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return null;

  const rawLoops = traceContourGrid(grid, w, h);
  if (rawLoops.length === 0) return null;

  const spanX = maxX - minX + 1;
  const spanY = maxY - minY + 1;
  const cx = (minX + maxX + 1) / 2;
  const cy = (minY + maxY + 1) / 2;

  const normalized = rawLoops.map((loop) =>
    loop.map(([px, py]) => [
      (px - cx) / spanX,
      -(py - cy) / spanX,
    ] as [number, number])
  );

  return {
    polygons: normalized,
    aspectRatio: spanY / spanX,
  };
}

export const BUILTIN_CONTOUR_PRESETS: Array<{
  id: string;
  label: string;
  svgDataUrl: string;
}> = [
  {
    id: 'wrench',
    label: 'Klucz płaski',
    svgDataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><path fill="#000" d="M22 6a14 14 0 0 0 0 28 14 14 0 0 0 12-7h52a14 14 0 0 0 12 7 14 14 0 0 0 0-28 14 14 0 0 0-12 7H34A14 14 0 0 0 22 6z"/></svg>'
      ),
  },
  {
    id: 'usb',
    label: 'Pendrive USB',
    svgDataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 44"><rect x="6" y="8" width="76" height="28" rx="6" fill="#000"/><rect x="82" y="13" width="32" height="18" rx="2" fill="#000"/></svg>'
      ),
  },
  {
    id: 'battery',
    label: 'Bateria AA',
    svgDataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><rect x="8" y="6" width="96" height="28" rx="4" fill="#000"/><rect x="104" y="13" width="8" height="14" rx="2" fill="#000"/></svg>'
      ),
  },
];
