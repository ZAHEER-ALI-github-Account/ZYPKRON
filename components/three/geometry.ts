/** Tools for building curved, bevelled armour plates in code. */
import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

export type Point = readonly [number, number];
/** Maps flat plate coordinates to a point in space. u runs to the right and v runs up, seen from outside. */
export type Surface = (u: number, v: number, out: THREE.Vector3) => THREE.Vector3;

const rad = THREE.MathUtils.degToRad;

const separate = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);

/** Smooth curve through [x, value] keys. */
export function curve(unordered: readonly Point[], loop = 0) {
  const keys = [...unordered].sort((a, b) => a[0] - b[0]);
  const xs = keys.map((k) => k[0]);
  const ys = keys.map((k) => k[1]);
  const n = keys.length;
  const at = (i: number): Point =>
    loop
      ? [xs[((i % n) + n) % n] + Math.floor(i / n) * loop, ys[((i % n) + n) % n]]
      : [xs[Math.max(0, Math.min(n - 1, i))], ys[Math.max(0, Math.min(n - 1, i))]];
  const slopes = Array.from({ length: n + 1 }, (_, i) => {
    const [a, b] = [at(i - 1), at(i + 1)];
    return b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]);
  });
  const px = Array.from({ length: n + 1 }, (_, i) => at(i)[0]);
  const py = Array.from({ length: n + 1 }, (_, i) => at(i)[1]);
  return (x: number) => {
    if (loop) x = xs[0] + ((((x - xs[0]) % loop) + loop) % loop);
    else x = Math.max(xs[0], Math.min(xs[n - 1], x));
    let i = 0;
    while (i < n - 1 && x > xs[i + 1]) i++;
    if (!loop && i === n - 1) i--;
    const y0 = py[i];
    const y1 = py[i + 1];
    const h = px[i + 1] - px[i];
    const t = (x - px[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * y0 +
      (t3 - 2 * t2 + t) * h * slopes[i] +
      (3 * t2 - 2 * t3) * y1 +
      (t3 - t2) * h * slopes[i + 1]
    );
  };
}

/** Radius of a rounded-square section: n = 2 is an ellipse, larger n is squarer. */
const superRadius = (cos: number, sin: number, a: number, b: number, n: number) =>
  Math.pow(Math.pow(Math.abs(cos) / a, n) + Math.pow(Math.abs(sin) / b, n), -1 / n);

/**
 * Bands that wrap around the x axis, like a helmet. u is the angle to the side and v the angle
 * from front (0) over the top (90) to the back (180), both in degrees.
 */
export function bandSurface(o: {
  center: [number, number, number];
  halfWidth: number;
  profile: (angle: number) => number;
  n?: number;
  warp?: (p: THREE.Vector3) => void;
}): Surface {
  return (u, v, out) => {
    const [l, f] = [rad(u), rad(v)];
    const [c, s] = [Math.cos(l), Math.sin(l)];
    const k = superRadius(c, s, 1, 1, o.n ?? 2.4);
    const r = o.profile(v) * k * c;
    out.set(o.halfWidth * k * s, r * Math.sin(f), r * Math.cos(f));
    o.warp?.(out);
    return out.add(new THREE.Vector3(...o.center));
  };
}

export interface LoftKey {
  v: number;
  y: number;
  w: number;
  front: number;
  back: number;
  z?: number;
}

/** A body with a changing cross-section up the y axis. u is the distance around it from the front, at the given radius. */
export function loftSurface(keys: LoftKey[], radius: number, n = 2.6): Surface {
  const channel = (get: (k: LoftKey) => number) => curve(keys.map((k) => [k.v, get(k)] as const));
  const [y, w, front, back, z] = [
    channel((k) => k.y),
    channel((k) => k.w),
    channel((k) => k.front),
    channel((k) => k.back),
    channel((k) => k.z ?? 0),
  ];
  return (u, v, out) => {
    const [c, s] = [Math.cos(u / radius), Math.sin(u / radius)];
    const depth = THREE.MathUtils.lerp(back(v), front(v), THREE.MathUtils.smoothstep(c, -0.35, 0.35));
    const r = superRadius(c, s, depth, w(v), n);
    return out.set(r * s, y(v), z(v) + r * c);
  };
}

