// Slow time, a shot of light, and the leap to wherever it lands.
import * as THREE from 'three';
import { R, SEA, LAKE, HS, HU, G, V, clamp, damp, ss, mpu } from './core.js';
import { H, HN, solids } from './world.js';
import { over } from './fx.js';
import { SOFT } from './pipeline.js';

const SLOW = .1, REACH = 7000, EDGE = 1e9, UP = V(0, 1, 0), a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), n = V(0, 0, 0);
const EMBER = [1.9, .62, .16];

// First thing met along a ray: ground, rock, a creature, or the top of the water.
export function trace(o, d, max, skip = 0, water = true) {
  const list = []; for (const s of solids) { a.subVectors(s.c, o); const t = clamp(a.dot(d), 0, max), q = a.addScaledVector(d, -t).length(); if (q < s.rad) list.push(s); }
  let t = skip, last = skip; const p = V(0, 0, 0); let top = 1e9;
  if (water && d.y < 0) { const wet = Math.hypot(o.x, o.z) > R && o.y < SEA || Math.hypot(o.x, o.z) < R && o.y < LAKE; if (!wet) { const t1 = (SEA - o.y) / d.y; if (t1 > 0 && Math.hypot(o.x + d.x * t1, o.z + d.z * t1) > R) top = t1; else { const t2 = (LAKE - o.y) / d.y; if (t2 > 0 && Math.hypot(o.x + d.x * t2, o.z + d.z * t2) < R) top = t2; } } }
  for (let i = 0; i < 1400 && t < max; i++) {
    p.copy(o).addScaledVector(d, t); if (Math.hypot(p.x, p.z) > EDGE + 60 || p.y > (d.y > 0 ? 20000 : 1e9)) return null;
    if (t >= top) { p.copy(o).addScaledVector(d, top); return { t: top, p, water: 1 }; }
    let step = clamp((p.y - H(p.x, p.z)) * .3, -1, p.y > 2900 ? 90 : p.y > 1900 ? 40 : 12), hit = null; if (step <= 0) { let lo = last, hi = t; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; p.copy(o).addScaledVector(d, m); if (p.y < H(p.x, p.z)) hi = m; else lo = m; } p.copy(o).addScaledVector(d, lo); return { t: lo, p }; }
    step = Math.max(step, .02 + t * .0004); for (const s of list) { const dc = p.distanceTo(s.c), e = dc > s.rad + 2 ? dc - s.rad : s.sd(p); if (e < .01 + t * .00004) { hit = s; break; } step = Math.min(step, Math.max(e * .85, .01)); }
    if (hit) return { t, p, s: hit }; last = t; t += step; if (t > top) t = top; }
  return null;
}

