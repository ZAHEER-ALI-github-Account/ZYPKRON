/** ZPK-12: every part is generated here from curves. The robot faces +z and its head pivots at NECK. */
import * as THREE from "three";
import {
  Assembly,
  bandSurface,
  cable,
  curve,
  lathe,
  lettering,
  loftSurface,
  mirrorX,
  onto,
  plate,
  ring,
  skin,
  strip,
  type PlateOptions,
  type Point,
  type Surface,
} from "./geometry";

export type MaterialName = "armour" | "satin" | "dark" | "copper" | "rubber" | "glow" | "glass" | "bone";
export type PartGeometry = { material: MaterialName; geometry: THREE.BufferGeometry }[];

export const NECK: [number, number, number] = [0, -0.58, -0.06];
export const CORE_CENTRE: [number, number, number] = [0, -1.5, 0.2];

const rad = THREE.MathUtils.degToRad;
const flip = (points: readonly Point[]): Point[] => points.map(([x, y]): Point => [-x, y]).reverse();
const translate = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
const euler = (x: number, y: number, z: number) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z));

/** Small recessed screw, facing +z. */
function bolt(radius = 0.014) {
  const body = lathe(
    [
      [radius, -0.006],
      [radius, 0.005],
      [radius * 0.88, 0.01],
      [radius * 0.58, 0.01],
      [radius * 0.5, 0.004],
      [0, 0.004],
    ],
    20,
  );
  return body.rotateX(Math.PI / 2);
}

/* ------------------------------------------------------------------ head */

const headProfile = curve(
  [
    [-90, 0.4],
    [-68, 0.52],
    [-50, 0.6],
    [-32, 0.525],
    [-12, 0.475],
    [10, 0.478],
    [35, 0.505],
    [62, 0.512],
    [90, 0.518],
    [118, 0.552],
    [145, 0.58],
    [170, 0.545],
    [195, 0.49],
    [225, 0.43],
    [250, 0.39],
  ],
  360,
);

const HEAD_Y = -0.1;
const HEAD = bandSurface({
  center: [0, HEAD_Y, -0.02],
  halfWidth: 0.41,
  profile: headProfile,
  n: 2.35,
  warp: (p) => {
    // The helmet narrows towards the jaw and slightly towards the crown.
    p.x *= 1 - 0.27 * THREE.MathUtils.smoothstep(-p.y, 0.05, 0.55) - 0.07 * THREE.MathUtils.smoothstep(p.y, 0.15, 0.55);
  },
});
const HEAD_UNIT = 0.0082;
const onHead = (points: readonly Point[], o: PlateOptions = {}) => plate(HEAD, points, { unit: HEAD_UNIT, ...o });