export const flat: Surface = (u, v, out) => out.set(u, v, 0);

/** Polygon with softly rounded corners. */
export function polygon(points: readonly Point[], round = 0): THREE.Shape {
  const shape = new THREE.Shape();
  const n = points.length;
  points.forEach((p, i) => {
    const [a, b] = [points[(i + n - 1) % n], points[(i + 1) % n]];
    const toward = (q: Point): Point => {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const k = Math.min(round / d, 0.45);
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    };
    if (!round) {
      if (i) shape.lineTo(...p);
      else shape.moveTo(...p);
      return;
    }
    const [start, end] = [toward(a), toward(b)];
    if (i) shape.lineTo(...start);
    else shape.moveTo(...start);
    shape.quadraticCurveTo(p[0], p[1], end[0], end[1]);
  });
  shape.closePath();
  return shape;
}

/** Turns a line of points into a band of the given width, with mitred corners. */
export function strip(points: readonly Point[], width: number, scaleU = 1): Point[] {
  const left: Point[] = [];
  const right: Point[] = [];
  points.forEach((p, i) => {
    const dir = (a: Point, b: Point) => {
      const d: Point = [(b[0] - a[0]) / scaleU, b[1] - a[1]];
      const l = Math.hypot(...d);
      return [d[0] / l, d[1] / l] as const;
    };
    const before = i ? dir(points[i - 1], p) : dir(p, points[1]);
    const after = i < points.length - 1 ? dir(p, points[i + 1]) : before;
    const normal = [-(before[1] + after[1]), before[0] + after[0]];
    const l = Math.hypot(...normal);
    const cos = (normal[0] * -before[1] + normal[1] * before[0]) / l;
    const k = width / 2 / l / Math.max(cos, 0.4);
    left.push([p[0] + normal[0] * k * scaleU, p[1] + normal[1] * k]);
    right.unshift([p[0] - normal[0] * k * scaleU, p[1] - normal[1] * k]);
  });
  return [...left, ...right];
}

/** Moves every edge of a convex outline outwards. */
function grow(points: Point[], by: number): Point[] {
  const area = points.reduce((sum, [x, y], i) => {
    const [a, b] = points[(i + 1) % points.length];
    return sum + x * b - a * y;
  }, 0);
  const side = by * Math.sign(area);
  return points.map((p, i) => {
    const unitTo = (a: Point, b: Point) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    };
    const [x0, y0] = unitTo(points[(i + points.length - 1) % points.length], p);
    const [x1, y1] = unitTo(p, points[(i + 1) % points.length]);
    const k = side / Math.max(1 + x0 * x1 + y0 * y1, 0.3);
    return [p[0] + (y0 + y1) * k, p[1] - (x0 + x1) * k];
  });
}

export interface PlateOptions {
  /** Size of one surface unit, so that bevels stay even. For surfaces in degrees this is about radius * pi / 180. */
  unit?: number;
  depth?: number;
  bevel?: number;
  /** Distance of the underside from the surface. */
  lift?: number;
  round?: number;
  holes?: readonly (readonly Point[])[];
  /** Widens the holes, because rounded edges make narrow slots look closed. */
  holeGrow?: number;
  /** Keep the underside, for parts that open. */
  closed?: boolean;
  maxEdge?: number;
}

interface Vertex {
  p: THREE.Vector3;
  n: THREE.Vector3;
}

