// The cut that has left the blade: a crescent of dark with a burning edge, as wide as he gathered it, flying until it is spent.
import * as THREE from 'three';
import { V, ss, damp } from './core.js';
import { over } from './fx.js';
import { SOFT } from './pipeline.js';

const N = 6, VERT = /* glsl */`uniform vec4 uO,uD,uX,uS; out vec3 vP; out vec4 vQ; // O, front; D, half width; X, thickness; S: strength, kind, age, seed
void main(){ float s=position.x,y=position.y; int k=int(position.z+.5); float w=uD.w,e=max(0.,1.-s*s),sw=.62*s*s+.10*s*s*s*s; vec3 Nn=normalize(cross(uD.xyz,uX.xyz)),F=uO.xyz+uD.xyz*(uO.w-sw*w)+uX.xyz*(w*s)+Nn*(w*.34*s*s*(uS.w>4.5?1.:-1.)); vQ=vec4(s,y,e,position.z);
  if(k==0){ // the sheet itself, lying in the plane of the cut
    vP=F-uD.xyz*(1.-y)*w*(.10+.62*sqrt(e))*(1.+.18*sin(s*17.+uS.z*21.)*(1.-y)); }
  else{ // and its body, turned to the eye: from behind, the sheet alone would be a line
    float d=.012; float s1=min(1.,s+d),s0=max(-1.,s-d); vec3 T=uD.xyz*(-(.62*(s1*s1-s0*s0)+.10*(s1*s1*s1*s1-s0*s0*s0*s0)))+uX.xyz*(s1-s0)+Nn*(.34*(s1*s1-s0*s0)*(uS.w>4.5?1.:-1.)); vec3 v=normalize(F-uCam),q=normalize(cross(T,v)); float th=uX.w*pow(e,.62)*(k==1?1.:2.4)*(1.+.12*sin(uS.z*31.+s*9.)); vP=F-uD.xyz*w*(k==1?.02:.10)*e+q*(y*2.-1.)*th; }
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  FRAG = SOFT + /* glsl */`uniform vec4 uS,uD; in vec3 vP; in vec4 vQ; void main(){ float s=vQ.x,y=vQ.y,e=vQ.z,t=uS.z,K=uS.x; int k=int(vQ.w+.5); float A=0.; vec3 C=vec3(0.); vec3 rim=uS.y>1.5?vec3(3.6,.34,.10):uS.y>.5?vec3(1.05,.42,3.4):vec3(3.0,.55,1.0),deep=uS.y>1.5?vec3(.10,.004,.006):vec3(.030,.010,.085);
    vec4 n=texture(uNoise,vec2(s*1.7+uS.w,y*.55-t*1.9)),m=texture(uNoise,vec2(s*5.3-uS.w,y*1.4-t*3.7)); float st=n.r*.6+m.b*.4;
    if(k==0){ float body=smoothstep(.05,.75,y+(st-.5)*.9),ed=smoothstep(.90,.985,y); A=body*smoothstep(0.,.10,e)*.94; C=mix(deep,rim*.42,smoothstep(.55,.95,y+(st-.5)*.7)); C=mix(C,rim*1.5,smoothstep(.80,.93,y)); C=mix(C,vec3(4.6,4.4,5.2),ed); }
    else{ float v=abs(y*2.-1.); if(k==1){ float w=v+(st-.5)*.55; A=smoothstep(1.,.72,w)*smoothstep(0.,.06,e); C=mix(vec3(4.8,4.6,5.4),rim*1.6,smoothstep(.10,.30,w)); C=mix(C,deep,smoothstep(.32,.58,w)); C=mix(C,rim*.9,smoothstep(.74,.90,w)); }
      else{ float w=v+(st-.5)*1.0; float g=smoothstep(1.,.1,w); A=g*g*.30*smoothstep(0.,.10,e); C=rim*.8; A*=.55; o=vec4(C*A,A*.25)*K*softD(vP,.3); return; } }
    A*=K*mix(.35,1.,softD(vP,.05+uD.w*.01)); if(A<.004)discard; o=vec4(C*A,A); }`;

export class Wave {
  constructor(sc, ou) { const g = new THREE.BufferGeometry(), p = [], ix = [], A = 64; for (const [k, B] of [[2, 4], [0, 7], [1, 6]]) { const o = p.length / 3; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) p.push(i / A * 2 - 1, j / B, k); for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const e = o + j * (A + 1) + i; ix.push(e, e + 1, e + A + 1, e + 1, e + A + 2, e + A + 1); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    this.w = Array.from({ length: N }, () => { const u = { uO: { value: new THREE.Vector4() }, uD: { value: new THREE.Vector4() }, uX: { value: new THREE.Vector4() }, uS: { value: new THREE.Vector4() } }, m = new THREE.Mesh(g, over({ vert: VERT, frag: FRAG, uniforms: { ...ou, ...u }, side: THREE.DoubleSide })); m.frustumCulled = false; m.visible = false; m.renderOrder = 12; sc.add(m); return { m, u, on: 0 }; }); this.i = 0; }
  add(c) { const q = this.w[this.i++ % N]; q.on = 1; q.c = c; q.t = 0; q.e = Math.random() * 9; q.m.visible = true; }
  update(dt, cam) { for (const q of this.w) { if (!q.on) continue; q.t += dt; const c = q.c, f = q.t * c.sp, r = f / c.L; if (r > 1.25) { q.on = 0; q.m.visible = false; continue; } const s = Math.min(f, c.L * 1.2), w = (c.w0 + (c.w1 - c.w0) * Math.min(1, r)) * (.35 + .65 * ss(0, .10, q.t)), d = Math.hypot(c.O.x + c.D.x * s - cam.position.x, c.O.y + c.D.y * s - cam.position.y, c.O.z + c.D.z * s - cam.position.z); q.u.uO.value.set(c.O.x, c.O.y, c.O.z, s); q.u.uD.value.set(c.D.x, c.D.y, c.D.z, w); q.u.uX.value.set(c.X.x, c.X.y, c.X.z, Math.max(w * .115, d * .0035)); q.u.uS.value.set((1 - ss(.72, 1.22, r)) * ss(0, .03, q.t), c.kind, q.t, q.e); } } }
