/* ==========================================================================
   The shapes the 3D machine turns into, and how they are cut into parts.

   Every shape is a set of convex polygons (about 3 units tall). Each
   polygon is sliced by a slightly uneven grid into armour panels, so the
   outline stays crisp while the inside is broken up like plating.
   Plain JavaScript with no three.js, so it can be checked on its own.
   ========================================================================== */

const star = () => {
  const R = 1.62, r = 0.66, out = [], inn = [];
  for (let k = 0; k < 5; k++) {
    const a = Math.PI / 2 + (k * 2 * Math.PI) / 5;
    out.push([Math.cos(a) * R, Math.sin(a) * R - 0.1]);
    const b = a + Math.PI / 5;
    inn.push([Math.cos(b) * r, Math.sin(b) * r - 0.1]);
  }
  const polys = [inn.slice()];
  for (let k = 0; k < 5; k++) polys.push([inn[(k + 4) % 5], inn[k], out[k]]);
  return polys;
};

const ring = (cx, cy, r0, r1, n, a0 = 0) => {
  const polys = [];
  for (let k = 0; k < n; k++) {
    const a = a0 + (k / n) * Math.PI * 2, b = a0 + ((k + 1) / n) * Math.PI * 2;
    polys.push([
      [cx + Math.cos(a) * r0, cy + Math.sin(a) * r0], [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1],
      [cx + Math.cos(b) * r1, cy + Math.sin(b) * r1], [cx + Math.cos(b) * r0, cy + Math.sin(b) * r0],
    ]);
  }
  return polys;
};

const shift = (polys, dx, dy = 0) => polys.map((p) => p.map(([x, y]) => [x + dx, y + dy]));
const mirrorX = (polys) => polys.map((p) => p.map(([x, y]) => [-x, y]));

const chevron = [
  [[-2.2, 0], [-1.55, 0], [-0.6, 1.1], [-1.25, 1.1]],
  [[-2.2, 0], [-1.25, -1.1], [-0.6, -1.1], [-1.55, 0]],
];

