// One instrument. The land has a scale, and everything he does well is a way of playing it: the angle of a cut, a tap in flight
// just as the ring closes, a leap let go on the beat, the knots along a thread. The roads of wind have been humming the same few
// tunes for longer than anybody has been there to hear them.
import * as THREE from 'three';
import { G, V, HS, HU, clamp, lerp, ss, damp, mk } from './core.js';
import { H } from './world.js';
import { over } from './fx.js';
import { SOFT } from './pipeline.js';

export const BEAT = .86;
// the thread is six strings, tuned low. A hand can lie on them in six ways, set side by side so that any step to a neighbour sounds
// meant: a song is a few steps to and fro
export const HANDS = ['Gm', 'B\u266d', 'C', 'Dm', 'F', 'Am'], HOME = 3;
export const WIRE = [[49.00, 98.00, 116.54, 146.83, 174.61, 233.08], [58.27, 87.31, 116.54, 146.83, 220.00, 293.66], [65.41, 98.00, 116.54, 146.83, 174.61, 261.63], [73.42, 110.00, 130.81, 164.81, 196.00, 293.66], [87.31, 116.54, 146.83, 174.61, 220.00, 329.63], [55.00, 110.00, 130.81, 164.81, 196.00, 261.63]];
const PICK = [0, 3, 2, 4, 1, 5, 3, 4], RUB = [1, 0, 1, 2, 0, 2, 1, 2], TICK = .215;
// low to high. The first eight are the angles of a cut: level is home, the hand that rises raises the note, upright is the octave
export const SCALE = [196, 220, 246.94, 293.66, 329.63, 392, 440, 587.33, 659.26, 783.99, 880, 987.77, 1174.66];
export const SONGS = [
  { n: 'What the valley breathes', s: [3, 4, 5, 6, 5] },
  { n: 'The way up', s: [2, 3, 5, 6, 7, 6] },
  { n: 'The road that comes back', s: [6, 5, 4, 3, 2, 3] },
  { n: 'For whoever is still at sea', s: [3, 6, 5, 4, 5, 3] },
  { n: 'Lamps in the terraces', s: [7, 6, 5, 6, 4, 3] }];
const FLY = [3, 4, 5, 6, 5, 6, 7, 8, 9, 10], CRUISE = [0, 100, 145, 210, 300, 430, 610, 850, 1150, 1500, 1900], STRIDE = [0, 210, 290, 390, 530, 710, 940, 1230, 1560, 1900, 2300], KNOT = [3, 5, 6, 7, 6, 7, 8, 9, 8, 9, 10, 12], UP = V(0, 1, 0), T1 = V(0, 0, 0), NR = 26;
export const slotOf = a => { const k = Math.round(a / (Math.PI / 8)); return k <= -4 || k >= 4 ? 7 : k + 3; };
export const leanOf = s => s === 7 ? Math.PI / 2 : (s - 3) * Math.PI / 8;

