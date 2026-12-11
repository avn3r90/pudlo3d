export interface TextFontOption {
  id: string;
  label: string;
  cssFont: string;
}

export const TEXT_FONTS: TextFontOption[] = [
  { id: 'sans', label: 'Nowoczesna (Sans)', cssFont: '700 64px Inter, Arial, sans-serif' },
  { id: 'impact', label: 'Techniczna (Gruba)', cssFont: '900 64px Impact, "Arial Black", sans-serif' },
  { id: 'mono', label: 'Maszynowa (Mono)', cssFont: '700 60px "Courier New", Consolas, monospace' },
  { id: 'serif', label: 'Klasyczna (Szeryf)', cssFont: '700 64px Georgia, "Times New Roman", serif' },
  { id: 'rounded', label: 'Zaokrąglona', cssFont: '700 64px "Trebuchet MS", Verdana, sans-serif' },
  { id: 'script', label: 'Ozdobna (Pisanka)', cssFont: 'italic 700 64px "Comic Sans MS", cursive' },
  { id: 'condensed', label: 'Wąska (Condensed)', cssFont: '700 64px "Arial Narrow", Tahoma, sans-serif' },
  { id: 'stencil', label: 'Przemysłowa (Bold)', cssFont: '900 62px "Segoe UI Black", Verdana, sans-serif' },
  { id: 'slab', label: 'Komiksowa', cssFont: '700 62px "Trebuchet MS", cursive, sans-serif' },
  { id: 'nerd', label: 'Nerd / Symbole', cssFont: '700 60px "Segoe UI Symbol", "Apple Color Emoji", "Noto Color Emoji", sans-serif' },
];

export const QUICK_SYMBOLS = [
  '🔧', '🔩', '⚙️', '🔋', '💡', '📦', '❤️', '⭐', '🔥', '⚡',
  '🏠', '🎵', '📌', '🔍', '✂️', '🔑', '📐', '🧲', '💎', '☠️',
];

export interface VectorizedText {
  polygons: [number, number][][];
  widthMm: number;
  heightMm: number;
}

/**
 * Rasteryzuje tekst (w tym dowolne fonty i emoji/symbole) na Canvasie
 * i zamienia go na uproszczone wielokąty 2D (Marching Squares) w jednostkach mm.
 */
export function vectorizeTextToPolygons(
  text: string,
  fontId: string,
  targetHeightMm: number
): VectorizedText | null {
  const clean = text.trim();
  if (!clean || typeof document === 'undefined') return null;

  const fontOpt = TEXT_FONTS.find((f) => f.id === fontId) ?? TEXT_FONTS[0];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.font = fontOpt.cssFont;
  const metrics = ctx.measureText(clean);
  const pad = 12;
  const textW = Math.ceil(Math.max(20, metrics.width));
  const textH = 84;

  const w = Math.min(720, textW + pad * 2);
  const h = textH + pad * 2;
  canvas.width = w;
  canvas.height = h;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);
  ctx.font = fontOpt.cssFont;
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(clean, w / 2, h / 2, w - pad);

  const img = ctx.getImageData(0, 0, w, h).data;
  const grid = new Uint8Array(w * h);
  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      // Jasność piksela (obsługuje też kolorowe emoji!)
      const lum = img[idx] * 0.3 + img[idx + 1] * 0.59 + img[idx + 2] * 0.11;
      if (lum > 90) {
        grid[y * w + x] = 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return null;

  // Wyciąganie krawędzi brzegowych między pikselami 1 i 0 (bezstratne dla oczek w literach)
  const edgeMap = new Map<string, [number, number][]>();
  const addEdge = (x1: number, y1: number, x2: number, y2: number) => {
    const k = `${x1},${y1}`;
    const list = edgeMap.get(k);
    if (list) list.push([x2, y2]);
    else edgeMap.set(k, [[x2, y2]]);
  };

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (grid[y * w + x] === 0) continue;
      // Górna krawędź piksela
      if (y === 0 || grid[(y - 1) * w + x] === 0) addEdge(x, y, x + 1, y);
      // Prawa krawędź
      if (x === w - 1 || grid[y * w + (x + 1)] === 0) addEdge(x + 1, y, x + 1, y + 1);
      // Dolna krawędź
      if (y === h - 1 || grid[(y + 1) * w + x] === 0) addEdge(x + 1, y + 1, x, y + 1);
      // Lewa krawędź
      if (x === 0 || grid[y * w + (x - 1)] === 0) addEdge(x, y + 1, x, y);
    }
  }

  const rawLoops: [number, number][][] = [];
  for (const [startKey, targets] of edgeMap.entries()) {
    while (targets.length > 0) {
      const [sx, sy] = startKey.split(',').map(Number);
      const next = targets.pop()!;
      const loop: [number, number][] = [[sx, sy], next];
      let cx = next[0];
      let cy = next[1];
      let guard = 0;

      while ((cx !== sx || cy !== sy) && guard < 50000) {
        guard++;
        const k = `${cx},${cy}`;
        const list = edgeMap.get(k);
        if (!list || list.length === 0) break;
        const nxt = list.pop()!;
        loop.push(nxt);
        cx = nxt[0];
        cy = nxt[1];
      }

      if (loop.length >= 4 && cx === sx && cy === sy) {
        loop.pop(); // usuń powtórzony punkt startowy
        rawLoops.push(loop);
      }
    }
  }

  if (rawLoops.length === 0) return null;

  const pxHeight = Math.max(1, maxY - minY + 1);
  const pxWidth = Math.max(1, maxX - minX + 1);
  const scale = targetHeightMm / pxHeight;
  const cxMid = (minX + maxX + 1) / 2;
  const cyMid = (minY + maxY + 1) / 2;

  const polygons: [number, number][][] = [];
  for (const loop of rawLoops) {
    // Uproszczenie współliniowych odcinków (redukuje rozmiar siatki ~5x)
    const simplified: [number, number][] = [];
    for (let i = 0; i < loop.length; i++) {
      const prev = loop[(i - 1 + loop.length) % loop.length];
      const curr = loop[i];
      const next = loop[(i + 1) % loop.length];
      const dx1 = curr[0] - prev[0];
      const dy1 = curr[1] - prev[1];
      const dx2 = next[0] - curr[0];
      const dy2 = next[1] - curr[1];
      if (dx1 * dy2 - dy1 * dx2 !== 0) {
        // W Canvas Y rośnie w dół, w CAD Y rośnie w górę -> odwracamy Y
        simplified.push([(curr[0] - cxMid) * scale, (cyMid - curr[1]) * scale]);
      }
    }
    if (simplified.length >= 3) {
      polygons.push(simplified);
    }
  }

  return {
    polygons,
    widthMm: pxWidth * scale,
    heightMm: targetHeightMm,
  };
}