function helmet(): PartGeometry {
  const a = new Assembly<MaterialName>();
  a.add("dark", skin(HEAD, [-88, 88], [24, 262], [48, 90], -0.022));

  // Brow: one long blade over each side of the visor, meeting in a point.
  a.both(
    "armour",
    onHead([[1.2, 17], [20, 21], [46, 23], [69, 20], [74, 27], [62, 39], [30, 43], [10, 41], [5, 36], [1.2, 33]], {
      lift: 0.004,
      depth: 0.05,
      bevel: 0.014,
      round: 0.075,
    }),
  );
  a.both(
    "copper",
    onHead(strip([[8, 24.2], [22, 26.2], [44, 27.6], [60, 26]], 0.9), { lift: 0.052, depth: 0.005, bevel: 0.0015, round: 0 }),
  );

  // Crown and rear shells, cut with one angled vent each.
  a.both(
    "armour",
    onHead([[9.5, 45], [30, 47], [60, 43], [66, 52], [62, 84], [52, 104], [30, 112], [9.5, 112]], {
      lift: 0,
      depth: 0.034,
      holes: [
        [[34, 66], [47, 63], [48.5, 66.5], [35, 69.8]],
        [[34.6, 73.4], [48, 70], [49, 73.6], [35.4, 77.2]],
        [[36, 80.8], [48.6, 77.2], [48.4, 81.2], [36.6, 84.8]],
      ],
    }),
  );
  a.both(
    "satin",
    onHead([[9.5, 116], [30, 116], [54, 107.5], [60, 116], [56, 146], [40, 164], [24, 172], [9.5, 172]], { depth: 0.03 }),
  );
  a.both(
    "armour",
    onHead([[3, 176], [24, 176], [42, 168], [56, 152], [60, 164], [52, 196], [34, 212], [3, 216]], {
      depth: 0.036,
      holes: [0, 1, 2, 3].map((i): Point[] => [
        [10, 184 + i * 6],
        [30, 184 + i * 6 - i * 0.6],
        [30, 187 + i * 6 - i * 0.6],
        [10, 187 + i * 6],
      ]),
    }),
  );

  // Crest: a raised keel that runs from the brow to the back of the head.
  a.add(
    "armour",
    onHead([[-2.6, 30], [2.6, 30], [6.4, 46], [7, 80], [6.4, 130], [4, 172], [-4, 172], [-6.4, 130], [-7, 80], [-6.4, 46]], {
      lift: 0.012,
      depth: 0.052,
      bevel: 0.016,
      holes: [
        [[-1.6, 52], [1.6, 52], [2, 76], [-2, 76]],
        [[-2, 82], [2, 82], [2, 122], [-2, 122]],
      ],
    }),
  );
  a.add("copper", onHead([[-2.6, 50], [2.6, 50], [2.6, 124], [-2.6, 124]], { lift: 0.02, depth: 0.018, bevel: 0.002 }));

  // Temple block around the ear, then the turned ear housing.
  a.both(
    "satin",
    onHead([[72, 8], [78, 2], [79, 40], [68, 41], [66, 34]], { depth: 0.03, bevel: 0.008, round: 0.01 }),
    onHead([[64, 122], [70, 112], [79, 128], [79, 170], [66, 158]], { depth: 0.026, bevel: 0.008, round: 0.01 }),
  );
  const ear = translate(0.395, HEAD_Y - 0.005, -0.025).multiply(euler(0, 0, -Math.PI / 2));
  const turned = (points: Point[], segments = 96) => lathe(points, segments).applyMatrix4(ear);
  a.both("dark", turned([[0.185, -0.07], [0.185, 0.012], [0.165, 0.03], [0.15, 0.03]]));
  a.both("armour", turned([[0.158, 0], [0.158, 0.046], [0.146, 0.058], [0.118, 0.058], [0.112, 0.05], [0.112, 0.024]]));
  a.both("copper", turned([[0.106, 0.018], [0.106, 0.044], [0.1, 0.05], [0.09, 0.05], [0.084, 0.044], [0.084, 0.02]]));
  a.both("dark", turned([[0.09, 0.018], [0.072, 0.024], [0, 0.024]]));
  a.both("satin", turned([[0.062, 0.02], [0.062, 0.052], [0.054, 0.062], [0.034, 0.062], [0.028, 0.052], [0, 0.052]], 6));
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * Math.PI * 2;
    a.both(
      "dark",
      new THREE.BoxGeometry(0.012, 0.02, 0.005)
        .toNonIndexed()
        .applyMatrix4(new THREE.Matrix4().makeRotationY(t).multiply(translate(0.133, 0.05, 0)))
        .applyMatrix4(ear),
    );
  }

  // Swept fins give the side view its line.
  const fin = plate(
    (u, v, out) => out.set(0.012 * Math.sin(u * 5), v, -u),
    [[-0.02, -0.035], [0.12, -0.05], [0.4, 0.022], [0.49, 0.062], [0.485, 0.092], [0.24, 0.075], [0, 0.06]],
    { depth: 0.028, bevel: 0.007, round: 0.02, closed: true, lift: -0.014 },
  );
  const finPlace = translate(0.448, HEAD_Y + 0.015, -0.1).multiply(euler(0.02, 0.1, -0.05));
  a.both("armour", fin.applyMatrix4(finPlace));
  a.both(
    "copper",
    plate((u, v, out) => out.set(0.012 * Math.sin(u * 5), v, -u), strip([[0.1, 0.006], [0.24, 0.022], [0.42, 0.063]], 0.009), {
      lift: 0.0135,
      depth: 0.005,
      bevel: 0.0015,
      round: 0,
    }).applyMatrix4(finPlace),
  );

  for (const [u, v, lift] of [[14, 50, 0.03], [57, 50, 0.03], [14, 106, 0.03], [50, 97, 0.03], [15, 121, 0.026], [50, 118, 0.026]] as const) {
    a.both("copper", bolt(0.0105).applyMatrix4(onto(HEAD, u, v, lift)));
  }
  return a.build();
}

/** Outer edge of the visor glass, right half, from the top centre down to the bottom centre. */
const VISOR_EDGE: Point[] = [[0, 21], [24, 24], [52, 26], [70, 19], [73, 6], [64, -6], [40, -13], [20, -20], [0, -25]];
const visorShape = [...VISOR_EDGE, ...flip(VISOR_EDGE.slice(1, -1))];
const VISOR = bandSurface({
  center: [0, HEAD_Y, -0.02],
  halfWidth: 0.415,
  profile: (v) => headProfile(v) + 0.012 + 0.03 * Math.exp(-((v / 26) ** 2)),
  n: 2.2,
  warp: (p) => {
    p.x *= 1 - 0.27 * THREE.MathUtils.smoothstep(-p.y, 0.05, 0.55);
  },
});

function visor(): PartGeometry {
  return new Assembly<MaterialName>()
    .add("glass", plate(VISOR, visorShape, { unit: HEAD_UNIT, depth: 0.012, bevel: 0.004, round: 0.02, maxEdge: 0.03 }))
    .build();
}