/** Splits long edges at their midpoint until every edge can follow the curve. */
function subdivide(a: Vertex, b: Vertex, c: Vertex, max: number, emit: (v: Vertex) => void) {
  const flatDistance = (x: Vertex, y: Vertex) => Math.hypot(x.p.x - y.p.x, x.p.y - y.p.y);
  const [ab, bc, ca] = [flatDistance(a, b), flatDistance(b, c), flatDistance(c, a)];
  const longest = Math.max(ab, bc, ca);
  if (longest <= max) {
    emit(a);
    emit(b);
    emit(c);
    return;
  }
  const mid = (x: Vertex, y: Vertex): Vertex => ({
    p: x.p.clone().lerp(y.p, 0.5),
    n: x.n.clone().lerp(y.n, 0.5).normalize(),
  });
  if (longest === ab) {
    const m = mid(a, b);
    subdivide(a, m, c, max, emit);
    subdivide(m, b, c, max, emit);
  } else if (longest === bc) {
    const m = mid(b, c);
    subdivide(a, b, m, max, emit);
    subdivide(a, m, c, max, emit);
  } else {
    const m = mid(c, a);
    subdivide(a, b, m, max, emit);
    subdivide(m, b, c, max, emit);
  }
}

/** A thick plate with rounded edges, bent onto a surface. */
export function plate(surface: Surface, outline: readonly Point[] | THREE.Shape, o: PlateOptions = {}) {
  const { unit = 1, depth = 0.03, bevel = 0.012, lift = 0, round = 0.045, maxEdge = 0.065 } = o;
  const toFlat = (points: readonly Point[]) => points.map(([x, y]): Point => [x * unit, y * unit]);
  const shape = outline instanceof THREE.Shape ? outline : polygon(toFlat(outline), round);
  for (const hole of o.holes ?? []) shape.holes.push(polygon(grow(toFlat(hole), o.holeGrow ?? 0), round * 0.6));

  const flatGeometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(depth - 2 * bevel, 0.001),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: bevel > 0.006 ? 3 : 1,
    curveSegments: 8,
  });
  const [caps, sides] = flatGeometry.groups;
  const all = separate(flatGeometry);
  const cut = (group: { start: number; count: number }) => {
    const g = new THREE.BufferGeometry();
    const from = all.getAttribute("position").array.slice(group.start * 3, (group.start + group.count) * 3);
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(from), 3));
    return g;
  };
  const capPart = cut(caps);
  capPart.computeVertexNormals();
  const sidePart = toCreasedNormals(cut(sides), 0.7);

  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const e = 0.0015;
  const bottom = lift + bevel;
  /** Position and local axes on the surface. Neighbouring triangles share them. */
  const frames = new Map<number, { S: THREE.Vector3; A: THREE.Vector3; B: THREE.Vector3; N: THREE.Vector3 }>();
  const frameAt = (x: number, y: number) => {
    const key = Math.round(x * 1e5) * 1e7 + Math.round(y * 1e5);
    const known = frames.get(key);
    if (known) return known;
    const S = surface(x / unit, y / unit, new THREE.Vector3());
    const Su = surface((x + e) / unit, y / unit, new THREE.Vector3()).sub(S);
    const Sv = surface(x / unit, (y + e) / unit, new THREE.Vector3()).sub(S);
    const N = Su.clone().cross(Sv).normalize();
    const frame = { S, A: Sv.cross(N).normalize(), B: N.clone().cross(Su).normalize(), N };
    frames.set(key, frame);
    return frame;
  };
  const emit = ({ p, n }: Vertex) => {
    const { S, A, B, N } = frameAt(p.x, p.y);
    const z = p.z + bottom;
    position.push(S.x + N.x * z, S.y + N.y * z, S.z + N.z * z);
    const x = A.x * n.x + B.x * n.y + N.x * n.z;
    const y = A.y * n.x + B.y * n.y + N.y * n.z;
    const w = A.z * n.x + B.z * n.y + N.z * n.z;
    const l = Math.hypot(x, y, w) || 1;
    normal.push(x / l, y / l, w / l);
    uv.push(p.x, p.y);
  };
  for (const part of [capPart, sidePart]) {
    const pos = part.getAttribute("position");
    const nor = part.getAttribute("normal");
    const vertex = (i: number): Vertex => ({
      p: new THREE.Vector3().fromBufferAttribute(pos, i),
      n: new THREE.Vector3().fromBufferAttribute(nor, i),
    });
    for (let i = 0; i < pos.count; i += 3) {
      const [a, b, c] = [vertex(i), vertex(i + 1), vertex(i + 2)];
      // The underside and lower bevel of a fixed plate can never be seen.
      if (!o.closed && (part === capPart ? a.n.z < 0 : Math.max(a.p.z, b.p.z, c.p.z) <= 1e-6)) continue;
      subdivide(a, b, c, maxEdge, emit);
    }
  }
  return make(position, normal, uv);
}

