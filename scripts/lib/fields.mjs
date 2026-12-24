// Geometry for the field map, ported from the portfolio (src/lib/fields.ts):
// a weighted Voronoi (power) diagram, cut into terraces, plus the mesh.

/** Keep the part of a convex polygon where a·x + b·y <= k. */
function clip(polygon, a, b, k) {
  const out = [];
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i];
    const q = polygon[(i + 1) % polygon.length];
    const dp = a * p[0] + b * p[1] - k;
    const dq = a * q[0] + b * q[1] - k;
    if (dp <= 0) out.push(p);
    if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
      const t = dp / (dp - dq);
      out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
  }
  return out;
}

/** One polygon per site. A site with a low enough weight gets an empty one. */
export function cells(sites, width, height) {
  return sites.map((p, i) => {
    let polygon = [[0, 0], [width, 0], [width, height], [0, height]];
    sites.forEach((q, j) => {
      if (i === j || polygon.length < 3) return;
      polygon = clip(
        polygon,
        2 * (q.x - p.x),
        2 * (q.y - p.y),
        q.x * q.x + q.y * q.y - q.weight - p.x * p.x - p.y * p.y + p.weight,
      );
    });
    return polygon.length < 3 ? [] : polygon;
  });
}

/** Move every edge of a convex polygon inwards by `distance`. */
export function inset(polygon, distance) {
  let out = polygon;
  for (let i = 0; i < polygon.length && out.length > 2; i++) {
    const p = polygon[i];
    const q = polygon[(i + 1) % polygon.length];
    const ex = q[0] - p[0];
    const ey = q[1] - p[1];
    const length = Math.hypot(ex, ey);
    if (length < 0.01) continue;
    const a = ey / length;
    const b = -ex / length;
    out = clip(out, a, b, a * p[0] + b * p[1] - distance);
  }
  return out.length < 3 ? [] : out;
}

/** SVG path for a polygon with rounded corners. */
export function roundedPath(polygon, radius) {
  const n = polygon.length;
  if (n < 3) return "";
  const f = (v) => String(+v.toFixed(1));
  let d = "";
  for (let i = 0; i < n; i++) {
    const before = polygon[(i + n - 1) % n];
    const p = polygon[i];
    const after = polygon[(i + 1) % n];
    const lb = Math.hypot(before[0] - p[0], before[1] - p[1]) || 1;
    const la = Math.hypot(after[0] - p[0], after[1] - p[1]) || 1;
    const rb = Math.min(radius, lb / 2) / lb;
    const ra = Math.min(radius, la / 2) / la;
    d += `${i ? "L" : "M"}${f(p[0] + (before[0] - p[0]) * rb)} ${f(p[1] + (before[1] - p[1]) * rb)}`;
    d += `Q${f(p[0])} ${f(p[1])} ${f(p[0] + (after[0] - p[0]) * ra)} ${f(p[1] + (after[1] - p[1]) * ra)}`;
  }
  return `${d}Z`;
}

/** Terrace lines inside a plot, spaced a little wider towards the middle. */
export function terraces(polygon, count = 12, scale = 1) {
  let d = "";
  let distance = 14 * scale;
  for (let k = 1; k <= count; k++) {
    const ring = inset(polygon, distance);
    if (!ring.length) break;
    d += roundedPath(ring, (60 + k * 10) * scale);
    distance += (14 + k * 1.5) * scale;
  }
  return d;
}

/** Gabriel graph: link two nodes when no third node sits between them. */
export function meshLinks(nodes) {
  let d = "";
  nodes.forEach((p, i) =>
    nodes.forEach((q, j) => {
      if (j <= i) return;
      const mx = (p.x + q.x) / 2;
      const my = (p.y + q.y) / 2;
      const r = Math.hypot(p.x - q.x, p.y - q.y) / 2;
      const clear = nodes.every(
        (n, k) => k === i || k === j || Math.hypot(n.x - mx, n.y - my) >= r,
      );
      if (clear) d += `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
    }),
  );
  return d;
}

export function area(polygon) {
  return polygon.reduce((sum, [x, y], i) => {
    const [nx, ny] = polygon[(i + 1) % polygon.length];
    return sum + (x * ny - nx * y) / 2;
  }, 0);
}

export function centroid(polygon) {
  const a = area(polygon);
  let cx = 0;
  let cy = 0;
  polygon.forEach(([x, y], i) => {
    const [nx, ny] = polygon[(i + 1) % polygon.length];
    const cross = x * ny - nx * y;
    cx += (x + nx) * cross;
    cy += (y + ny) * cross;
  });
  return [cx / (6 * a), cy / (6 * a)];
}

/**
 * Plots whose areas follow `shares` (which add up to 1). Sites drift to the
 * middle of their plot while the weights grow or shrink each one to size.
 */
export function proportionalCells(shares, width, height) {
  const total = width * height;
  const sites = shares.map((share, i) => {
    // Lay the sites out in a zigzag, largest first
    const t = (i + 0.5) / shares.length;
    return { x: t * width, y: (i % 2 ? 0.7 : 0.3) * height, weight: 0, target: share * total };
  });
  const ROUNDS = 1500;
  let polygons = [];
  for (let round = 0; round <= ROUNDS; round++) {
    polygons = cells(sites, width, height);
    if (round === ROUNDS) break;
    const moving = round < ROUNDS * 0.6;
    sites.forEach((site, i) => {
      const polygon = polygons[i];
      const size = polygon.length ? area(polygon) : 0;
      if (moving && size > 1) {
        const [x, y] = centroid(polygon);
        site.x += (x - site.x) * 0.2;
        site.y += (y - site.y) * 0.2;
      }
      site.weight += (site.target - size) * 0.12;
    });
  }
  return polygons;
}

/** Left and right edge of a convex polygon at height `y`. */
export function chord(polygon, y) {
  const xs = [];
  polygon.forEach(([ax, ay], i) => {
    const [bx, by] = polygon[(i + 1) % polygon.length];
    if (ay !== by && Math.min(ay, by) <= y && y <= Math.max(ay, by)) {
      xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    }
  });
  return [Math.min(...xs), Math.max(...xs)];
}

/** True when two plots share a stretch of edge. */
export function touching(a, b) {
  const near = a.filter(([x, y]) =>
    b.some(([bx, by], i) => {
      const [cx, cy] = b[(i + 1) % b.length];
      const length = Math.hypot(cx - bx, cy - by) || 1;
      const t = ((x - bx) * (cx - bx) + (y - by) * (cy - by)) / length ** 2;
      if (t < -0.01 || t > 1.01) return false;
      return Math.abs((x - bx) * (cy - by) - (y - by) * (cx - bx)) / length < 1;
    }),
  );
  return near.length > 0;
}