/** The dark face behind the glass. */
function face(): PartGeometry {
  const a = new Assembly<MaterialName>();
  a.add("dark", skin(HEAD, [-80, 80], [-34, 34], [60, 30], -0.05));
  for (const v of [15, 11.5, -7.5, -11, -14.5]) {
    const reach = v > 0 ? 50 : 46 + v * 1.6;
    a.add("satin", onHead(strip([[-reach, v], [reach, v]], 0.7), { lift: -0.05, depth: 0.008, bevel: 0, round: 0 }));
  }
  a.both("satin", onHead([[52, 14], [66, 12], [66, -2], [56, -6], [50, 0]], { lift: -0.05, depth: 0.016, bevel: 0.005 }));
  return a.build();
}

/** The eye: one bright line with a Z-shaped step in the middle. */
const EYE_LINE: Point[] = [[-47, 6.5], [5, 6.5], [-5, -2.5], [47, -2.5]];
function eye(): PartGeometry {
  return new Assembly<MaterialName>()
    .add("glow", onHead(strip(EYE_LINE, 1.9), { lift: -0.032, depth: 0.006, bevel: 0.0015, round: 0, maxEdge: 0.03 }))
    .build();
}

function jaw(): PartGeometry {
  const a = new Assembly<MaterialName>();
  a.add("dark", skin(HEAD, [-88, 88], [-106, -4], [48, 36], -0.026));
  // Cheek guards follow the lower edge of the visor.
  a.both(
    "armour",
    onHead([[23, -23], [41, -16], [66, -9], [77, 1], [79, -14], [70, -34], [50, -50], [34, -53], [26, -44]], {
      lift: 0.002,
      depth: 0.046,
      bevel: 0.014,
      holeGrow: 0.007,
      holes: [
        [[52, -20], [64, -16.5], [65, -20], [53, -23.6]],
        [[51, -27.4], [64, -24], [63, -28], [50.4, -31.4]],
        [[48.6, -35], [60, -32], [57.4, -36], [47.6, -39]],
      ],
    }),
  );
  a.both("copper", onHead(strip([[27, -26.4], [42, -20.4], [47, -19]], 1.1), { lift: 0.0465, depth: 0.005, bevel: 0.0015, round: 0 }));
  // Chin with a grille.
  const chin: Point[] = [[0, -29], [20, -24.5], [22.5, -45], [30, -56], [22, -68], [0, -71]];
  a.add(
    "satin",
    onHead([...chin, ...flip(chin.slice(1, -1))], {
      lift: 0.006,
      depth: 0.05,
      bevel: 0.014,
      holes: [0, 1, 2].map((i): Point[] => [
        [-12 + i * 1.4, -37 - i * 5.4],
        [12 - i * 1.4, -37 - i * 5.4],
        [11 - i * 1.4, -34.4 - i * 5.4],
        [-11 + i * 1.4, -34.4 - i * 5.4],
      ]),
    }),
  );
  a.add("copper", onHead([[-14, -51], [14, -51], [14, -31], [-14, -31]], { lift: 0.004, depth: 0.012, bevel: 0.002 }));
  for (const [u, v, l] of [[70, -8, 0.044], [38, -47, 0.044]] as const) {
    a.both("copper", bolt(0.0115).applyMatrix4(onto(HEAD, u, v, l)));
  }
  return a.build();
}

/* ------------------------------------------------------------------ neck */

function neck(): PartGeometry {
  const a = new Assembly<MaterialName>();
  const column: Point[] = [[0.2, -1.04]];
  for (let i = 0; i < 11; i++) {
    const y = -1 + i * 0.066;
    column.push([0.2, y], [0.218, y + 0.012], [0.218, y + 0.036], [0.2, y + 0.048]);
  }
  column.push([0.165, -0.27]);
  a.add("rubber", lathe(column, 72).applyMatrix4(translate(0, 0, -0.06)));
  a.add("satin", lathe([[0.23, -0.66], [0.245, -0.65], [0.245, -0.61], [0.23, -0.6]], 72).applyMatrix4(translate(0, 0, -0.06)));

  // Bundles of cables sweep from the jaw to the collar.
  for (let i = 0; i < 5; i++) {
    const k = i / 4;
    a.both(
      i === 2 ? "copper" : "rubber",
      cable(
        [
          [0.13 + k * 0.02, -0.36, 0.1 - k * 0.28],
          [0.215 + k * 0.045, -0.62, 0.14 - k * 0.36],
          [0.26 + k * 0.05, -0.74, 0.17 - k * 0.3],
          [0.32 + k * 0.05, -0.98, 0.2 - k * 0.34],
        ],
        i === 2 ? 0.013 : 0.021,
      ),
    );
  }
  // Front pistons.
  const piston = (r: number, from: number, to: number) =>
    new THREE.CylinderGeometry(r, r, to - from, 28)
      .translate(0, (from + to) / 2, 0)
      .applyMatrix4(translate(0.105, -0.97, 0.15).multiply(euler(-0.06, 0, 0.05)));
  a.both("copper", piston(0.017, 0.2, 0.58));
  a.both("satin", piston(0.031, 0, 0.27), piston(0.036, 0.25, 0.28));
  return a.build();
}