export const SHAPES = {
  // angular J and H
  jh: [
    [[-2.05, 1.15], [-0.3, 1.15], [-0.3, 1.35], [-0.45, 1.5], [-2.05, 1.5]],
    [[-1.0, -0.8], [-0.6, -0.95], [-0.6, 1.15], [-1.0, 1.15]],
    [[-1.3, -1.1], [-1.15, -1.5], [-0.6, -0.95], [-1.0, -0.8]],
    [[-1.85, -1.5], [-1.15, -1.5], [-1.3, -1.1], [-1.68, -1.1]],
    [[-2.3, -1.05], [-1.85, -1.5], [-1.68, -1.1], [-1.9, -0.88]],
    [[-2.3, -1.05], [-1.9, -0.88], [-1.9, -0.4], [-2.3, -0.4]],
    [[0.15, -1.5], [0.55, -1.5], [0.55, 1.5], [0.15, 1.5]],
    [[0.55, -1.5], [0.75, -1.3], [0.75, -0.18], [0.55, -0.18]],
    [[0.55, -0.18], [1.75, -0.18], [1.75, 0.22], [0.55, 0.22]],
    [[1.75, -1.5], [2.15, -1.5], [2.15, 1.5], [1.75, 1.5]],
    [[1.55, 0.22], [1.75, 0.22], [1.75, 1.5], [1.55, 1.3]],
  ],
  // A I
  ai: shift([
    [[-2.35, -1.5], [-1.73, -1.5], [-1.047, 0.55], [-1.667, 0.55]],
    [[-0.27, -1.5], [0.35, -1.5], [-0.333, 0.55], [-0.953, 0.55]],
    [[-1.667, 0.55], [-0.333, 0.55], [-0.65, 1.5], [-1.35, 1.5]],
    [[-1.413, -0.55], [-0.587, -0.55], [-0.72, -0.15], [-1.28, -0.15]],
    [[0.75, 1.1], [1.85, 1.1], [1.85, 1.35], [1.7, 1.5], [0.9, 1.5], [0.75, 1.35]],
    [[1.05, -1.1], [1.55, -1.1], [1.55, 1.1], [1.05, 1.1]],
    [[0.9, -1.5], [1.7, -1.5], [1.85, -1.35], [1.85, -1.1], [0.75, -1.1], [0.75, -1.35]],
  ], 0.25),
  star: star(),
  // </>
  code: [
    ...chevron,
    [[-0.7, -1.4], [-0.15, -1.4], [0.7, 1.4], [0.15, 1.4]],
    ...mirrorX(chevron),
  ],
  // 3 D
  threeD: [
    [[-2.3, 1.1], [-0.7, 1.1], [-0.7, 1.5], [-2.3, 1.5]],
    [[-0.7, 1.1], [-0.2, 1.1], [-0.2, 1.2], [-0.5, 1.5], [-0.7, 1.5]],
    [[-0.7, 0.2], [-0.35, 0.2], [-0.2, 0.35], [-0.2, 1.1], [-0.7, 1.1]],
    [[-1.7, -0.2], [-0.7, -0.2], [-0.7, 0.2], [-1.7, 0.2]],
    [[-0.7, -0.2], [-0.35, -0.2], [-0.35, 0.2], [-0.7, 0.2]],
    [[-0.7, -1.1], [-0.2, -1.1], [-0.2, -0.35], [-0.35, -0.2], [-0.7, -0.2]],
    [[-2.3, -1.5], [-0.7, -1.5], [-0.7, -1.1], [-2.3, -1.1]],
    [[-0.7, -1.5], [-0.5, -1.5], [-0.2, -1.2], [-0.2, -1.1], [-0.7, -1.1]],
    [[0.2, -1.5], [0.7, -1.5], [0.7, 1.5], [0.2, 1.5]],
    [[0.7, 1.1], [1.55, 1.1], [1.55, 1.5], [0.7, 1.5]],
    [[1.55, 1.1], [1.9, 0.75], [2.3, 0.75], [1.55, 1.5]],
    [[1.9, -0.75], [2.3, -0.75], [2.3, 0.75], [1.9, 0.75]],
    [[1.55, -1.5], [2.3, -0.75], [1.9, -0.75], [1.55, -1.1]],
    [[0.7, -1.5], [1.55, -1.5], [1.55, -1.1], [0.7, -1.1]],
  ],
  // a magnifying glass
  research: [
    ...ring(-0.4, 0.35, 0.72, 1.15, 16, Math.PI / 16),
    (() => {
      const ax = -0.4 + 1.1 * Math.cos(-Math.PI / 4), ay = 0.35 + 1.1 * Math.sin(-Math.PI / 4);
      const bx = 1.55, by = -1.6, nx = Math.SQRT1_2 * 0.27, ny = Math.SQRT1_2 * 0.27;
      return [[ax - nx, ay - ny], [bx - nx, by - ny], [bx + nx, by + ny], [ax + nx, ay + ny]];
    })(),
  ],
};

export const area = (p) => {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; }
  return a / 2;
};
export const centroid = (p) => {
  let cx = 0, cy = 0, a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length], f = x1 * y2 - x2 * y1;
    a += f; cx += (x1 + x2) * f; cy += (y1 + y2) * f;
  }
  return a ? [cx / (3 * a), cy / (3 * a)] : p[0];
};
const ccw = (p) => (area(p) < 0 ? p.slice().reverse() : p);

