/**
 * ZPK-12: one WebGL plane, ported from design/robot-hero.js. The robot picture is never redrawn.
 * It is only lit, shifted a little by its depth, and made to glow.
 */
const FRAGMENT = /* glsl */ `precision highp float;
varying vec2 v; uniform sampler2D robot, glow, bloom, depth;
uniform vec2 ptr; uniform float light, lines, core, eyes, t; uniform vec3 tint;
uniform vec2 hex[7]; uniform vec2 mid; uniform float slide, px;
float cross2(vec2 a, vec2 b){ return a.x*b.y - a.y*b.x; }
void main(){
  vec2 uv = v; float d = texture2D(depth, uv).r;
  for(int i=0;i<3;i++){ d = texture2D(depth, v - ptr*(d-.35)).r; }   // small parallax "turn"
  uv = v - ptr*(d-.35);
  uv.y += (uv.y>.02 ? 1. : 0.)*sin(t*.9)*.0012*d;                     // slow breathing
  // The chest opening. The hexagon of the picture is cut into six plates that slide away under its white frame.
  vec2 src = uv; float inside = 0., plate = 1., near = 0., lod = 0., moved = 0.;
  if (slide > 0. && distance(uv, mid) < .075) {
    inside = 1.; plate = -1.; lod = -8.;
    for (int i = 0; i < 6; i++) {
      vec2 a = hex[i], c = hex[i+1], n = normalize(vec2(c.y-a.y, a.x-c.x));
      float reach = dot(a - mid, n);
      inside = min(inside, dot(a - uv, n));
      float k = smoothstep(float(i)*.05, .75 + float(i)*.05, slide);
      vec2 q = uv - n*reach*1.06*k;
      float e = min(cross2(normalize(a-mid), q-mid), cross2(q-mid, normalize(c-mid)));
      if (e > plate) { plate = e; near = e; src = q; moved = k; }
    }
    if (inside < 0.) { src = uv; plate = 1.; moved = 0.; }
  }
  float hole = inside > -px && slide > 0. ? smoothstep(-px, px, inside)*(1. - smoothstep(-px, px, plate)) : 0.;
  vec4 r = texture2D(robot, src, lod); vec3 m = texture2D(glow, src, lod).rgb, b = texture2D(bloom, uv).rgb;
  vec3 lv = vec3(eyes, core, lines);                                  // glow R=eyes G=core B=lines
  float on = clamp(dot(m, lv),0.,1.), any = clamp(m.r+m.g+m.b,0.,1.);
  float e = 6./2048.;                                                 // rim from the silhouette
  float a1 = texture2D(robot, uv+vec2(e*2.,-e)).a, a2 = texture2D(robot, uv-vec2(e*2.,e)).a;
  float rim = r.a*clamp((1.-a1)*.9+(1.-a2)*.9,0.,1.);
  float lum = dot(r.rgb, vec3(.3,.59,.11));
  float side = smoothstep(-.1,1.1, uv.x + ptr.x*6.);                  // key light follows the pointer
  vec3 base = r.rgb*mix(.03, mix(.62,1.04,side), light);
  base = mix(base, base*vec3(1.02,1.,.97), light);
  base *= 1.-.92*any*(1.-on);                                         // lamps are dark when off
  vec3 lamp = tint*(.35+1.1*lum) + vec3(1.)*pow(lum,3.)*.35;
  vec3 col = mix(base, lamp, any*on);
  col += rim*tint*mix(.85,.22,light);
  // Plates: a dark cut side, a thin lit edge, and shade from the frame they pass under.
  float cut = smoothstep(0., .02, moved)*step(0., inside);
  col *= 1. - cut*.55*(1. - smoothstep(0., .012, inside));
  col = mix(col, vec3(.02), cut*(1. - smoothstep(.0012, .0016, plate))*.85);
  col += cut*tint*.55*smoothstep(.0002, .0005, plate)*(1. - smoothstep(.0007, .001, plate));
  float pulse = .92+.08*sin(t*2.2);
  vec3 halo = tint*dot(b, lv*vec3(2.6,.55*(1. - .8*slide),.7))*pulse*(1. - hole);
  float fade = smoothstep(0.,.16, v.y);
  vec2 box = step(vec2(0.), v)*step(v, vec2(1.)); fade *= box.x*box.y;
  float a = r.a*fade; vec3 outc = col*a + halo*fade*(.35+.65*r.a);
  gl_FragColor = vec4(outc, clamp(max(a, max(halo.r,max(halo.g,halo.b))*fade),0.,1.));
  // The opening shows the 3D core behind this canvas. Frame and plates throw a soft shadow on it.
  float shade = .82*(1. - smoothstep(0., .016, inside)) + .5*(1. - smoothstep(0., .01, -near))*(1. - slide);
  gl_FragColor = mix(gl_FragColor, vec4(vec3(0.), clamp(shade, 0., .95)), hole);
}`;
const VERTEX = /* glsl */ `attribute vec2 p; varying vec2 v; uniform vec4 view; void main(){ v=view.xy + (p*.5+.5)*view.zw; gl_Position=vec4(p,0.,1.); }`;

export type Tint = [number, number, number];
export const TINT: Record<"orange" | "blue" | "red", Tint> = {
  orange: [1, 0.46, 0.08],
  blue: [0.3, 0.72, 1],
  red: [1, 0.16, 0.14],
};

export interface RobotLight {
  /** Studio light, 0 to 1. */
  light: number;
  /** Lamp strength. Values above 1 glow more. */
  lines: number;
  core: number;
  eyes: number;
  /** Pointer position, -1 to 1. */
  x: number;
  y: number;
  tint: Tint;
  /** Seconds, for breathing. */
  t: number;
  /** How far the chest is open, 0 to 1. */
  slide: number;
  /** How much the robot turns with the pointer, 0 to 1. */
  sway: number;
  /** The part of the picture that fills the canvas: left, bottom, width and height, 0 to 1, y up. */
  view: [number, number, number, number];
}