/* ----------------------------------------------------------------- torso */

const BODY_RADIUS = 0.66;
const BODY = loftSurface(
  [
    { v: 0, y: -0.86, w: 0.33, front: 0.26, back: 0.32, z: -0.04 },
    { v: -0.24, y: -0.95, w: 0.56, front: 0.37, back: 0.42, z: -0.04 },
    { v: -0.48, y: -1.1, w: 0.75, front: 0.5, back: 0.48, z: -0.03 },
    { v: -0.8, y: -1.4, w: 0.8, front: 0.585, back: 0.5, z: -0.02 },
    { v: -1.14, y: -1.73, w: 0.71, front: 0.545, back: 0.45, z: -0.02 },
    { v: -1.44, y: -2.02, w: 0.57, front: 0.42, back: 0.37, z: -0.02 },
    { v: -1.74, y: -2.32, w: 0.49, front: 0.345, back: 0.32, z: -0.02 },
    { v: -2.04, y: -2.62, w: 0.53, front: 0.36, back: 0.34, z: -0.02 },
  ],
  BODY_RADIUS,
  2.7,
);
/** Torso outlines are written as [degrees around, height]. */
const body = (points: readonly Point[]): Point[] => points.map(([d, v]): Point => [rad(d) * BODY_RADIUS, v]);
const onBody = (points: readonly Point[], o: PlateOptions = {}) =>
  plate(BODY, body(points), { ...o, holes: o.holes?.map(body) });

/** The Z-shaped joint between the two chest doors. */
const SEAM: Point[] = [[9, -0.4], [9, -0.7], [-9, -0.92], [-9, -1.24]];

function doorPlate(side: 1 | -1): PartGeometry {
  const a = new Assembly<MaterialName>();
  const gap = 1.15 * side;
  const inner = SEAM.map(([x, y]): Point => [x + gap, y]);
  const outer: Point[] =
    side === 1
      ? [[-9 + gap, -1.24], [30, -1.24], [46, -1.12], [53, -0.94], [53, -0.6], [42, -0.42], [24, -0.36], [9 + gap, -0.4]]
      : [[9 + gap, -0.4], [-24, -0.36], [-42, -0.42], [-53, -0.6], [-53, -0.94], [-46, -1.12], [-30, -1.24], [-9 + gap, -1.24]];
  const points: Point[] =
    side === 1
      ? [...inner, ...outer.slice(1, -1)]
      : [...inner.slice().reverse(), ...outer.slice(1, -1)];
  const vents = [0, 1, 2, 3].map((i): Point[] => {
    const y = -0.98 - i * 0.052;
    const [x0, x1] = [27 - i * 1.5, 44 - i * 3];
    const quad: Point[] = [[x0, y], [x1, y + 0.03], [x1, y + 0.054], [x0, y + 0.024]];
    return side === 1 ? quad : flip(quad);
  });
  a.add("armour", onBody(points, { depth: 0.06, bevel: 0.016, lift: 0.03, round: 0.02, holes: vents, closed: true }));
  // Second layer: a slimmer plate gives the chest a stepped edge.
  const top: Point[] = [[17, -0.45], [25, -0.42], [40, -0.475], [47, -0.62], [47, -0.86], [38, -0.89], [17, -0.72]];
  a.add("satin", onBody(side === 1 ? top : flip(top), { depth: 0.026, bevel: 0.01, lift: 0.086, round: 0.02 }));
  const line: Point[] = [[21, -0.5], [21, -0.7], [37.5, -0.848], [43.5, -0.843]];
  a.add("copper", onBody(strip(body(side === 1 ? line : flip(line)), 0.011).map(([x, y]): Point => [THREE.MathUtils.radToDeg(x / BODY_RADIUS), y]), { depth: 0.005, bevel: 0.0015, lift: 0.111, round: 0 }));
  a.add("dark", onBody(side === 1 ? [[14, -1.17], [47, -1.0], [47, -0.95], [24, -0.92]] : flip([[14, -1.17], [47, -1.0], [47, -0.95], [24, -0.92]]), { depth: 0.012, bevel: 0.002, lift: 0.022, closed: true }));
  // Copper edge along the seam, visible as a thin Z between the doors.
  a.add(
    "copper",
    onBody(
      strip(body(inner.map(([x, y]): Point => [x + 0.9 * side, y])), 0.012).map(([x, y]): Point => [THREE.MathUtils.radToDeg(x / BODY_RADIUS), y]),
      { depth: 0.05, bevel: 0.004, lift: 0.028, round: 0, closed: true },
    ),
  );
  for (const [u, v, l] of [[49.5, -0.66, 0.09], [49.5, -0.9, 0.09], [24, -1.2, 0.09], [43, -0.52, 0.112], [21, -0.7, 0.112]] as const) {
    a.add("copper", bolt(0.0125).applyMatrix4(onto(BODY, rad(u * side) * BODY_RADIUS, v, l - 0.002)));
  }
  if (side === -1) {
    a.add("bone", lettering("ZPK-12", 0.042, 0.78, 0.003).applyMatrix4(onto(BODY, rad(-35.5) * BODY_RADIUS, -0.575, 0.1125)));
  }
  return a.build();
}

