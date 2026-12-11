// Minimalny, w 100% lokalny generator matrycy QR (wersje 1–4, poziom korekcji L, tryb Byte)

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

interface QrVersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  ecCodewords: number;
  alignCenters: number[];
}

const QR_VERSIONS: QrVersionSpec[] = [
  { version: 1, size: 21, dataCodewords: 19, ecCodewords: 7, alignCenters: [] },
  { version: 2, size: 25, dataCodewords: 34, ecCodewords: 10, alignCenters: [6, 18] },
  { version: 3, size: 29, dataCodewords: 55, ecCodewords: 15, alignCenters: [6, 22] },
  { version: 4, size: 33, dataCodewords: 80, ecCodewords: 20, alignCenters: [6, 26] },
];

export function generateQrMatrix(text: string): boolean[][] {
  const clean = text.trim() || 'pudlo3d';
  const bytes = new TextEncoder().encode(clean);
  const spec =
    QR_VERSIONS.find((v) => v.dataCodewords >= bytes.length + 2) ??
    QR_VERSIONS[QR_VERSIONS.length - 1];

  const maxPayload = spec.dataCodewords - 2;
  const payload = bytes.slice(0, maxPayload);

  // Bit stream: 0100 (Byte mode) + 8-bit length + bytes + terminator + padding
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(payload.length, 8);
  for (const b of payload) pushBits(b, 8);
  pushBits(0, Math.min(4, spec.dataCodewords * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const dataWords = new Uint8Array(spec.dataCodewords);
  for (let i = 0; i < dataWords.length; i++) {
    if (i * 8 < bits.length) {
      let byte = 0;
      for (let b = 0; b < 8; b++) byte = (byte << 1) | (bits[i * 8 + b] ?? 0);
      dataWords[i] = byte;
    } else {
      dataWords[i] = (i - bits.length / 8) % 2 === 0 ? 0xec : 0x11;
    }
  }

  const ecWords = rsEncode(dataWords, spec.ecCodewords);
  const allCodewords = new Uint8Array(dataWords.length + ecWords.length);
  allCodewords.set(dataWords, 0);
  allCodewords.set(ecWords, dataWords.length);

  const n = spec.size;
  const mat: (boolean | null)[][] = Array.from({ length: n }, () =>
    Array<boolean | null>(n).fill(null)
  );
  const reserved: boolean[][] = Array.from({ length: n }, () =>
    Array<boolean>(n).fill(false)
  );

  const setFixed = (r: number, c: number, val: boolean) => {
    if (r >= 0 && r < n && c >= 0 && c < n) {
      mat[r][c] = val;
      reserved[r][c] = true;
    }
  };

  const drawFinder = (r0: number, c0: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = r0 + r;
        const cc = c0 + c;
        if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
        const on =
          r >= 0 &&
          r <= 6 &&
          c >= 0 &&
          c <= 6 &&
          (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        setFixed(rr, cc, on);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  for (let i = 8; i < n - 8; i++) {
    setFixed(6, i, i % 2 === 0);
    setFixed(i, 6, i % 2 === 0);
  }

  for (const ar of spec.alignCenters) {
    for (const ac of spec.alignCenters) {
      if (reserved[ar][ac]) continue;
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          const on = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
          setFixed(ar + r, ac + c, on);
        }
      }
    }
  }

  // Format info placeholder + dark module
  setFixed(n - 8, 8, true);
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      if (!reserved[8][i]) setFixed(8, i, false);
      if (!reserved[i][8]) setFixed(i, 8, false);
    }
  }
  for (let i = 0; i < 8; i++) {
    if (!reserved[8][n - 1 - i]) setFixed(8, n - 1 - i, false);
    if (i < 7 && !reserved[n - 1 - i][8]) setFixed(n - 1 - i, 8, false);
  }

  // Place data bits zig-zag
  const bitQueue: number[] = [];
  for (const w of allCodewords) {
    for (let b = 7; b >= 0; b--) bitQueue.push((w >> b) & 1);
  }
  let bitIdx = 0;
  let up = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < n; step++) {
      const r = up ? n - 1 - step : step;
      for (const dc of [0, -1]) {
        const c = col + dc;
        if (!reserved[r][c]) {
          const bit = bitIdx < bitQueue.length ? bitQueue[bitIdx++] : 0;
          // Apply mask pattern 0: (r + c) % 2 === 0
          const masked = (r + c) % 2 === 0 ? bit ^ 1 : bit;
          mat[r][c] = masked === 1;
        }
      }
    }
    up = !up;
  }

  // Format string for ECC L (01) + Mask 0 (000) -> 111011111000100
  const fmt = '111011111000100';
  const fmtCoordsA: [number, number][] = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  const fmtCoordsB: [number, number][] = [
    [n - 1, 8], [n - 2, 8], [n - 3, 8], [n - 4, 8], [n - 5, 8], [n - 6, 8], [n - 7, 8],
    [8, n - 8], [8, n - 7], [8, n - 6], [8, n - 5], [8, n - 4], [8, n - 3], [8, n - 2], [8, n - 1],
  ];
  for (let i = 0; i < 15; i++) {
    const bit = fmt[i] === '1';
    mat[fmtCoordsA[i][0]][fmtCoordsA[i][1]] = bit;
    mat[fmtCoordsB[i][0]][fmtCoordsB[i][1]] = bit;
  }

  return mat.map((row) => row.map((cell) => Boolean(cell)));
}