export interface Robot {
  state: RobotLight;
  draw: () => void;
  dispose: () => void;
}

const LEVELS = ["light", "lines", "core", "eyes", "t", "slide"] as const;

/** The dark opening of the chest hexagon in robot.webp, from the top left corner, counter-clockwise. y is up. */
export const HEXAGON: [number, number][] = [
  [0.468, 0.474],
  [0.448, 0.422],
  [0.479, 0.359],
  [0.523, 0.359],
  [0.56, 0.422],
  [0.5336, 0.474],
];
export const HEX_CENTRE: [number, number] = [0.5022, 0.4165];
const CHEST_DEPTH = 0.765;

/** Where the centre of the hexagon is now, in picture units. The same movement as in the shader. */
export const hexNow = (s: RobotLight): [number, number] => [
  HEX_CENTRE[0] + s.x * s.sway * 0.035 * (CHEST_DEPTH - 0.35),
  HEX_CENTRE[1] + s.y * s.sway * 0.018 * (CHEST_DEPTH - 0.35) - Math.sin(s.t * 0.9) * 0.0012 * CHEST_DEPTH,
];

/** A timer as well, because a hidden tab has no frames. */
const nextFrame = () =>
  new Promise<void>((done) => {
    const timer = setTimeout(done, 100);
    requestAnimationFrame(() => {
      clearTimeout(timer);
      done();
    });
  });

/** Resolves to null without WebGL, so that the caller shows the still picture. */
export async function createRobot(canvas: HTMLCanvasElement, small: boolean, maxDpr = small ? 1.25 : 1.75): Promise<Robot | null> {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true });
  if (!gl) return null;
  // Text first: the robot starts after the page has been painted once.
  await nextFrame();
  await nextFrame();
  const program = gl.createProgram();
  const shaders = [[gl.VERTEX_SHADER, VERTEX] as const, [gl.FRAGMENT_SHADER, FRAGMENT] as const].map(([type, source]) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(program, s);
    return s;
  });
  gl.bindAttribLocation(program, 0, "p");
  gl.linkProgram(program);
  // The browser builds the shader beside the page. Asking for the result too early would block everything.
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  while (parallel && !gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) await nextFrame();
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(shaders.map((s) => gl.getShaderInfoLog(s)).join("\n") || "Shader error");
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const files = { robot: small ? "robot-1024.webp" : "robot.webp", glow: "glow.webp", bloom: "bloom.png", depth: "depth.png" };
  const textures = await Promise.all(
    Object.entries(files).map(async ([name, file], unit) => {
      const response = await fetch(`/robot/${file}`);
      if (!response.ok) throw new Error(`Missing picture: ${file}`);
      // Unpacks the picture beside the page. Already turned over, because WebGL counts from the bottom.
      const image = await createImageBitmap(await response.blob(), { imageOrientation: "flipY", premultiplyAlpha: "none" });
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      image.close();
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
      return [name, unit, texture] as const;
    }),
  );
  const uniform = Object.fromEntries(
    ["robot", "glow", "bloom", "depth", "ptr", "tint", "view", "hex", "mid", "px", ...LEVELS].map((n) => [n, gl.getUniformLocation(program, n)]),
  );

  const state: RobotLight = { light: 0, lines: 0, core: 0, eyes: 0, x: 0, y: 0, tint: [...TINT.orange], t: 0, slide: 0, sway: 1, view: [0, 0, 1, 1] };
  const corners = new Float32Array([...HEXAGON, HEXAGON[0]].flat());
  return {
    state,
    draw() {
      const dpr = Math.min(devicePixelRatio || 1, maxDpr);
      const [width, height] = [Math.round(canvas.clientWidth * dpr), Math.round(canvas.clientHeight * dpr)];
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.useProgram(program);
      // Bound every time. In Strict Mode a second mount shares this context, and the first one takes its own things away.
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      for (const [name, unit, texture] of textures) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(uniform[name], unit);
      }
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uniform.ptr, state.x * state.sway * 0.035, state.y * state.sway * 0.018);
      gl.uniform4fv(uniform.view, state.view);
      gl.uniform2fv(uniform.hex, corners);
      gl.uniform2fv(uniform.mid, HEX_CENTRE);
      gl.uniform1f(uniform.px, (state.view[2] / width) * 0.75);
      gl.uniform3fv(uniform.tint, state.tint);
      for (const k of LEVELS) gl.uniform1f(uniform[k], state[k]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      for (const [, , texture] of textures) gl.deleteTexture(texture);
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
      // Browsers allow only a few contexts, so a page that was left gives its own back at once.
      setTimeout(() => !canvas.isConnected && gl.getExtension("WEBGL_lose_context")?.loseContext());
    },
  };
}

const ease = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Opening, in seconds: dark silhouette, core, armour lines, eyes flicker and ignite, studio light. True when finished. */
export function opening(s: RobotLight, T: number): boolean {
  s.core = ease(0.5, 1.3, T);
  s.lines = ease(1.1, 2.3, T);
  const flicker = T < 2.4 ? 0 : T < 2.5 ? 0.8 : T < 2.6 ? 0.1 : T < 2.72 ? 0.9 : T < 2.82 ? 0.25 : 1;
  s.eyes = flicker * (1 + 1.3 * Math.exp(-Math.max(0, T - 2.82) * 1.8));
  s.light = ease(2.9, 4.5, T);
  return T >= 4.6;
}