function torso(): PartGeometry {
  const a = new Assembly<MaterialName>();
  // Inner shell with a round opening for the core.
  const opening = Array.from({ length: 48 }, (_, i): Point => {
    const t = (i / 48) * Math.PI * 2;
    return [Math.cos(t) * 0.405, -0.875 + Math.sin(t) * 0.415];
  });
  a.add(
    "dark",
    plate(BODY, [[-1.1, -1.36], [1.1, -1.36], [1.1, -0.3], [-1.1, -0.3]], { depth: 0.02, bevel: 0.004, lift: -0.01, round: 0.02, holes: [opening], maxEdge: 0.1 }),
    skin(BODY, [1.0, 3.15], [-1.4, -0.2], [40, 30], 0),
    skin(BODY, [-3.15, -1.0], [-1.4, -0.2], [40, 30], 0),
    skin(BODY, [-2.074, 2.074], [-0.36, 0.02], [90, 10], -0.01),
    skin(BODY, [-2.074, 2.074], [-2.04, -1.3], [90, 20], -0.02),
  );

  // Neck base, traps and the plates over the collar bones.
  a.both(
    "armour",
    onBody([[14, -0.08], [44, -0.02], [74, -0.04], [80, -0.3], [62, -0.42], [44, -0.36], [24, -0.3], [11, -0.32]], {
      depth: 0.05,
      bevel: 0.014,
      lift: 0.012,
      holeGrow: 0.008,
      holes: [[[34, -0.15], [58, -0.13], [57, -0.165], [34, -0.185]]],
    }),
  );
  a.add("satin", onBody([[-10, -0.1], [10, -0.1], [7.5, -0.33], [-7.5, -0.33]], { depth: 0.04, bevel: 0.01, lift: 0.01 }));
  a.add("copper", onBody([[-3, -0.16], [3, -0.16], [2.2, -0.27], [-2.2, -0.27]], { depth: 0.008, bevel: 0.002, lift: 0.048, round: 0.01 }));

  // Flank: four slanted ribs on each side.
  for (let i = 0; i < 4; i++) {
    const y = -0.6 - i * 0.185;
    a.both(
      i % 2 ? "satin" : "armour",
      onBody([[58, y - 0.07], [66, y - 0.02], [108, y + 0.05], [108, y - 0.1], [70, y - 0.17], [58, y - 0.2]], {
        depth: 0.05 - i * 0.004,
        bevel: 0.014,
        lift: 0.012,
      }),
    );
    a.both("copper", bolt(0.011).applyMatrix4(onto(BODY, rad(102) * BODY_RADIUS, y - 0.03, 0.06 - i * 0.004)));
  }

  // Waist: overlapping bands that get narrower.
  for (let i = 0; i < 4; i++) {
    const y = -1.36 - i * 0.145;
    const reach = 40 - i * 3;
    a.add(
      i % 2 ? "armour" : "satin",
      onBody([[-reach, y], [-8, y - 0.02], [0, y - 0.05], [8, y - 0.02], [reach, y], [reach - 4, y - 0.12], [8, y - 0.145], [0, y - 0.175], [-8, y - 0.145], [-reach + 4, y - 0.12]], {
        depth: 0.042,
        bevel: 0.012,
        lift: 0.004,
      }),
    );
    a.both("rubber", onBody([[reach + 5, y + 0.01], [88, y + 0.03], [88, y - 0.09], [reach + 2, y - 0.11]], { depth: 0.03, bevel: 0.012 }));
  }
  a.add("satin", lathe([[0.5, -2.66], [0.56, -2.64], [0.56, -2.56], [0.53, -2.53], [0.48, -2.53]], 128).scale(1, 1, 0.72).translate(0, 0, -0.02));
  a.add("copper", lathe([[0.545, -2.53], [0.545, -2.515], [0.5, -2.51]], 128).scale(1, 1, 0.72).translate(0, 0, -0.02));
  a.add("dark", lathe([[0.62, -2.86], [0.62, -2.72], [0.6, -2.69], [0.52, -2.66], [0, -2.66]], 128).translate(0, 0, -0.02));
  return a.build();
}

