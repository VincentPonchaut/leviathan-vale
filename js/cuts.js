// What a great cut leaves behind: the ground gapes, the water stands apart, clouds hang open, trees lean and fall long
// after the blade is home. Every cut is one plane with an end; shaders and feet read the same few numbers. The world heals.
import * as THREE from 'three';
import { G, SEA, LAKE, R, HS, HU, V, clamp, lerp, ss } from './core.js';
import { H, wounds, kcGap } from './world.js';

const UP = V(0, 1, 0), NK = 6, T = V(0, 0, 0);
G.uWn = { value: 0 }; G.uWl = { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }; G.uWm = { value: [0, 1, 2, 3].map(() => new THREE.Vector4(1, 1, 0, 0)) };

export class Cuts {
  constructor(S) { this.S = S; this.L = wounds.L; this.n = 0; }
  // O: where from, D: the way, X: across, w0/w1: half its width at the start and at the end, W: half the gap it leaves in the
  // ground (0: only a mark), A: how deep, sp: speed of the cut, life: how long it stays open once it has opened
  add({ O, D, X, L, w0, w1, W = 0, A = 0, sp = 400, life = 60, mark = .01, kind = 0 }) {
    const N = V(0, 0, 0).crossVectors(D, X).normalize(); if (N.y < 0) N.negate(); const c = { O: O.clone(), D: D.clone(), X: X.clone(), N, nh: Math.hypot(N.x, N.z), L, w0, w1, W, A: A * (kind === 2 ? ss(.24, .50, Math.hypot(N.x, N.z)) : ss(.34, .66, Math.hypot(N.x, N.z))), sp, life, mark, kind, t: 0, to: -1, fo: -1, vo: kind === 2 ? Math.max(12000, L * 9) : kind ? Math.max(7000, L * 5) : Math.max(2400, L * 6), va: Math.max(120, L * .42) * (kind ? 9 : 1.15), ad: kind ? .62 : .34, ta: 0, fa: 0, cl: 0, e: Math.random() * 6.28 + 10 * kind, W0: W };
    while (this.L.length >= NK) { const q = this.L.find(q => !q.W0) || this.L[0]; this.L.splice(this.L.indexOf(q), 1); }
    if (W) { const big = this.L.filter(q => q.W0 && q.cl === 0); if (big.length > 3) { big[0].life = 0; } }
    this.L.push(c); wounds.n = this.L.length + wounds.T.length; return c; }
  // the guard clicks home: now the world learns of it
  open(c) { if (c.to < 0) { c.to = 0; if (c.W0) c.water = this.water(c); } }
  // everything closes
  clear() { for (const c of this.L) c.life = Math.min(c.life, Math.max(0, c.to)); }
  // where the plane meets a level of water: a straight line, as long as the cut is wide enough to reach it
  water(c) { const o = [], O = c.O, D = c.D, h = Math.hypot(D.x, D.z), done = {}, fat = c.kind ? 1 : 3.2;
    // first of all where he looks: the wall of the sea, or the water below him, opens along his line of sight
    if (h > .2) { const dx = D.x / h, dz = D.z / h, put = (lev, s, back) => { if (s > c.L * .9) return; const b = Math.min(back, 3000), x = O.x + dx * (s * h - b), z = O.z + dz * (s * h - b); let far = 0; for (let i = 0; i <= 40; i++) { const q = b + (c.L * .95 - s) * i / 40, X = x + dx * q, Z = z + dz * q; if (Math.hypot(X, Z) > R === (lev === SEA) && H(X, Z) < lev) far = q; } if (far < 20) return; o.push({ lev, x, z, dx, dz, L: far + c.L * .06, W: Math.max(c.W0 * fat * (lev === SEA ? 2.4 : 1), Math.min(9, s * .03)) + .15, k: .10 }); done[lev] = 1; };
      const r0 = Math.hypot(O.x, O.z); if (r0 < R - 2) { const A = D.x * D.x + D.z * D.z, B = O.x * D.x + O.z * D.z, C = r0 * r0 - R * R, s = (-B + Math.sqrt(Math.max(0, B * B - A * C))) / A, y = O.y + D.y * s; if (y < SEA + 30 && y > -60 && H(O.x + D.x * (s + 30), O.z + D.z * (s + 30)) < Math.min(y, SEA) + 40) put(SEA, s, 2800); else if (D.y < -.02) { const q = (LAKE - O.y) / D.y; if (q > 0 && q < s && H(O.x + D.x * q, O.z + D.z * q) < LAKE) put(LAKE, q, q * h); } else if (y >= SEA + 30 && D.y < -.01) { const q = (SEA - O.y) / D.y; if (q > s) put(SEA, q, q * h - s * h + 200); } } else if (O.y > SEA && D.y < -.004) { const q = (SEA - O.y) / D.y; if (q > 0 && Math.hypot(O.x + D.x * q, O.z + D.z * q) > R && H(O.x + D.x * q, O.z + D.z * q) < SEA) put(SEA, q, q * h); } else if (O.y <= SEA) put(SEA, 0, 0); }
    if (c.nh < .3) return o; const nx = c.N.x / c.nh, nz = c.N.z / c.nh; let dx = nz, dz = -nx; if (dx * c.D.x + dz * c.D.z < 0) { dx = -dx; dz = -dz; } for (const lev of [SEA, LAKE]) { if (done[lev]) continue; const a = c.N.y * (c.O.y - lev) / c.nh, far = Math.hypot(a, c.O.y - lev); let s0 = far > c.w0 ? c.L * (far - c.w0) / Math.max(1e-3, c.w1 - c.w0) : 0; if (s0 > c.L * .8) continue; const x0 = c.O.x + nx * a, z0 = c.O.z + nz * a, L = c.L * .95; if (c.D.y * c.D.y > .5) continue;
      // is there any of this water on the way?
      let any = 0, len = 0; for (let i = 0; i <= 40; i++) { const s = s0 + (L - s0) * i / 40, x = x0 + dx * s, z = z0 + dz * s, out = Math.hypot(x, z) > R; if (out === (lev === SEA) && H(x, z) < lev) { any++; len = s; } } if (any < 2) continue; o.push({ lev, x: x0 + dx * s0, z: z0 + dz * s0, dx, dz, L: Math.max(20, Math.min(L, len + L * .1) - s0) * 1.02, W: c.W0 * fat * (lev === SEA ? 1.15 : .9) + .15, k: .10 }); } return o; }
  update(dt, cam, P, held = 1) { const S = this.S; let live = false, deep = 0; for (const c of this.L.slice()) { c.t += dt; c.fr = c.t * c.sp; if (c.t > c.ad) { c.ta += dt * held; c.fa = c.ta * c.va; } if (c.to >= 0) { c.to += dt * held; c.fo = c.to * c.vo; if (c.fo < c.L * 1.3 + 200) live = true; if (c.to > c.life) { const was = c.cl; c.cl = Math.min(1, c.cl + dt / (c.W0 ? 3 : 1.5)); live = live || c.W0 > 0; if (was === 0 && c.W0) S.snd?.heal?.(c.W0); if (c.cl >= 1) { this.L.splice(this.L.indexOf(c), 1); live = true; } } } else if (c.t > 6 && held === 1) this.open(c); if (c.A) deep = Math.max(deep, c.A * 1.4); }
    wounds.n = this.L.length + wounds.T.length; wounds.deep = deep; if (live && deep) S.meadow?.stale();
    const u = ['kcO', 'kcD', 'kcX', 'kcN', 'kcP', 'kcQ'].map(n => G[n].value); G.kcn.value = this.L.length; let w = 0; this.L.forEach((c, i) => { u[0][i].set(c.O.x, c.O.y, c.O.z, c.L); u[1][i].set(c.D.x, c.D.y, c.D.z, c.w0); u[2][i].set(c.X.x, c.X.y, c.X.z, c.w1); u[3][i].set(c.N.x, c.N.y, c.N.z, c.W); u[4][i].set(c.A, c.fo, c.fr, c.cl); u[5][i].set(c.vo, c.sp, c.mark, c.e); { const E = G.kcE.value[i]; E.set(c.O.x - cam.x, c.O.y - cam.y, c.O.z - cam.z, c.fa); }
    });
    // the newest openings first: there is room for four
    for (let i = this.L.length - 1; i >= 0; i--) { const c = this.L[i]; for (const q of c.water || []) { q.w = q.W * (c.kind === 2 ? ss(0, .25, c.to) : ss(0, .45, c.to)) * (1 - ss(c.life - 3.2, c.life + .4, c.to)); if (q.w > .02 && w < 4) { G.uWl.value[w].set(q.x, q.z, q.dx, q.dz); G.uWm.value[w].set(q.w, q.L, q.k, q.lev); w++; } this.foam(q, c, dt); } } G.uWn.value = this.n0 = w; }
  // spray where the walls of water stand, and when they come together again
  foam(q, c, dt) { const S = this.S; if (!S.spl || q.w < .02 && !q.shut) return; const e = c.to; if (e < 1.4 || e > c.life - 2.4 && e < c.life + .5) { q.f = (q.f || 0) - dt; if (q.f < 0) { q.f = .07; const s = Math.random() ** 1.5 * Math.min(q.L, 260), sg = Math.random() < .5 ? -1 : 1; S.spl.add(T.set(q.x + q.dx * s - q.dz * sg * q.w, q.lev, q.z + q.dz * s + q.dx * sg * q.w), .4 + 1.6 * Math.min(3, q.W)); q.shut = 1; } } if (e > c.life + .5) q.shut = 0; }
  // no water here for now
  dry(p, lev) { for (const c of this.L) for (const q of c.water || []) { if (q.lev !== lev || !(q.w > .02) || p.y > lev + 1) continue; const a = p.x - q.x, b = p.z - q.z, s = a * q.dx + b * q.dz; if (s < 0 || s > q.L) continue; const g = Math.min(q.w * (1 - s / q.L), s * .07) - (lev - p.y) * q.k; if (Math.abs(b * q.dx - a * q.dz) < g) return true; } return false; }
  // has this tree gone over?
  felled(x, y, z, s) { for (const c of this.L) { const h = kcFell(c, x, y, z, s); if (h) return h; } return 0; } }
// the same rule as in the trees' shader
export function kcFell(c, x, y, z, s) { if (c.to < 0) return 0; const a = x - c.O.x, b = y - c.O.y, d = z - c.O.z, s0 = a * c.D.x + b * c.D.y + d * c.D.z; if (s0 < 0 || s0 > c.L || s0 > c.fo) return 0; const u = (a * c.X.x + b * c.X.y + d * c.X.z) / (c.w0 + (c.w1 - c.w0) * s0 / c.L); if (Math.abs(u) > 1) return 0; const e = a * c.N.x + b * c.N.y + d * c.N.z, h = -e / Math.max(c.N.y, 1e-3); if (c.N.y > .02 && h > s * .03 && h < s * .88) return 1; return c.W > 0 && Math.abs(e) / Math.max(c.nh, .3) < kcGap(c, s0) * 1.9 + .25 * Math.min(1, c.W) ? 2 : 0; }