function make(position: number[], normal: number[], uv: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** A smooth skin over part of a surface. */
export function skin(surface: Surface, u: Point, v: Point, segments: Point, lift = 0) {
  const g = new THREE.PlaneGeometry(1, 1, segments[0], segments[1]);
  const pos = g.getAttribute("position");
  const [S, Su, Sv] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < pos.count; i++) {
    const x = u[0] + (u[1] - u[0]) * (pos.getX(i) + 0.5);
    const y = v[0] + (v[1] - v[0]) * (pos.getY(i) + 0.5);
    surface(x, y, S);
    surface(x + (u[1] - u[0]) * 1e-3, y, Su).sub(S);
    surface(x, y + (v[1] - v[0]) * 1e-3, Sv).sub(S);
    S.addScaledVector(Su.cross(Sv).normalize(), lift);
    pos.setXYZ(i, S.x, S.y, S.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Turned part around the y axis. Points are [radius, height], from bottom to top. */
export function lathe(points: readonly Point[], segments = 96, crease = 0.5) {
  const g = new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments);
  return toCreasedNormals(separate(g), crease);
}

/** Ring with a bevelled rectangular section, centred on the origin and facing +z. */
export function ring(radius: number, width: number, depth: number, bevel = 0.006, segments = 128) {
  const [r0, r1, h] = [radius - width / 2, radius + width / 2, depth / 2];
  const g = lathe(
    [
      [r0, -h + bevel],
      [r0 + bevel, -h],
      [r1 - bevel, -h],
      [r1, -h + bevel],
      [r1, h - bevel],
      [r1 - bevel, h],
      [r0 + bevel, h],
      [r0, h - bevel],
      [r0, -h + bevel],
    ],
    segments,
    0.4,
  );
  return g.rotateX(Math.PI / 2);
}

export function cable(points: readonly (readonly [number, number, number])[], radius: number, segments = 48) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(path, segments, radius, 14);
}

/** Moves a part from the origin (facing +z) onto a surface point, facing outwards. */
export function onto(surface: Surface, u: number, v: number, lift = 0, spin = 0): THREE.Matrix4 {
  const [p, su, sv] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  surface(u, v, p);
  surface(u + 0.01, v, su).sub(p).normalize();
  surface(u, v + 0.01, sv).sub(p);
  const n = su.clone().cross(sv).normalize();
  const y = n.clone().cross(su);
  return new THREE.Matrix4()
    .makeBasis(su, y, n)
    .setPosition(p.addScaledVector(n, lift))
    .multiply(new THREE.Matrix4().makeRotationZ(spin));
}

export function mirrorX(source: THREE.BufferGeometry) {
  const g = source.index ? source.toNonIndexed() : source.clone();
  for (const name of ["position", "normal"]) {
    const a = g.getAttribute(name);
    for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
    for (let i = 0; i < a.count; i += 3) {
      const [x, y, z] = [a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)];
      a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2));
      a.setXYZ(i + 2, x, y, z);
    }
  }
  return g;
}