function back(): PartGeometry {
  const a = new Assembly<MaterialName>();
  a.both(
    "armour",
    onBody([[114, -0.36], [150, -0.24], [173, -0.24], [173, -0.94], [150, -1.12], [116, -0.92]], {
      depth: 0.07,
      bevel: 0.018,
      holeGrow: 0.01,
      lift: 0.01,
      holes: [0, 1, 2, 3, 4].map((i): Point[] => [
        [130, -0.5 - i * 0.075],
        [160, -0.45 - i * 0.075],
        [160, -0.485 - i * 0.075],
        [130, -0.535 - i * 0.075],
      ]),
    }),
    onBody([[118, -0.98], [150, -1.18], [172, -1.02], [172, -1.34], [122, -1.3]], { depth: 0.05, bevel: 0.014, lift: 0.008 }),
  );
  a.both("copper", onBody([[128, -0.92], [162, -0.92], [162, -0.42], [128, -0.42]], { depth: 0.006, bevel: 0.001, lift: 0.004 }));
  for (let i = 0; i < 9; i++) {
    const y = -0.2 - i * 0.165;
    a.add(
      i % 3 === 1 ? "satin" : "dark",
      onBody([[176, y], [184, y], [185.5, y - 0.11], [180, y - 0.145], [174.5, y - 0.11]], { depth: 0.085, bevel: 0.016, lift: 0 }),
    );
  }
  for (const [u, v] of [[120, -0.5], [120, -0.86], [168, -0.32], [168, -0.98]] as const) {
    a.both("copper", bolt(0.0135).applyMatrix4(onto(BODY, rad(u) * BODY_RADIUS, v, 0.078)));
  }
  return a.build();
}

const COLLAR_RADIUS = 0.36;
const COLLAR = loftSurface(
  [
    { v: 0, y: -0.92, w: 0.42, front: 0.34, back: 0.37, z: -0.05 },
    { v: 0.14, y: -0.79, w: 0.385, front: 0.31, back: 0.36, z: -0.05 },
    { v: 0.3, y: -0.63, w: 0.4, front: 0.33, back: 0.42, z: -0.06 },
    { v: 0.42, y: -0.49, w: 0.43, front: 0.36, back: 0.47, z: -0.07 },
  ],
  COLLAR_RADIUS,
  2.2,
);
function collar(): PartGeometry {
  const a = new Assembly<MaterialName>();
  const around = (d: number) => rad(d) * COLLAR_RADIUS;
  // Tall behind the head, low and open at the throat.
  a.both(
    "armour",
    plate(COLLAR, [[around(28), 0.02], [around(120), 0.02], [around(120), 0.33], [around(96), 0.33], [around(66), 0.2], [around(40), 0.13], [around(28), 0.09]], {
      depth: 0.045,
      bevel: 0.013,
      closed: true,
      holeGrow: 0.006,
      holes: [[[around(76), 0.08], [around(104), 0.1], [around(104), 0.14], [around(76), 0.12]]],
    }),
    plate(COLLAR, [[around(124), 0.02], [around(176.5), 0.02], [around(176.5), 0.4], [around(150), 0.41], [around(124), 0.34]], {
      depth: 0.045,
      bevel: 0.013,
      closed: true,
    }),
  );
  a.both(
    "copper",
    plate(COLLAR, strip([[around(34), 0.075], [around(60), 0.13], [around(94), 0.275], [around(116), 0.285]], 0.011), {
      lift: 0.044,
      depth: 0.005,
      bevel: 0.0015,
      round: 0,
    }),
  );
  a.add("satin", lathe([[0.44, -0.955], [0.47, -0.94], [0.47, -0.905], [0.44, -0.89]], 128).scale(1, 1, 0.86).translate(0, 0, -0.05));
  return a.build();
}

/* ------------------------------------------------------------- shoulders */