// a glowing line between two points, never thinner than a couple of pixels
export function line(sc, ou, order) { const u = { uA: { value: V(0, 0, 0) }, uB: { value: V(0, 0, 0) }, uK: { value: new THREE.Vector4(.02, .0016, 1, .25) }, uCo: { value: V(...EMBER) }, uF: { value: new THREE.Vector2(0, 1) } }; const g = new THREE.BufferGeometry(), p = [], ix = [], N = 24; for (let i = 0; i <= N; i++) for (const s of [-1, 1]) p.push(s, i / N, 0); for (let i = 0; i < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const m = new THREE.Mesh(g, over({ uniforms: { ...ou, ...u }, vert: /* glsl */`uniform vec3 uA,uB; uniform vec4 uK; out vec2 vQ; out vec3 vP; void main(){ vec3 p=mix(uA,uB,position.y); vec3 s=normalize(cross(uB-uA,p-uCam)+1e-6); p+=s*position.x*max(uK.x,distance(p,uCam)*uK.y); vQ=position.xy; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    frag: SOFT + /* glsl */`uniform vec4 uK; uniform vec3 uCo; uniform vec2 uF; in vec2 vQ; in vec3 vP; void main(){ float x=abs(vQ.x); float a=(exp(-x*x*22.)+.35*exp(-x*x*4.))*(1.-x)*uK.z*mix(1.,pow(sat(1.-vQ.y),1.5),uF.x)*mix(1.,smoothstep(0.,.9,vQ.y),uF.y); a*=mix(uK.w,1.,softD(vP,.05+distance(vP,uCam)*.002)); if(a<.003)discard; o=vec4(uCo*a*2.4,0.); }` })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; sc.add(m); return { m, ...u }; }
export function glow(sc, ou) { const u = { uA: { value: V(0, 0, 0) }, uK: { value: new THREE.Vector4(.05, .012, 1, .2) }, uCo: { value: V(...EMBER) } }; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new THREE.Mesh(g, over({ uniforms: { ...ou, ...u }, vert: /* glsl */`uniform vec3 uA; uniform vec4 uK; out vec2 vQ; out vec3 vP; void main(){ vec3 R1=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U1=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); vec3 p=uA+(R1*position.x+U1*position.y)*max(uK.x,distance(uA,uCam)*uK.y); vQ=position.xy; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    frag: SOFT + /* glsl */`uniform vec4 uK; uniform vec3 uCo; in vec2 vQ; in vec3 vP; void main(){ float r=length(vQ); if(r>1.)discard; float st=max(exp(-abs(vQ.x)*26.)*exp(-abs(vQ.y)*3.),exp(-abs(vQ.y)*26.)*exp(-abs(vQ.x)*3.)); float a=(exp(-r*r*60.)*3.+exp(-r*r*9.)*.5+st*.8)*(1.-r)*uK.z*mix(uK.w,1.,softD(vP,.05+distance(vP,uCam)*.002)); if(a<.003)discard; o=vec4(uCo*a*2.,0.); }` })); m.frustumCulled = false; m.renderOrder = 9; m.visible = false; sc.add(m); return { m, ...u }; }

export class Warp {
  constructor(over3, fx, hero) { this.fx = fx; this.hero = hero; this.on = false; this.k = 0; this.ts = 1; this.shot = null; this.mark = null; this.dash = null; this.cool = 0; this.see = null; this.rt = 0; this.ev = {}; this.head = glow(over3, fx.ou); this.tail = line(over3, fx.ou, 8); this.pin = glow(over3, fx.ou); this.beam = line(over3, fx.ou, 6); this.beam.uF.value.set(1, 0); this.fade = 0; }
  // a breath before a power: seconds of real time, and how slowly the world goes meanwhile
  hush(sec, k = .08) { this.hu = Math.max(this.hu || 0, sec); this.huK = k; }
  aim(on) { if (on === this.on || this.dash) return; this.on = on; this.ev[on ? 'slow' : 'free'] = 1; }
  // call first in the frame: real seconds in, world seconds out
  clock(rdt) { this.rt += rdt; this.cool = Math.max(0, this.cool - rdt); this.k = damp(this.k, this.on || this.dash ? 1 : 0, this.on ? 11 : 6, rdt); if (this.k < .002) this.k = 0; const hu = this.hu > 0; if (hu) this.hu -= rdt; const slow = this.on || this.dash || this.shot && this.shot.held || hu; this.ts = damp(this.ts, slow ? (hu && !this.on ? this.huK : this.on ? this.slowK ?? SLOW : SLOW) : 1, slow ? hu ? 26 : 13 : this.snap || 5, rdt); this.hk = damp(this.hk || 0, hu ? 1 : 0, hu ? 16 : 7, rdt); if (this.hk < .003) this.hk = 0; if (!slow && this.ts > .995) this.ts = 1; return rdt * this.ts; }
  fire(cam) { if (this.cool > 0 || this.dash) return; const h = this.hero, d = cam.getWorldDirection(V(0, 0, 0)), o = cam.position.clone(), t = trace(o, d, REACH, o.distanceTo(h.pos) * .7), X = t ? t.p : o.clone().addScaledVector(d, REACH), p = (h.hands?.[1] || h.pos).clone(); this.cool = .28; this.shot = { p, d: X.sub(p).normalize(), v: this.on ? 420 : 300, t: 0, from: p.clone(), held: this.on, sp: 0 }; this.ev.fire = 1; this.fx.ring(h.pos.clone().add(V(0, HS, 0)), 2.2); }
  // after the giants have moved: fly the shot, keep the mark on whatever it struck
  update(rdt, cam) { const h = this.hero, fx = this.fx, S = this.shot; const all = rdt; if (S) rdt *= this.lag || 1;
    if (this.on) { const d = cam.getWorldDirection(b), o = cam.position; this.st = (this.st || 0) - rdt; if (this.st <= 0) { this.st = .05; const t = trace(o.clone(), d.clone(), REACH, o.distanceTo(h.pos) * .7); this.see = t && Math.hypot(t.p.x, t.p.z) < EDGE ? { d: t.p.distanceTo(h.pos), alive: !!t.s?.grab, water: !!t.water } : null; } } else this.see = null;
    if (S) { S.t += rdt; S.v = Math.min(5200, S.v + (S.t < .8 ? 650 : 5200) * rdt); const L = S.v * rdt, t = trace(S.p, S.d, L, 0); const len = t ? t.t : L; S.sp += len; S.sum = (S.sum || 0) + len; const gap = 8 + S.t * 30; while (S.sp > gap) { S.sp -= gap; const q = S.p.clone().addScaledVector(S.d, Math.random() * len), far = q.distanceTo(cam.position); fx.emit({ p: q, v: V(Math.random() - .5, Math.random() - .3, Math.random() - .5).multiplyScalar(1.5), life: .35 + Math.random() * .3, s: .02 + far * .0022, s1: .01 + far * .0007, a: .9, type: 2, c: EMBER, dr: 1, in: .01 }); }
      S.p.addScaledVector(S.d, len); this.fade = 1; this.tail.uA.value.copy(S.from); this.tail.uB.value.copy(S.p);
      if (t) this.strike(t, cam);
      // nothing in the way: it stops by itself, far out, and hangs there like a star. He can go to that as well
      else if (S.t > 2.6 || S.sum > 6500 || S.p.y > 19000) { this.mark = { p: S.p.clone(), n: V(0, 1, 0), s: null, g: null, water: false, air: 1, t: 0 }; this.shot = null; this.ev.hit = 1; fx.ring(S.p, 6); } }
    rdt = all; const M = this.mark; if (M) { if (M.g) { M.s.place(M.g, M.p); if (this.hero.grad(M.s, M.p, n)) M.n.lerp(n, .2).normalize(); } M.t += rdt; }
    // light
    const dc = q => q.distanceTo(cam.position); this.fade = this.shot ? 1 : damp(this.fade, 0, 3.2, rdt); this.tail.m.visible = this.fade > .02; this.tail.uK.value.set(.004, .0016, .8 * this.fade, .15); this.head.m.visible = !!this.shot; if (this.shot) { this.head.uA.value.copy(this.shot.p); this.head.uK.value.set(.05, .03, 1.5, .1); }
    this.pin.m.visible = this.beam.m.visible = !!M; if (M) { const pop = 1 + 3 * Math.exp(-M.t * 5), pl = .8 + .2 * Math.sin(this.rt * 5), d = dc(M.p), vis = ss(.4 * HU(), 3 * HU(), d); this.pin.uA.value.copy(M.p).addScaledVector(M.n, .06 * HU()); this.pin.uK.value.set(.05 * HU(), .016 * pop, 1.1 * pl * vis, .45); this.beam.uA.value.copy(M.p); this.beam.uB.value.copy(M.p).addScaledVector(UP, Math.max(30 * HU(), d * .16)); this.beam.uK.value.set(.004, .0024 * (.7 + .3 * pop), .75 * pl * vis, .4); }
    G.uSlow.value = this.k; }
  strike(t, cam) { const s = t.s, p = t.p.clone(), h = this.hero, nn = V(0, 1, 0); if (s) h.grad(s, p, nn); else if (!t.water) HN(p.x, p.z, nn, .5); const g = s?.grab ? s.grab(p) : null; this.mark = { p, n: nn, s, g, water: !!t.water, t: 0 }; this.shot = null; this.ev.hit = 1; this.ev.alive = !!s?.grab; const far = p.distanceTo(cam.position), k = .05 + far * .010; for (let i = 0; i < 26; i++) { const v = V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(k * (8 + Math.random() * 22)); if (v.dot(nn) < 0) v.addScaledVector(nn, -2 * v.dot(nn)); this.fx.emit({ p: p.clone(), v, life: .12 + Math.random() * .22, s: k * .25, s1: k * .06, a: 1, type: 2, c: EMBER, dr: 2, in: .01 }); } }
  // go where the light is
  go(cam) { const M = this.mark, h = this.hero; if (this.shot && !this.dash) return this.catch(cam); if (!M || this.dash) return false; const u = HU(), p = M.p, A = cam.position.clone(), from = h.pos.clone(); let face = Math.atan2(p.x - from.x, p.z - from.z); this.fx.ring(from, 5); const wet = Math.hypot(p.x, p.z) > R ? p.y < SEA - .3 * u : p.y < LAKE - .3 * u;
    if (M.air) { h.teleport(p.x, p.y, p.z, face); h.mode = 'air'; h.air = .2; h.vel.set(0, 6, 0); }
    else if (M.water) { h.teleport(p.x, p.y - .3 * u, p.z, face); h.mode = 'swim'; h.wasWet = true; } else if (wet) { h.teleport(p.x + M.n.x * .5 * u, p.y + M.n.y * .5 * u, p.z + M.n.z * .5 * u, face); h.mode = 'swim'; h.wasWet = true; }
    else if (M.n.y > .34) { if (M.s) { h.teleport(p.x, p.y, p.z, face); h.mode = 'ground'; h.on = { s: M.s }; h.n.copy(M.n); if (M.g) { h.ev.ride = M.s; } } else h.teleport(p.x, null, p.z, face); }
    else { // a wall: look for footing just over the edge, otherwise hold on where it struck
      let at = null; if (!M.s) for (let i = 1; i < 26 && !at; i++) { const x = p.x - M.n.x * i * .35 * u, z = p.z - M.n.z * i * .35 * u, y = H(x, z); if (y - p.y > 14 * u) break; HN(x, z, n, .6); if (n.y > .55) at = [x, z]; } if (at) h.teleport(at[0], null, at[1], face); else { h.teleport(p.x, p.y, p.z, face); h.mode = 'air'; h.hang = { p: p.clone(), n: M.n.clone(), s: M.s, g: M.g }; h.grip(); this.ev.hang = 1; } }
    const L = A.distanceTo(p); this.dash = { t: 0, T: clamp(.40 + L / 1050, .5, 3.6), A, L, bump: null, from }; this.mark = null; this.on = false; this.ev.go = 1; return L; }
  // or to where it is, while it still flies: he takes over its way
  catch(cam) { const Q = this.shot, h = this.hero, p = Q.p.clone(), A = cam.position.clone(), from = h.pos.clone(), L = from.distanceTo(p); this.ghost?.(from); this.fx.ring(from, 6); const face = Math.atan2(Q.d.x, Q.d.z), gear = h.gear; const g = H(p.x, p.z) + .3 * HU(); if (p.y < g) p.y = g; h.teleport(p.x, p.y, p.z, face); h.gear = gear; h.thread = null; const v = clamp(Q.v * .16, 60, 130); h.vel.copy(Q.d).multiplyScalar(v); h.vel.y = Math.max(h.vel.y, -20) + 13; h.air = .05; h.airJumps = h.jumps; h.airLeap = 1; h.dashes = h.maxDash; h.glideLock = .1; if (h.wet(p)) { h.mode = 'swim'; h.wasWet = true; } h.pull(9); this.shot = null; this.fade = 1; this.tail.uA.value.copy(from); this.tail.uB.value.copy(p); this.dash = { t: 0, T: clamp(.28 + L / 1500, .3, 1.5), A, L, bump: 0, from }; this.mark = null; this.on = false; this.ev.go = 1; this.ev.caught = L; return L; }
  // the eye races after him, over the hills, and settles exactly where the normal camera would be
  carry(cam, rdt, calm) { const D = this.dash; if (!D) return 0; D.t += rdt * (D.hurry ? 3 : 1); const k0 = clamp(D.t / D.T, 0, 1), B = b.copy(cam.position); if (D.bump === null) { D.bump = 0; for (let i = 1; i < 24; i++) { const t = i / 24, x = D.A.x + (B.x - D.A.x) * t, z = D.A.z + (B.z - D.A.z) * t; if (Math.hypot(x, z) < 3700) D.bump = Math.max(D.bump, (H(x, z) + Math.min(14, D.L * .05) - (D.A.y + (B.y - D.A.y) * t)) / (4 * t * (1 - t) + .02)); } D.bump = Math.min(D.bump, 1100); }
    if (k0 >= 1) { this.dash = null; this.ev.there = 1; this.fx.ring(this.hero.pos, 9); this.fx.puff(this.hero.pos, 16, 2.6); return 0; }
    if (calm) return 0; const E = .26, sl = 1 / (1 - E), k = k0 < E ? sl * k0 * k0 / (2 * E) : k0 > 1 - E ? 1 - sl * (1 - k0) ** 2 / (2 * E) : sl * (k0 - E / 2), w = Math.sin(Math.PI * k0) ** .7; cam.position.lerpVectors(D.A, B, k); cam.position.y += D.bump * 4 * k * (1 - k); cam.fov = Math.min(112, cam.fov + 26 * w); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return w; }
}
