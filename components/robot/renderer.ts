/**
 * ZPK-12: one WebGL plane, ported from design/robot-hero.js. The robot picture is never redrawn.
 * It is only lit, shifted a little by its depth, and made to glow.
 */
const FRAGMENT = /* glsl */ `precision highp float;
varying vec2 v; uniform sampler2D robot, glow, bloom, depth;
uniform vec2 ptr; uniform float light, lines, core, eyes, t; uniform vec3 tint;
void main(){
  vec2 uv = v; float d = texture2D(depth, uv).r;
  for(int i=0;i<3;i++){ d = texture2D(depth, v - ptr*(d-.35)).r; }   // small parallax "turn"
  uv = v - ptr*(d-.35);
  uv.y += (uv.y>.02 ? 1. : 0.)*sin(t*.9)*.0012*d;                     // slow breathing
  vec4 r = texture2D(robot, uv); vec3 m = texture2D(glow, uv).rgb, b = texture2D(bloom, uv).rgb;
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
  float pulse = .92+.08*sin(t*2.2);
  vec3 halo = tint*dot(b, lv*vec3(2.6,.55,.7))*pulse;
  float fade = smoothstep(0.,.16, v.y);
  float a = r.a*fade; vec3 outc = col*a + halo*fade*(.35+.65*r.a);
  gl_FragColor = vec4(outc, clamp(max(a, max(halo.r,max(halo.g,halo.b))*fade),0.,1.));
}`;
const VERTEX = /* glsl */ `attribute vec2 p; varying vec2 v; void main(){ v=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;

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
}

export interface Robot {
  state: RobotLight;
  draw: () => void;
  dispose: () => void;
}

const LEVELS = ["light", "lines", "core", "eyes", "t"] as const;

/** Resolves to null without WebGL, so that the caller shows the still picture. */
export async function createRobot(canvas: HTMLCanvasElement, small: boolean): Promise<Robot | null> {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true });
  if (!gl) return null;
  const shader = (type: number, source: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "Shader error");
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.bindAttribLocation(program, 0, "p");
  gl.linkProgram(program);
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const files = { robot: small ? "robot-1024.webp" : "robot.webp", glow: "glow.webp", bloom: "bloom.png", depth: "depth.png" };
  const textures = await Promise.all(
    Object.entries(files).map(async ([name, file], unit) => {
      const image = new Image();
      image.src = `/robot/${file}`;
      await image.decode();
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
      return [name, unit, texture] as const;
    }),
  );
  const uniform = Object.fromEntries(
    ["robot", "glow", "bloom", "depth", "ptr", "tint", ...LEVELS].map((n) => [n, gl.getUniformLocation(program, n)]),
  );

  const state: RobotLight = { light: 0, lines: 0, core: 0, eyes: 0, x: 0, y: 0, tint: [...TINT.orange], t: 0 };
  return {
    state,
    draw() {
      const size = Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, small ? 1.25 : 1.75));
      if (canvas.width !== size) canvas.width = canvas.height = size;
      gl.viewport(0, 0, size, size);
      gl.useProgram(program);
      // Bound every time, because a second mount of the page shares the same context.
      for (const [name, unit, texture] of textures) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(uniform[name], unit);
      }
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uniform.ptr, state.x * 0.035, state.y * 0.018);
      gl.uniform3fv(uniform.tint, state.tint);
      for (const k of LEVELS) gl.uniform1f(uniform[k], state[k]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      for (const [, , texture] of textures) gl.deleteTexture(texture);
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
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
