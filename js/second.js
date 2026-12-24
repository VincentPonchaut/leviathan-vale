// After the cairn he does not walk alone. A small light keeps beside him. It does not lead and it does not follow; when he plays, it
// plays something that goes with it, a little later and a little quieter. When he stands still for long it goes and looks at things.
import { V, HU, clamp, damp, ss } from './core.js';
import { line } from './warp.js';
import { SCALE } from './music.js';

const T0 = V(0, 0, 0), T1 = V(0, 0, 0);
export class Second {
  constructor(S, store) { this.S = S; this.store = store; this.on = !!store.get('second', 0); this.p = V(0, 0, 0); this.w = V(0, 0, 0); this.t = 0; this.idle = 0; this.k = 0; this.sung = 0; this.b = line(S.over, S.fx.ou, 8); this.b.m.visible = false; this.trail = [];
    // it hears whatever is played, and answers with the note that was missing
    const A = S.snd, wrap = (n, f, g = 1) => { const o = A[n]; if (!o) return; A[n] = (...a) => { const r = o.apply(A, a); this.hear(f(...a), g); return r; }; }; wrap('strike', f => f); wrap('pluck', f => f, .8); wrap('string', f => f, .7); }
  join() { if (this.on) return; this.on = true; this.store.set('second', 1); this.p.copy(this.S.hero.pos).y += HU(); this.k = 0; }
  hear(f, g) { if (!this.on || !f || this.S.afar?.k === 3) return; const n = performance.now(); if (n - this.sung < 260) return; this.sung = n; while (f < 220) f *= 2; let best = 0, bs = 1e9; for (const m of [1.5, 1.335, 1.189]) for (const q of SCALE) { const e = Math.abs(Math.log2(q / (f * m))) + (m === 1.189 ? .02 : 0) + (m === 1.335 ? .01 : 0); if (e < bs) { bs = e; best = q; } } this.S.snd.voice?.(best, this.S.snd.c?.currentTime + .17, .02, 1.5, .055 * g, 'sine', 1.7, .45, .004); this.s = 1; }
  update(rdt) { const { S } = this, h = S.hero, L = this.b; if (!this.on) return; this.t += rdt; const u = HU(), P = h.pos, sp = h.vel.length() * h.vk, cv = !!S.camera.cv; this.k = damp(this.k, cv ? 0 : 1, 3, rdt); this.s = Math.max(0, (this.s || 0) - rdt * 1.6); this.idle = sp < .3 ? this.idle + rdt : 0; const t = this.t, y = S.camera.yaw, c = Math.cos(y), s = Math.sin(y);
    const to = T0.set(P.x - c * 1.25 * u + s * .5 * u, P.y + 1.35 * u + .16 * u * Math.sin(t * 1.7), P.z + s * 1.25 * u + c * .5 * u); to.x += .3 * u * Math.sin(t * .9); to.z += .3 * u * Math.cos(t * 1.1);
    // something he has not seen yet, over there
    if (this.idle > 6 && !S.afar?.on && S.worlds.on < 0) { if (!this.see || this.seeT < t) { this.see = S.unseen?.(P) || null; this.seeT = t + 9; } if (this.see) { const d = T1.subVectors(this.see, P); d.y *= .4; const l = d.length() || 1, q = ss(6, 8, this.idle) * (.5 - .5 * Math.cos((this.idle - 6) * .9)); to.lerp(d.multiplyScalar(clamp(l, 0, 16 * u) / l).add(P).setY(P.y + 2.2 * u + clamp((this.see.y - P.y) * .02, -1, 3) * u), q); } } else this.see = null;
    const was = T1.copy(this.p); if (this.p.distanceToSquared(to) > 90000) this.p.copy(to); this.p.lerp(to, 1 - Math.exp(-(5 + sp * .02) * rdt)); this.w.lerp(was.sub(this.p), 1 - Math.exp(-10 * rdt)); L.m.visible = this.k > .02; L.uA.value.copy(this.p); L.uB.value.copy(this.p).addScaledVector(this.w, 3.2).add(T1.set(0, .004, 0)); const br = .75 + .25 * Math.sin(t * 2.6) + 1.2 * this.s; L.uK.value.set(.0065 * (1 + .6 * this.s), .0021 * (1 + .5 * this.s), 1.5 * br * this.k, .5); L.uCo.value.set(.8 + .6 * this.s, 1.6 + .5 * this.s, 2.9); L.uF.value.set(0, 0); }
}