// Clip a convex polygon to an axis-aligned box (Sutherland-Hodgman).
function clipBox(poly, x0, y0, x1, y1) {
  let out = poly;
  const edges = [
    [(p) => p[0] >= x0, (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= y0, (a, b) => [a[0] + ((b[0] - a[0]) * (y0 - a[1])) / (b[1] - a[1]), y0]],
    [(p) => p[1] <= y1, (a, b) => [a[0] + ((b[0] - a[0]) * (y1 - a[1])) / (b[1] - a[1]), y1]],
  ];
  for (const [inside, cut] of edges) {
    const src = out; out = [];
    for (let i = 0; i < src.length; i++) {
      const a = src[i], b = src[(i + 1) % src.length];
      if (inside(b)) { if (!inside(a)) out.push(cut(a, b)); out.push(b); }
      else if (inside(a)) out.push(cut(a, b));
    }
    if (!out.length) return out;
  }
  // drop points that ended up on top of each other
  return out.filter((p, i) => { const q = out[(i + 1) % out.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
}

// Uneven cut positions across [a, b], roughly `len` apart.
function cuts(a, b, len, rand) {
  const n = Math.max(1, Math.round((b - a) / len));
  const xs = [a];
  for (let k = 1; k < n; k++) xs.push(a + ((b - a) * (k + (rand() - 0.5) * 0.45)) / n);
  xs.push(b);
  return xs;
}

// Removes cut lines that would leave a thin sliver.
function dropSlivers(poly, xs, tiny, vertical) {
  for (let i = 0; i < xs.length - 1 && xs.length > 2;) {
    const part = vertical ? clipBox(poly, xs[i], -1e3, xs[i + 1], 1e3) : clipBox(poly, -1e3, xs[i], 1e3, xs[i + 1]);
    if (part.length < 3 || area(part) < tiny) xs.splice(i + 1 === xs.length - 1 ? i : i + 1, 1);
    else i++;
  }
  return xs;
}

const rotate = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return p.map(([x, y]) => [x * c - y * s, x * s + y * c]); };

// Moves every edge of a convex polygon inwards by d.
export function inset(p, d) {
  const n = p.length, lines = [];
  for (let i = 0; i < n; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % n];
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const nx = -(y2 - y1) / len, ny = (x2 - x1) / len;          // inward normal (polygon is CCW)
    lines.push([x1 + nx * d, y1 + ny * d, x2 - x1, y2 - y1]);
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const [ax, ay, adx, ady] = lines[(i + n - 1) % n], [bx, by, bdx, bdy] = lines[i];
    const den = adx * bdy - ady * bdx;
    if (Math.abs(den) < 1e-9) { out.push([bx, by]); continue; }
    const t = ((bx - ax) * bdy - (by - ay) * bdx) / den;
    out.push([ax + adx * t, ay + ady * t]);
  }
  return area(out) > 0 ? out : null;
}

// Cuts a shape into armour panels. Returns the panels (convex polygons, CCW)
// and the original polygons (used for the glowing core behind them).
// Each polygon is turned so its longest edge runs up the page, cut into
// columns and then each column into rows (so seams are staggered like
// bricks), and turned back. Long strokes end up cut across, in segments.
export function cutShape(name, len, rand) {
  const core = SHAPES[name].map(ccw);
  const panels = [];
  const tiny = len * len * 0.3;
  for (const poly of core) {
    if (area(poly) < len * len * 1.4) { panels.push(poly); continue; }
    let best = 0, ang = 0;
    for (let i = 0; i < poly.length; i++) {
      const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length], l = Math.hypot(x2 - x1, y2 - y1);
      if (l > best) { best = l; ang = Math.atan2(y2 - y1, x2 - x1); }
    }
    const turn = Math.PI / 2 - ang;
    const rp = rotate(poly, turn);
    const xs = rp.map((p) => p[0]);
    const cx = dropSlivers(rp, cuts(Math.min(...xs), Math.max(...xs), len, rand), tiny, true);
    for (let i = 0; i < cx.length - 1; i++) {
      const col = clipBox(rp, cx[i] - 1e-6, -1e3, cx[i + 1] + 1e-6, 1e3);
      if (col.length < 3 || area(col) < 1e-4) continue;
      const ys = col.map((p) => p[1]);
      const cy = dropSlivers(col, cuts(Math.min(...ys), Math.max(...ys), len * 0.9, rand), tiny, false);
      for (let j = 0; j < cy.length - 1; j++) {
        const piece = clipBox(col, -1e3, cy[j] - 1e-6, 1e3, cy[j + 1] + 1e-6);
        if (piece.length >= 3 && area(piece) > 1e-4) panels.push(rotate(piece, -turn));
      }
    }
  }
  return { panels: panels.map(ccw), core };
}