export class Music {
  constructor(S, store, sc) { this.S = S; this.store = store; this.known = new Set(store.get('songs', [])); this.done = new Set(store.get('sung', [])); this.gift = store.get('harp', 0); this.songs = SONGS; this.play = []; this.t = 0; this.q = []; this.fi = 0; this.ft = 0; this.fa = 0; this.ct = 0; this.ca = 0; this.fl = []; this.jn = 0; this.door = null;
    // the sign: a short thin line with two lights on it that run inwards and meet on the beat. The blade shows the same thing
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.at = ['iC', 'iN', 'iK'].map(n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(NR * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }); g.instanceCount = 0;
    this.m = new THREE.Mesh(g, over({ uniforms: { ...S.fx.ou, uTs: { value: S.pipe.topS } }, vert: /* glsl */`uniform vec2 uTs; in vec4 iC,iN,iK; out vec2 vQ; flat out vec4 vN,vK; void main(){ vec4 c=projectionMatrix*viewMatrix*vec4(iC.xyz,1.); vK=iK; vN=iN; vQ=vec2(0.); if(c.w<.01){gl_Position=vec4(2.,2.,2.,1.);return;} float u=uTs.y/900.,L=clamp(iC.w*projectionMatrix[1][1]/c.w*uTs.y*.5,34.*u,150.*u)*iN.w,Hh=13.*u; vec2 d=vec2(cos(iN.x),sin(iN.x)),n=vec2(-d.y,d.x); vec2 p=c.xy/c.w*uTs*.5+d*position.x*(L+14.*u)+n*position.y*Hh; vQ=vec2(position.x*(L+14.*u),position.y*Hh)/u; vN.w=L/u; gl_Position=vec4(p/uTs*2.,0.,1.); }`,
      frag: /* glsl */`in vec2 vQ; flat in vec4 vN,vK; void main(){ float x=abs(vQ.x),y=vQ.y,L=vN.w,e=clamp(1.-x/L,0.,1.),k=exp(-y*y*1.5)*pow(e,.6)*.62; float o1=vN.y*L,l=vN.y>1.?0.:exp(-(x-o1)*(x-o1)*.10-y*y*.13)*(.25+.75*smoothstep(1.,.5,vN.y)),h=vN.z*(exp(-x*x*.028-y*y*.12)+.35*exp(-x*x*.002-y*y*.9)); vec3 c=vK.rgb*(k+h*.5)+vec3(1.)*(l*.85+h*.7); float a=(k*.55+l*.6+h*.6)*vK.a; if(a<.004)discard; o=vec4(min(c,vec3(1.3))*vK.a,min(1.,a)); }` })); this.m.frustumCulled = false; this.m.renderOrder = 12; this.m.visible = false; S.pipe.top.add(this.m); this.n = 0;
    { const g = new THREE.PlaneGeometry(2, 2), u = this.dU = { uO: { value: V(0, 0, 0) }, uK: { value: new THREE.Vector4(1, 0, 0, 0) } }, m = this.D = new THREE.Mesh(g, over({ uniforms: { ...S.fx.ou, ...u }, vert: /* glsl */`uniform vec3 uO; uniform vec4 uK; out vec2 vQ; out vec3 vP; void main(){ vec3 v=normalize(vec3(uCam.x-uO.x,0.,uCam.z-uO.z)),X=normalize(cross(vec3(0.,1.,0.),v)); vQ=position.xy*1.35; vP=uO+(X*vQ.x+vec3(0.,1.,0.)*vQ.y)*uK.x; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      frag: SOFT + /* glsl */`uniform vec4 uK; in vec2 vQ; in vec3 vP; void main(){ float a=atan(vQ.y,vQ.x),r=length(vQ)*(1.+.025*sin(a*5.+uTime*1.3)+.015*sin(a*9.-uTime*2.1)),k=uK.y; float rim=exp(-abs(r-k)*26.)+.4*exp(-abs(r-k)*6.),in0=smoothstep(k,k-.03,r); vec2 q=vQ*(1.+.35*(1.-r)); vec4 n=texture(uNoise,q*.35+vec2(uTime*.012,0.)),m=texture(uNoise,q*.9-vec2(0.,uTime*.02)); vec3 c=mix(vec3(.010,.022,.10),vec3(.09,.20,.42),n.r*.8+.25*vQ.y+.1); c+=vec3(1.4,.75,.28)*pow(sat(m.b*1.25-.45),2.)*.9; vec2 g=floor(vQ*34.),f=fract(vQ*34.)-.5; float h=fract(sin(dot(g,vec2(12.98,78.23)))*43758.5); c+=vec3(1.6,1.7,2.)*step(.965,h)*exp(-dot(f,f)*40.)*(.6+.4*sin(uTime*3.+h*90.)); float s=softD(vP,.02); o=vec4(c*in0*s*uK.z+vec3(3.4,2.1,.75)*rim*s*uK.z*.8,in0*s*uK.z); if(max(o.a,o.r)<.004)discard; }` })); m.frustumCulled = false; m.renderOrder = 10; m.visible = false; sc.add(m); this.frame = (d, o) => { u.uO.value.copy(d.p); u.uK.value.set(2.5 * HS, .15 + .85 * o, ss(0, .25, d.t) * (1 - ss(88, 90, d.t)), 0); if (Math.random() < .35) { const a = Math.random() * 6.283, c = S.camera.dir, x = V(-c.z, 0, c.x).normalize(), p = d.p.clone().addScaledVector(x, Math.cos(a) * 2.4 * HS).add(V(0, Math.sin(a) * 2.4 * HS, 0)); S.fx.emit({ p, v: V((Math.random() - .5) * .1, .05 + .1 * Math.random(), (Math.random() - .5) * .1), life: 1.2, s: .010, s1: .002, a: .9, dr: .3, type: 2, c: [3, 2, .8], in: .1 }); } }; }
    // the strokes he has played, as they looked on the screen
    const e = this.el = document.createElement('div'); e.id = 'song'; e.style.cssText = 'position:fixed;left:50%;bottom:21%;transform:translateX(-50%);display:flex;gap:14px;align-items:center;pointer-events:none;z-index:3;opacity:0;transition:opacity .5s'; document.body.append(e); this.et = 0; }
  // ---- drawing
// p: where; r: half its length; an: how it leans; o: where the lights are (0 the middle, 1 the ends, above 1 none); hit: they meet
  sign(p, r, an, o, hit, c, a, k = 1) { if (this.n >= NR || a < .01) return; const i = this.n++, [A, B, C] = this.at; A.setXYZW(i, p.x, p.y, p.z, r); B.setXYZW(i, an, o, hit, k); C.setXYZW(i, c[0], c[1], c[2], a); }
  under() { const h = this.S.hero; return T1.copy(h.mesh?.position || h.pos).addScaledVector(UP, -.42 * HS); }
  hue(i) { const h = .11 - .012 * i, q = k => { k = ((h + k) % 1 + 1) % 1; return clamp(Math.abs(k * 6 - 3) - 1, 0, 1); }; return [.35 + 1.0 * q(0), .35 + 1.0 * q(2 / 3), .35 + 1.0 * q(1 / 3)]; }
  // a note was played: the line lights up on its angle, and is gone
  flash(s, c, k = 1, T = .45) { this.fl.push({ a: leanOf(clamp(Math.round(s), 0, 6)) * .55, c, k, t: 0, T }); if (this.fl.length > 8) this.fl.shift(); }
  strokes(L, gold, sec = 3.4) { const f = L.map((s, i) => { const on = i < gold; return `<i style="display:block;width:30px;height:2px;border-radius:2px;background:${on ? '#ffd98a' : '#fff'};opacity:${on ? 1 : .55};box-shadow:0 0 8px ${on ? '#ffb84a' : '#9fc4ff'};transform:rotate(${(-leanOf(s) * 57.2958).toFixed(0)}deg)"></i>`; }).join(''); if (this.eh !== f) { this.el.innerHTML = f; this.eh = f; } this.el.style.opacity = 1; this.et = sec; }

  // ---- the blade
  f(slot) { return slot > 30 ? slot : SCALE[clamp(slot, 0, SCALE.length - 1)]; }
  // the size of what is cut chooses the octave: the angle chooses the note
  oct(kind, r) { return kind === 'sky' ? 1 : r > 90 ? .5 : r < 5 ? 2 : 1; }
  touch(slot) { this.S.snd.string?.(this.f(slot), .10, 0); }
  // a cut has been let go: kd 0 only strength, 1 in tune, 2 chaos
  cut(lean, kd, c, k, r) { const { S } = this, s = slotOf(lean), f = this.f(s); if (kd === 2) { this.play.length = 0; S.snd.strike?.(f * this.oct(k, r), .8 * c + .2, 2); return f; } S.snd.strike?.(f * this.oct(k, r), (kd ? .55 : .34) + .45 * c, kd); const P = this.play; if (this.t - (this.pt || -99) > 9) P.length = 0; P.push(s); this.pt = this.t; if (P.length > 8) P.shift(); let best = 0, bi = -1; SONGS.forEach((q, i) => { for (let n = Math.min(q.s.length, P.length); n > best; n--) { let ok = true; for (let j = 0; j < n; j++) if (P[P.length - n + j] !== q.s[j]) { ok = false; break; } if (ok) { best = n; bi = i; break; } } }); const sure = best >= 3 ? best : 0; this.strokes(P.slice(-Math.max(sure, Math.min(P.length, 6))), sure); if (sure && best < SONGS[bi].s.length) { this.say([s], .30, .62, .45); S.tune?.(.004); } else if (bi >= 0 && best === SONGS[bi].s.length) this.sung(bi); return f; }
  // the land says something back
  say(L, d0, dt, g = .5, oct = 2) { L.forEach((s, i) => this.q.push({ t: d0 + i * dt, f: this.f(s) * oct, g, i, n: L.length })); }
  sung(i) { const { S } = this, first = !this.done.has(i); this.play.length = 0; this.done.add(i); this.known.add(i); this.store.set('sung', [...this.done]); this.store.set('songs', [...this.known]); this.strokes(SONGS[i].s, 99, 7); this.say(SONGS[i].s, .9, .21, .8, 2); this.say(SONGS[i].s, .9 + .21 * SONGS[i].s.length, .21, .6, 4); this.answer(SONGS[i].s, 2.6, .5, 4200); S.tune?.(first ? .08 : .02); setTimeout(() => { S.snd.accord?.(1, this.f(3)); this.open(i); }, S.test ? 0 : 1500); }
  // a way in, in the air before him
  open(i) { const { S } = this, h = S.hero, c = S.camera, d = V(Math.sin(c.yaw), 0, Math.cos(c.yaw)), p = h.pos.clone().addScaledVector(d, 26 * HS); for (let k = 24; k > 8 && h.mode === 'ground' && !h.on && h.pos.y - Math.max(H(p.x, p.z), h.level(p)) > 6 * HS; k -= 4) p.copy(h.pos).addScaledVector(d, k * HS); p.y = Math.max(h.pos.y, H(p.x, p.z), h.level(p)) + 2.6 * HS; for (let k = 0; k < 24 && S.solidNear(p) < 2.6 * HS; k++) p.y += HS; this.door = { p, n: d.clone().negate(), t: 0, i }; S.arts.disc(p, d, 14 * HS, 1.2, 'sun', .1); this.D.visible = true; S.toast(SONGS[i].n, 'something heard its own name'); }

  // ---- the giants hear it. L: notes; each is taken up by another of those that are near, one after the other
  answer(L, d0 = 0, dt = .5, far = 2600, k = 1) { const { S } = this, P = S.hero.pos, G0 = []; const add = (o, p, size) => { if (!o || !p) return; const d = p.distanceTo(P); if (d < far + size) G0.push([d, o, p, size]); }; for (const w of S.whales || []) add(w, w.pos, 260 * (w.sc || 1)); for (const w of S.walkers || []) add(w, w.mid, 300); add(S.sleeper, S.sleeper?.pos, 1700); add(S.wyrm, S.wyrm?.pos, 1200); add(S.serp, S.serp?.pos, 700); add(S.meri, S.meri?.at, 2400); if (!G0.length) return 0; G0.sort((a, b) => a[0] - a[3] * .5 - b[0] + b[3] * .5); const C = G0.slice(0, 5); L.forEach((s, i) => { const [d, o, p, size] = C[i % C.length]; const v = V(0, 0, 0).copy(p).sub(S.cam.position).normalize(); S.snd.choir?.(this.f(s) * k, size, d * .6, v.x * -Math.cos(S.camera.yaw) + v.z * Math.sin(S.camera.yaw), d0 + i * dt, 2.2 + (i === L.length - 1 ? 1.6 : 0)); o.call = Math.max(o.call || 0, 3 + d0 + i * dt); }); return C.length; }
  // skips over the ground, leaps up a wall: the same tune under his feet
  step(n) { const { S } = this, h = S.hero, s = FLY[Math.min(FLY.length, n) - 1], up = h.mode === 'climb' && h.cn ? h.cn : UP; S.snd.string?.(this.f(s), .45 + .04 * n, 0, .7); if (n > 3) S.snd.string?.(this.f(s) / 2, .3); this.flash(h.pos.clone().addScaledVector(up, .08 * HU()), this.hue(n), 1.2 + .22 * n, up.clone()); S.harm.b = Math.max(S.harm.b, .6); if (n === FLY.length) { S.snd.accord?.(.8, this.f(3)); S.tune?.(.02); } }

  // ---- roads that hum. A note each beat, a breath at the end, and again
  road(id, k, p, dir) { const { S } = this, q = SONGS[id % SONGS.length].s, L = q.length + 2, j = k % L; if (j === 0) this.hr = { id, n: 0 }; if (j >= q.length) { if (j === q.length && this.hr?.id === id && this.hr.n >= q.length) this.learnt(id % SONGS.length); return; } if (this.hr?.id === id) this.hr.n++; const f = this.f(q[j]); S.snd.string?.(f, .62, 0, 1); S.snd.string?.(f * 2, .16, j & 1 ? .4 : -.4); this.flash(q[j], this.hue(q[j] * 1.6), 1); this.strokes(q.slice(0, j + 1), 0, 2.6); }
  learnt(i) { const { S } = this; if (this.known.has(i)) return; this.known.add(i); this.store.set('songs', [...this.known]); this.strokes(SONGS[i].s, 0, 9); S.toast(SONGS[i].n, 'the wind has a tune. It goes the way your hand goes when you cut'); }
  roads(rdt) { const h = this.S.hero, r = h.road; if (!r) { this.rk = null; return; } const w = r.w, id = this.S.winds.w.indexOf(w), step = Math.max(6, Math.round(146 / w.seg)), k = Math.floor(r.i / step); if (this.rk === null || this.rk === undefined) { this.rk = k; this.rn = 0; return; } if (k !== this.rk) { this.rk = k; this.road(id, this.rn++, h.pos.clone().addScaledVector(UP, .5 * HU()), w.T[r.i]); } }

  // ---- in flight: a ring closes on him once a beat. A tap as it closes is the next note, and the next speed
  get tol() { return Math.max(.07, (this.S.tv?.timing ?? 120) / 1000); }
  off(t) { const m = t % BEAT; return Math.min(m, BEAT - m); }
  // on wings or on his feet, it is the same tune and the same ladder: he can land in the middle of it and run on
  get easy() { return (this.S.tv?.timing ?? 120) / 120; }
  pace() { const h = this.S.hero, n = this.fi; h.flyT = CRUISE[n]; h.tuneV = STRIDE[n]; }
  tap(run) { const { S } = this, h = S.hero, e = this.off(this.ft), ok = e <= this.tol * 1.15 && this.ft > BEAT * .5 && !(S.dk > .3) && this.t - (this.lt || -9) > BEAT * .45, i = this.fi, foot = V(0, 0, 0).copy(h.pos).addScaledVector(UP, .5 * HU()); if (ok) { this.lt = this.t; this.fi = Math.min(FLY.length, i + (this.gift && !i ? 3 : 1)); this.fh = 0; const n = this.fi, f = this.f(FLY[n - 1]), full = n === FLY.length; this.pace(); S.snd.lift?.(f, n / FLY.length); const c = this.hue(n), d = V(0, 0, 0).copy(h.vel).normalize(); this.flash(FLY[n - 1], c, 1); if (n > 2) this.answer([FLY[n - 1]], .1, .4, 1500);
        // the speed is there at once, not after a while
        { const w = run ? h.tuneV / h.vk : h.flyT, v = h.vel.length(), to = Math.max(v, w * .8); if (v > .5) h.vel.multiplyScalar(to / v); } h.kick = Math.max(h.kick, 9 + 2.4 * n); h.pull(3 + n); S.harm.b = 1; S.tune?.(.005); S.camera.surge = 1;
        if (run) { S.fx.burst(h.pos, d.clone(), false); S.field.blast(h.pos, .5 + .25 * n, 1); if (n > 3) S.gust?.(h.pos, 4 + 5 * n, .6, 1); } if (n > 4) S.front?.(h.pos, .05 * n); if (n > 5) S.powers.jolt?.(.04 * n, false); if (full && i < n) { S.snd.accord?.(1, this.f(3)); this.say([10, 9, 8, 7, 8, 9, 10, 12], .3, .16, .5, 1); S.powers.ghost?.(1, [2.4, 1.6, .6], .8); S.arts.disc(h.pos.clone(), d, 60 * HU(), 1.1, 'sun', .12); S.lens?.strike?.(.5); S.tune?.(.03); this.answer([3, 5, 6, 7], .9, .45, 4200); S.toast('The whole of it', run ? 'the ground plays it with him' : 'as fast as the song goes'); } return true; }
    if (run && !i) return false; S.snd.string?.(this.f(FLY[Math.max(0, i - 1)]), i ? .32 : .16, 0); this.flash(3, [.5, .62, .8], .5); return !!i; }
  flight(rdt) { const { S } = this, h = S.hero, g = h.mode === 'ground' && !h.slide && (h.gear > 0 || this.fi > 0) && Math.hypot(h.vel.x, h.vel.z) * h.vk > .6 && !h.charging && !(h.jcOn && h.jc > .03) && S.blade?.st !== 'stance', on = (h.mode === 'glide' || g || h.mode === 'air' && this.fo && (this.al = (this.al || 0) + rdt) < 3.4) && !h.road && !S.rr && !S.warp.on; this.rd = rdt; if (h.mode !== 'air') this.al = 0; if (on) { this.fg = 0; if (!this.fo) { this.fo = 1; this.ft = 0; } this.ft += rdt; this.fh = (this.fh || 0) + rdt; if (this.fi && this.fh > 14) { this.fh = 10; this.fi--; } this.fa = damp(this.fa, this.fh > 7 && !this.fi ? .0 : 1, 3, rdt); } else { this.fg = (this.fg || 0) + rdt; this.fa = damp(this.fa, 0, 9, rdt); if (this.fg > (h.mode === 'air' ? 3.2 : h.mode === 'ground' ? .4 : .12)) { this.fo = 0; this.fi = 0; this.fh = 0; } } this.pace();
    if (this.fa > .02) this.close(this.ft, this.fa * (.62 + .02 * this.fi), this.hue(this.fi), FLY[Math.min(this.fi, FLY.length - 1)]); }
  // the lights that run together, on the angle of the note that comes next
  close(t, a, c, s = 3) { const ph = t % BEAT / BEAT, e = this.off(t), hit = e < this.tol ? 1 - e / this.tol : 0; this.an = damp(this.an ?? 0, leanOf(clamp(s, 0, 6)) * .55, 9, this.rd || .016); this.sign(this.under(), 2.1 * HS, this.an, 1 - ph, hit * hit, c, a); }

  // ---- strength held back: every charge has the same beat as the blade
  charging() { const { S } = this, h = S.hero, A = S.force?.a, P = S.powers.a; return h.jcOn && h.jc > .04 ? 'jump' : A && A.ph === 0 ? 'force' : h.charging && h.charge > .05 ? 'leap' : P && P.ph === 0 && (P.id === 'thread' || P.id === 'star' || P.id === 'gather') ? 'power' : null; }
  charge(rdt) { const { S } = this, k = this.charging(), b = S.dk > .3; if (k) { if (k !== this.ck) { this.ck = k; this.ct = 0; this.cn = 0; } const n0 = Math.floor((this.ct + .02) / BEAT); this.ct += rdt; const n = Math.floor((this.ct + .02) / BEAT); if (n > n0 && n > 0) { S.snd.pulse?.(n - 1, k === 'jump' || k === 'leap' ? 'ground' : 'stone', 20, .8, this.f([3, 5, 6, 7, 8, 9][Math.min(5, n - 1)]) / 2); S.beat = 1; } this.ca = damp(this.ca, 1, 9, rdt); this.cg = 0; } else { this.cg = (this.cg || 0) + rdt; this.ca = damp(this.ca, 0, 14, rdt); if (this.cg > .15) this.ck = null; }
    if (this.ca > .02 && this.fa < .3) this.close(this.ct, this.ca * .66, b ? [1.6, .16, .12] : this.hue(1 + Math.floor(this.ct / BEAT)), 3 + Math.min(3, Math.floor(this.ct / BEAT))); }
  // 0..1 while something is held back: the moment to let go (the light round his feet follows it)
  near() { return this.ck && this.ca > .3 && this.ct > BEAT * .55 && !(this.S.dk > .3) ? Math.max(0, 1 - this.off(this.ct) / (this.tol * 1.25)) : 0; }
  // asked by whatever is let go: how much more it is for having been let go on the beat
  now() { const { S } = this, e = this.off(this.ct), ok = this.ck && this.ct > BEAT * .55 && e <= this.tol && !(S.dk > .3); if (!ok) { if (this.t - (this.jt || -9) > 6) this.jn = 0; return 1; } this.jn = this.t - (this.jt || -9) < 9 ? Math.min(FLY.length, this.jn + 1) : 1; this.jt = this.t; const f = this.f(FLY[this.jn - 1]), h = S.hero; S.snd.strike?.(f, .9, 1); S.snd.accord?.(.7, f); S.harm.b = 1; S.tune?.(.012); this.flash(FLY[this.jn - 1], this.hue(this.jn), 1.2); return 1.34 + .05 * this.jn; }

  // ---- the red thread is an instrument of six strings, side by side, and he runs on one of them. Nothing to hit and nothing to
  // miss: whatever is played is played. A and D go over to the next string, and going there plays it. Shift plays the one he is
  // on, and held it goes on picking through the chord by itself; X is all six, held it is a rhythm. W and S move the hand to the
  // next chord, where it stays; 1 to 6 choose one directly; Q and E cross two strings at once
  get riding() { const A = this.S.powers.a; return !!(A && A.id === 'thread' && A.ph === 1); }
  string() { this.nt = this.n0 = 1; this.lx = 0; this.hp = 1; this.wire = []; this.tune1 = []; this.tq = 9; this.ch = HOME; this.cht = 5; this.pt = 0; this.pi = 0; this.st = 0; this.si = 0; this.boost = 1; this.gl = [0, 0, 0, 0, 0, 0]; this.gh = null; }
  row() { return this.ch ?? HOME; }
  // the hand moves to another chord and stays there: its lowest string first, then the one he runs on
  hand(k, to) { const o = this.row(), n = to ?? (o + k + 6) % 6; this.ch = n; this.cht = 6; this.pluck(0, .55); if (n !== o) setTimeout(() => { if (this.riding) this.pluck(this.nt, .5); }, 70); this.sheet(); }
  sheet() { const e = this.hel ||= document.getElementById('hands'); if (!e) return; if (!e.children.length) HANDS.forEach(h => { const b = document.createElement('b'); b.textContent = h; e.append(b); }); [...e.children].forEach((b, i) => b.classList.toggle('on', i === this.row())); e.classList.toggle('show', this.riding && this.cht > 0); }
  // over to another string; it sounds as he lands on it
  fret(k, g = .62) { const o = this.nt ?? 1, n = clamp(o + k, 0, 5); if (n === o) { this.pluck(n, .35); return; } if (Math.abs(k) === 2) setTimeout(() => { if (this.riding) this.pluck((o + n) / 2, .34); }, 45); this.nt = n; this.hp = 0; this.hd = Math.sign(k); this.pluck(n, g); }
  pluck(n = this.nt ?? 1, g = .9) { const { S } = this, A = S.powers.a, r = this.row(), f = WIRE[r][n]; S.snd.pluck?.(f, g, (n - 2.5) * .22); if (!this.wire) this.string(); this.wire.push({ t: 0, n, a: g, f }); if (this.wire.length > 6) this.wire.shift(); this.gl[n] = Math.min(1.3, (this.gl[n] || 0) + .5 + .8 * g); this.gh = { t: 0, n, a: g, s: Math.random() < .5 ? -1 : 1 }; this.tune1.push(f); if (this.tune1.length > 9) this.tune1.shift(); this.tq = 0; S.harm.b = 1; S.tune?.(.0016); if (A) { this.boost = Math.min(1.9, (this.boost || 1) + .04); S.hero.kick = Math.max(S.hero.kick, 1.5 + 3 * g); } }
  strum(dn = 0, g = 1) { const o = dn ? 2 : 0; for (let i = o; i < 6; i++) setTimeout(() => { if (this.riding) this.pluck(dn ? 7 - i : i, (.52 + .05 * i) * g); }, (i - o) * (g < 1 ? 17 : 34)); }
  // every frame on the thread: gives back how much faster it goes for being played
  knots(A, I, rdt) { if (!this.wire) this.string(); const { S } = this; this.tq += rdt; const l = Math.abs(I.mx) > .45 ? Math.sign(I.mx) : 0; if (l) { if (l !== this.ld) { this.ld = l; this.lh = .30; this.fret(l); } else if ((this.lh -= rdt) < 0) { this.lh = .15; if (this.nt + l >= 0 && this.nt + l <= 5) this.fret(l, .5); } } else this.ld = 0;
    { const v = I.my > .5 ? 1 : I.my < -.5 ? -1 : 0; if (v) { if (v !== this.lv) { this.lv = v; this.vh = .55; this.hand(v); } else if ((this.vh -= rdt) < 0) { this.vh = .43; this.hand(v); } } else this.lv = 0; this.cht -= rdt; this.sheet(); }
    // held, a hand that knows the way goes on without him
    if (S.pickH) { this.pt += rdt; if (this.pt > .30) { while (this.pt > .30 + TICK) { this.pt -= TICK; const n = PICK[this.pi++ % 8]; this.pluck(n, this.pi % 4 === 1 ? .62 : .42); } } } else { this.pt = 0; this.pi = 0; }
    if (S.rubH) { this.st += rdt; while (this.st > TICK) { this.st -= TICK; const q = RUB[++this.si % 8]; if (q) this.strum(q === 2 ? 1 : 0, this.si % 8 === 0 ? 1 : .62); } } else { this.st = 0; this.si = 0; } for (let i = 0; i < 6; i++) this.gl[i] *= Math.exp(-2.6 * rdt); this.lx = damp(this.lx, this.nt - this.n0, 15, rdt); this.hp = Math.min(1, this.hp + rdt * 5.5); if (this.gh && (this.gh.t += rdt) > 1.6) this.gh = null;
    for (const w of this.wire) w.t += rdt; this.wire = this.wire.filter(w => w.t < 2.4);
    // a phrase, and then silence: those who are large enough to hear it sing it back, far below
    if (this.tq > 1.5 && this.tune1.length > 3) { this.answer(this.tune1.slice(-7).map(f => f > 160 ? f / 2 : f), .2, .55, 5200); this.tune1.length = 0; S.tune?.(.02); }
    const b0 = this.boost0 || 1; this.boost = Math.max(1, this.boost - rdt * .05); this.boost0 = damp(b0, this.boost, 5, rdt); return this.boost0; }
  // only the ghost of a string moves: how far it swings aside, x from 0 (his hand) to 1 (where it is tied)
  swing(x) { const w = this.gh; if (!w) return 0; const n = 2 + w.n * .5; return w.s * w.a * Math.exp(-w.t * 2.0) * Math.min(1, w.t * 16) * (Math.sin(Math.PI * n * x - w.t * 5) * .7 + .3 * Math.sin(Math.PI * 2 * n * x + w.t * 7)); }

  // ---- once a frame, after everything has moved
  update(rdt, I) { const { S } = this, h = S.hero; S.input = I; this.t += rdt; if (!this.riding && this.wire) { this.wire = null; this.boost0 = 1; S.pickH = S.rubH = 0; this.hel?.classList.remove('show'); } this.roads(rdt); this.flight(rdt); this.charge(rdt); if (this.et > 0 && (this.et -= rdt) <= 0) this.el.style.opacity = 0;
    for (const q of this.q) { q.t -= rdt; if (q.t <= 0) { S.snd.string?.(q.f, q.g, (q.i / Math.max(1, q.n - 1) - .5) * 1.2, 1); S.harm.b = Math.max(S.harm.b, .6); } } this.q = this.q.filter(q => q.t > 0);
    for (const f of this.fl) { f.t += rdt; const k = f.t / f.T; if (k < 1) this.sign(this.under(), 2.1 * HS, f.a, 2, (1 - k) ** 2 * .8 * f.k, f.c, (1 - k) ** 1.4 * .8 * f.k, 1 + .9 * (1 - (1 - k) ** 3)); } this.fl = this.fl.filter(f => f.t < f.T);
    const D = this.door; if (D) { D.t += rdt; const o = ss(0, .9, D.t) * (1 - ss(86, 90, D.t)); this.frame?.(D, o, rdt); if (D.t > 90) { this.door = null; if (this.D) this.D.visible = false; } else if (o > .5 && (() => { const a = D.l || h.pos, b = h.pos, ab = T1.copy(b).sub(a), c = V(D.p.x, D.p.y - HS, D.p.z), k = clamp(c.sub(a).dot(ab) / Math.max(1e-9, ab.lengthSq()), 0, 1), q = a.clone().addScaledVector(ab, k); (D.l ||= V(0, 0, 0)).copy(b); return q.distanceTo(T1.copy(D.p).addScaledVector(UP, -HS)) < 3.8 * HS; })()) { this.door = null; if (this.D) this.D.visible = false; S.worlds.enter(8); } }
    const n = this.n; this.m.visible = n > 0; this.m.geometry.instanceCount = n; if (n) for (const a of this.at) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } this.n = 0; }
}
