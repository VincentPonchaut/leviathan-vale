// The mountains of fire. A column of ash that leans with the wind, sparks out of the cup, and now and then the mountain clears its throat.
import * as THREE from 'three';
import { V, G, rng } from './core.js';
import { SOFT } from './pipeline.js';
import { over, PUFF } from './fx.js';
import { KILNS, near, TW } from './outer.js';

const NA = 46, NE = 70, NK = 3;
export class Kiln {
  constructor(S, sc, ou) { this.S = S; this.t = 25; const g = new THREE.InstancedBufferGeometry(), n = (NA + NE) * NK, A = new Float32Array(n * 4), B = new Float32Array(n * 2), r = rng(515); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    // the oldest smoke first, so that the young stands in front of it
    let o = 0; for (let j = NA - 1; j >= 0; j--) for (let k = 0; k < NK; k++) { A.set([(j + r() * .7) / NA, r() * 40, r() * 6.283, r()], o * 4); B.set([k, 0], o++ * 2); } for (let j = 0; j < NE; j++) for (let k = 0; k < NK; k++) { A.set([r(), r() * 40, r() * 6.283, r()], o * 4); B.set([k, 1], o++ * 2); }
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 2)); g.instanceCount = n; this.g = g; this.n = n;
    this.m = new THREE.Mesh(g, over({ uniforms: ou, vert: /* glsl */`in vec4 iA; in vec2 iB; out vec2 vQ; out vec3 vP; flat out vec4 vF; void main(){ vec4 K=uKiln[int(iB.x+.5)]; vec2 q=K.xy-uCam.xz; q-=${TW.toFixed(1)}*round(q/${TW.toFixed(1)}); vec3 c=vec3(uCam.x+q.x,K.z,uCam.z+q.y); float r=K.w; vQ=position.xy; if(length(q)>12500.){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec3 R1=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U1=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); float s;
        if(iB.y<.5){ float a=fract(iA.x+uTime*.0052); vec2 e=vec2(cos(iA.z),sin(iA.z)); float h=19.*pow(a,.80); c.y+=r*(.10+h); c.xz+=r*(e*(.25+1.9*a)*sqrt(iA.w)+vec2(8.6,3.4)*pow(a,1.7)+vec2(sin(h*.7+uTime*.02),cos(h*.6))*.5*a); s=r*(.60+3.3*pow(a,.85))*(.75+.5*iA.w); vF=vec4(a,iA.y,0.,s); }
        else { float T=5.+5.*iA.w,a=fract(iA.x+uTime/T),t=a*T; vec2 e=vec2(cos(iA.z),sin(iA.z)); c+=vec3(e.x,0.,e.y)*r*(.35+.30*t*iA.w); c.y+=r*((.55+.5*iA.w)*t-.085*t*t)+sin(t*3.+iA.y)*r*.04; s=max(r*.010*(1.2-a),distance(c,uCam)*.0011); vF=vec4(a,iA.y,1.,s); }
        vP=c+(R1*vQ.x+U1*vQ.y)*s; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      frag: SOFT + PUFF + /* glsl */`in vec2 vQ; in vec3 vP; flat in vec4 vF; void main(){ float a=vF.x,d=length(vP-uCam); if(vF.z>.5){ float k=smoothstep(1.,.2,length(vQ))*smoothstep(1.,.6,a)*smoothstep(0.,.05,a)*softD(vP,vF.w); if(k<.01)discard; o=vec4(vec3(6.,1.7,.30)*k*exp(-d/9000.),k*.3); return; }
        vec3 n; float q=puff(vQ,vF.y,uTime*.5,n); mat3 V3=transpose(mat3(viewMatrix)); n=V3*n; q*=smoothstep(0.,.03,a)*smoothstep(1.,.50,a)*.94*smoothstep(vF.w*.55,vF.w*1.5,d)*softD(vP,vF.w*.35)*(1.-smoothstep(uFar0.x*.86,mix(uFar0.x,uFar0.y,.6),d)); if(q<.006)discard; float w=dot(n,uSun)*.5+.5,lt=smoothstep(.40,.72,w); vec3 sh=mix(vec3(.030,.026,.036),vec3(.21,.21,.27),smoothstep(0.,.45,a)),li=mix(vec3(.17,.145,.14),vec3(.86,.80,.76),smoothstep(.02,.55,a)); vec3 c=mix(sh,li,lt)*mix(1.,.30,uNight); c+=vec3(2.6,.50,.10)*exp(-a*15.)*sat(.75-n.y*.8)*(.6+.4*sin(uTime*.9+vF.y)); o=airOver(c,vP,q); }` })); this.m.frustumCulled = false; this.m.renderOrder = 2; sc.add(this.m); }
  update(dt) { const { S } = this, c = S.cam.position; let b = null, bd = 1e9; for (const k of KILNS) { const d = Math.hypot(near(k.x - c.x), near(k.z - c.z)); if (d < bd) { bd = d; b = k; } } this.m.visible = bd < 12500 && c.y < 5400; this.g.instanceCount = (S.ld || 0) >= 2 ? NA * NK : this.n; if (bd > 6500 || !S.wrath) return;
    this.t -= dt; if (this.t > 0) return; this.t = 35 + 55 * Math.random(); const p = V(c.x + near(b.x - c.x), b.y + b.r * .3, c.z + near(b.z - c.z)), W = S.wrath, r = b.r; for (let i = 0; i < 3; i++) W.plume(V(p.x + (Math.random() - .5) * r * .8, p.y, p.z + (Math.random() - .5) * r * .8), r * (3.2 + 2.6 * Math.random()), i * .28, 4.6 + i * .5, i === 1 ? 2.25 : .25); W.rocks(p, 26, r * .11, r * 6.5, r * 6); const d = c.distanceTo(p); setTimeout(() => S.snd?.burstFar?.(1, d * .5), Math.min(1800, d / 3)); if (d < 1500) S.camera.shake = Math.max(S.camera.shake, .25 * (1 - d / 1500)); }
}