const SHOULDER: [number, number, number] = [0.94, -1.21, -0.03];
/** Around the front-to-back axis: u goes front to back and v from the outside (0) over the top (90) to the neck. */
function shoulderSurface(scale: number): Surface {
  const profile = curve([[-60, 0.3], [-30, 0.33], [0, 0.345], [35, 0.37], [70, 0.36], [110, 0.36], [150, 0.42]]);
  const band = bandSurface({ center: [0, 0, 0], halfWidth: 0.4 * scale, profile: (v) => profile(v) * scale, n: 2.5 });
  return (u, v, out) => {
    band(u, v, out);
    return out.set(out.z + SHOULDER[0], out.y + SHOULDER[1], -out.x + SHOULDER[2]);
  };
}
/** Built for the left side of the robot (+x). The other side is a mirror image. */
function shoulder(mirrored: boolean): PartGeometry {
  const a = new Assembly<MaterialName>();
  const unit = 0.0066;
  const layer = (scale: number, points: readonly Point[], o: PlateOptions = {}) =>
    plate(shoulderSurface(scale), points, { unit, depth: 0.05, bevel: 0.015, closed: true, ...o });
  a.add("dark", skin(shoulderSurface(0.86), [-86, 86], [-50, 170], [32, 40]));
  a.add(
    "armour",
    layer(1.06, [[-44, 60], [0, 53], [44, 60], [58, 84], [50, 118], [22, 130], [-22, 130], [-50, 118], [-58, 84]], {
      holeGrow: 0.008,
      holes: [[[-20, 98], [20, 98], [18, 103], [-18, 103]], [[-18, 108], [18, 108], [16, 113], [-16, 113]]],
    }),
    layer(0.94, [[-50, -22], [0, -34], [50, -22], [58, 2], [50, 14], [0, 6], [-50, 14], [-58, 2]]),
  );
  a.add("satin", layer(1, [[-50, 20], [0, 11], [50, 20], [62, 44], [50, 62], [-50, 62], [-62, 44]]));
  a.add(
    "copper",
    layer(1.06, strip([[-46, 66], [0, 59.4], [46, 66]], 1.7), { lift: 0.049, depth: 0.005, bevel: 0.0015, round: 0 }),
    layer(1, strip([[-44, 25], [0, 17.4], [44, 25]], 1.2), { lift: 0.049, depth: 0.005, bevel: 0.0015, round: 0 }),
  );
  for (const [s, u, v] of [[1.06, 50, 86], [1.06, -50, 86], [1, 53, 44], [1, -53, 44], [0.94, 48, -4], [0.94, -48, -4]] as const) {
    a.add("copper", bolt(0.0135).applyMatrix4(onto(shoulderSurface(s), u, v, 0.048)));
  }
  return a.build(mirrored);
}

const ARM_RADIUS = 0.2;
const ARM = loftSurface(
  [
    { v: 0, y: -1.3, w: 0.2, front: 0.22, back: 0.22 },
    { v: -0.25, y: -1.55, w: 0.215, front: 0.235, back: 0.225 },
    { v: -0.5, y: -1.8, w: 0.195, front: 0.215, back: 0.2 },
    { v: -0.75, y: -2.05, w: 0.165, front: 0.18, back: 0.17 },
  ],
  ARM_RADIUS,
  2.4,
);
function arm(mirrored: boolean): PartGeometry {
  const a = new Assembly<MaterialName>();
  const around = (points: readonly Point[]) => points.map(([d, v]): Point => [rad(d) * ARM_RADIUS, v]);
  const onArm = (points: readonly Point[], o: PlateOptions = {}) => plate(ARM, around(points), { depth: 0.036, bevel: 0.012, ...o });
  a.add("rubber", skin(ARM, [-0.63, 0.63], [-0.76, 0.05], [72, 16]));
  a.add("armour", onArm([[20, -0.2], [90, -0.26], [160, -0.2], [160, -0.58], [90, -0.66], [20, -0.58]], { holeGrow: 0.01, holes: [around([[70, -0.36], [110, -0.36], [110, -0.385], [70, -0.385]]), around([[70, -0.42], [110, -0.42], [110, -0.445], [70, -0.445]])] }));
  a.add("satin", onArm([[-100, -0.22], [8, -0.22], [8, -0.54], [-30, -0.6], [-100, -0.52]]));
  a.add("copper", onArm([[60, -0.34], [120, -0.34], [120, -0.47], [60, -0.47]], { depth: 0.005, bevel: 0.001, lift: 0.004 }));
  // Ends in a machined coupling.
  a.add("satin", lathe([[0.15, -2.1], [0.19, -2.09], [0.19, -2.02], [0.175, -2.0]], 80));
  a.add("copper", lathe([[0.15, -2.13], [0.165, -2.125], [0.165, -2.1]], 80));
  a.add("dark", lathe([[0, -2.17], [0.14, -2.17], [0.15, -2.16], [0.15, -2.1]], 80));
  return a.build().map(({ material, geometry }) => {
    geometry.translate(0, 1.3, 0).rotateZ(0.075).translate(SHOULDER[0] + 0.045, -1.3, SHOULDER[2]);
    return { material, geometry: mirrored ? mirrorX(geometry) : geometry };
  });
}

/* ------------------------------------------------------------------ core */