/** Collects geometry by material and joins it, so each part needs few draw calls. */
export class Assembly<M extends string> {
  private parts = new Map<M, THREE.BufferGeometry[]>();

  add(material: M, ...geometries: THREE.BufferGeometry[]) {
    const list = this.parts.get(material) ?? [];
    for (const g of geometries) {
      const flatG = g.index ? g.toNonIndexed() : g;
      for (const name of Object.keys(flatG.attributes)) {
        if (!["position", "normal", "uv"].includes(name)) flatG.deleteAttribute(name);
      }
      if (!flatG.getAttribute("uv")) {
        flatG.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(flatG.getAttribute("position").count * 2), 2));
      }
      flatG.clearGroups();
      list.push(flatG);
    }
    this.parts.set(material, list);
    return this;
  }

  /** Adds the same geometry on both sides. */
  both(material: M, ...geometries: THREE.BufferGeometry[]) {
    return this.add(material, ...geometries, ...geometries.map(mirrorX));
  }

  build(mirrored = false): { material: M; geometry: THREE.BufferGeometry }[] {
    return [...this.parts].map(([material, list]) => {
      const merged = mergeGeometries(list);
      return { material, geometry: mirrored ? mirrorX(merged) : merged };
    });
  }
}

/** Strokes on a 4 x 6 grid. Vector shapes stay sharp at any distance. */
const STROKES: Record<string, Point[][]> = {
  Z: [[[0, 6], [4, 6], [0, 0], [4, 0]]],
  P: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 3.6], [3, 2.6], [0, 2.6]]],
  K: [[[0, 0], [0, 6]], [[4, 6], [0.4, 2.7]], [[1.5, 3.6], [4, 0]]],
  V: [[[0, 6], [2, 0], [4, 6]]],
  H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
  R: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 3.8], [3, 2.8], [0, 2.8]], [[2, 2.8], [4, 0]]],
  O: [[[2, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [2, 0]]],
  "-": [[[0.6, 3], [3.4, 3]]],
  "1": [[[0.6, 4.8], [2.2, 6], [2.2, 0]]],
  "0": [[[2, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [2, 0]]],
  "3": [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3.2], [4, 2.4], [4, 1], [3, 0], [1, 0], [0, 1]], [[1.4, 3.2], [3, 3.2]]],
  "4": [[[3, 0], [3, 6], [0, 1.8], [4, 1.8]]],
  "5": [[[4, 6], [0.4, 6], [0.2, 3.4], [3, 3.6], [4, 2.7], [4, 1], [3, 0], [1, 0], [0, 0.9]]],
  "6": [[[3.6, 6], [1.4, 6], [0, 4.6], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2.5], [3, 3.5], [0, 3.3]]],
  "7": [[[0, 6], [4, 6], [1.4, 0]]],
  "8": [[[1, 3.2], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3.2], [1, 3.2], [0, 2.4], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2.4], [3, 3.2]]],
  "9": [[[0.4, 0], [2.6, 0], [4, 1.4], [4, 5], [3, 6], [1, 6], [0, 5], [0, 3.5], [1, 2.5], [4, 2.7]]],
  "2": [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 3.9], [0, 0], [4, 0]]],
};

/** Raised lettering, centred on the origin and facing +z. */
export function lettering(text: string, height: number, weight = 0.8, depth = 0.004) {
  const unit = height / 6;
  const width = text.length * 5.6 - 1.6;
  const parts = [...text].flatMap((char, i) =>
    (STROKES[char] ?? []).map((line) =>
      plate(
        flat,
        strip(line.map(([x, y]): Point => [(x + i * 5.6 - width / 2) * unit, (y - 3) * unit]), weight * unit),
        { depth, bevel: 0, round: 0, maxEdge: 1 },
      ),
    ),
  );
  return mergeGeometries(parts);
}
