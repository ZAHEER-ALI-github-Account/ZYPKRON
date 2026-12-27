// ZPK-12 hero: one WebGL plane. The robot picture is never redrawn, only lit, shifted by depth and made to glow.
const FRAG = `precision highp float;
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
const VERT = `attribute vec2 p; varying vec2 v; void main(){ v=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
export const TINT = { orange:[1,.46,.08], blue:[.3,.72,1], red:[1,.16,.14] };

export async function createRobot(canvas, base='../public/robot/', small=false){
  const gl = canvas.getContext('webgl',{premultipliedAlpha:true,alpha:true,antialias:true});
  if(!gl) return null;                                                // caller keeps the plain <img>
  const sh=(ty,s)=>{const o=gl.createShader(ty);gl.shaderSource(o,s);gl.compileShader(o);
    if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o};
  const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VERT));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(pr);gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.bindAttribLocation(pr,0,'p');gl.vertexAttribPointer(gl.getAttribLocation(pr,'p'),2,gl.FLOAT,false,0,0);
  const files={robot:small?'robot-1024.webp':'robot.webp',glow:'glow.webp',bloom:'bloom.png',depth:'depth.png'};
  await Promise.all(Object.entries(files).map(async([k,f],i)=>{
    const im=new Image();im.src=base+f;await im.decode();
    gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    for(const w of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(pr,k),i);}));
  const U=n=>gl.getUniformLocation(pr,n);
  const state={light:0,lines:0,core:0,eyes:0,x:0,y:0,tint:[...TINT.orange],t:0};
  function draw(){
    const s=Math.round(canvas.clientWidth*Math.min(devicePixelRatio||1,small?1.25:1.75));
    if(canvas.width!==s){canvas.width=canvas.height=s;gl.viewport(0,0,s,s)}
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U('ptr'),state.x*.035,state.y*.018);gl.uniform3fv(U('tint'),state.tint);
    for(const k of ['light','lines','core','eyes','t'])gl.uniform1f(U(k),state[k]);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  return {state,draw};
}
const ease=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
// Opening, seconds: dark silhouette -> core -> armour lines -> eyes flicker and ignite -> studio light.
export function opening(s,T){
  s.core=ease(.5,1.3,T); s.lines=ease(1.1,2.3,T);
  const f=T<2.4?0:T<2.5?.8:T<2.6?.1:T<2.72?.9:T<2.82?.25:1;
  s.eyes=f*(1+1.3*Math.exp(-Math.max(0,T-2.82)*1.8)); s.light=ease(2.9,4.5,T);
  return T>=4.6;
}