/** The bowl that holds the core. */
function socket(): PartGeometry {
  const a = new Assembly<MaterialName>();
  const place = translate(...CORE_CENTRE);
  const facing = euler(Math.PI / 2, 0, 0);
  a.add(
    "dark",
    lathe([[0, -0.2], [0.2, -0.2], [0.3, -0.17], [0.41, -0.08], [0.45, 0.06], [0.45, 0.3]], 128).applyMatrix4(facing).applyMatrix4(place),
  );
  a.add("satin", ring(0.425, 0.03, 0.04).translate(0, 0, 0.05).applyMatrix4(place));
  for (let i = 0; i < 36; i++) {
    const t = (i / 36) * Math.PI * 2;
    a.add(
      i % 6 ? "satin" : "copper",
      new THREE.BoxGeometry(0.075, 0.008, 0.012)
        .rotateY(-0.75)
        .translate(0.33, 0, -0.12)
        .rotateZ(t)
        .applyMatrix4(place),
    );
  }
  return a.build();
}

export const RING_RADII = [0.375, 0.32, 0.265, 0.21] as const;

/** One of the four round rings: a machined band with teeth, notches and a light line. */
function coreRing(index: number): PartGeometry {
  const a = new Assembly<MaterialName>();
  const r = RING_RADII[index];
  a.add(index % 2 ? "copper" : "satin", ring(r, 0.03, 0.05));
  a.add(index % 2 ? "satin" : "copper", ring(r, 0.012, 0.058, 0.002));
  const teeth = 48 - index * 6;
  for (let i = 0; i < teeth; i++) {
    if (i % 8 === 0) continue;
    a.add(
      "dark",
      new THREE.BoxGeometry(0.009, 0.007, 0.032).translate(r + 0.0165, 0, 0).rotateZ((i / teeth) * Math.PI * 2),
    );
  }
  for (let i = 0; i < 4; i++) {
    a.add("glow", new THREE.TorusGeometry(r, 0.0032, 8, 40, 0.5).rotateZ((i / 4) * Math.PI * 2).translate(0, 0, 0.0295));
  }
  return a.build();
}

/** A node: a bevelled hexagonal cell with its letter on the front. */
function coreNode(letter: string): { body: PartGeometry; mark: THREE.BufferGeometry } {
  const a = new Assembly<MaterialName>();
  const facing = euler(Math.PI / 2, 0, 0);
  const hex = (points: Point[]) => lathe(points, 6, 0.3).applyMatrix4(facing);
  a.add("satin", hex([[0, -0.03], [0.036, -0.03], [0.044, -0.022], [0.044, 0.016], [0.037, 0.026], [0.033, 0.026], [0.031, 0.02], [0, 0.02]]));
  a.add("copper", hex([[0.0445, -0.006], [0.048, -0.004], [0.048, 0.004], [0.0445, 0.006]]));
  return { body: a.build(), mark: lettering(letter, 0.032, 0.9, 0.004).translate(0, 0, 0.0205) };
}

/* ------------------------------------------------------------------------ */

/** One of six petals that close over the core as the AES shell. The other five are turned copies. */
function shellPetal(): PartGeometry {
  const R = 0.4;
  const dome = (u: number, v: number, out: THREE.Vector3) => out.set(u, v, 0.13 + 0.19 * (1 - (u * u + v * v) / (R * R)));
  const at = (r: number, d: number): Point => [r * Math.cos(rad(d)), r * Math.sin(rad(d))];
  const arc = (r: number, from: number, to: number, n: number) =>
    Array.from({ length: n + 1 }, (_, i) => at(r, from + ((to - from) * i) / n));
  return new Assembly<MaterialName>()
    .add("armour", plate(dome, [...arc(0.395, -28.5, 28.5, 10), at(0.085, 24), at(0.085, -24)], { depth: 0.024, bevel: 0.007, round: 0.012, closed: true }))
    .add("satin", plate(dome, [...arc(0.33, -19, 19, 6), at(0.17, 14), at(0.17, -14)], { depth: 0.012, bevel: 0.004, lift: 0.022, round: 0.012 }))
    .add("copper", plate(dome, strip(arc(0.363, -23, 23, 8), 0.008), { depth: 0.004, bevel: 0.001, lift: 0.023, round: 0 }))
    .build();
}

export type RobotGeometry = ReturnType<typeof buildRobot>;

export function buildRobot() {
  return {
    helmet: helmet(),
    visor: visor(),
    face: face(),
    eye: eye(),
    jaw: jaw(),
    neck: neck(),
    collar: collar(),
    torso: torso(),
    back: back(),
    doorLeft: doorPlate(1),
    doorRight: doorPlate(-1),
    shoulderLeft: shoulder(false),
    shoulderRight: shoulder(true),
    armLeft: arm(false),
    armRight: arm(true),
    socket: socket(),
    shell: shellPetal(),
    rings: RING_RADII.map((_, i) => coreRing(i)),
    /** Points along the eye line, for the scanning light. */
    eyePath: EYE_LINE.map(([u, v]) => HEAD(u, v, new THREE.Vector3()).multiplyScalar(0.975).add(new THREE.Vector3(0, HEAD_Y * 0.025, 0)).toArray()),
    nodes: ["V", "K", "P", "H", "R", "O"].map(coreNode),
  };
}
