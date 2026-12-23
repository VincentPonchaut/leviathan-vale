// Taken from "Atoll: Outer reef" by Gianfranco Barone (https://github.com/gianfrancobarone/atoll-outer-reef), a fork of
// "Abyssal Garden" by Maksymilian Dendura (Noniv). MIT licence, see licenses/atoll-outer-reef.txt.
// The spinner dolphin (shape, strokes and leaps), the sardine and the crystal jelly, as they are there; only the wrapping is new.
const { sin, cos, tan, atan2, sqrt, abs, pow, max, min, hypot, PI } = Math, TAU = Math.PI * 2;
// the little mesh builder their shapes are written for
export class Mesh { constructor() { this.p = []; this.i = []; this.aux = []; } v(x, y, z, a = 1) { this.p.push(x, y, z); this.aux.push(a); return this.p.length / 3 - 1; } tri(a, b, c) { this.i.push(a, b, c); } quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  build() { const n = this.p.length / 3, N = new Float32Array(n * 3), P = this.p, I = this.i; for (let k = 0; k < I.length; k += 3) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } } for (let k = 0; k < n; k++) { const l = hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1; N[k * 3] /= l; N[k * 3 + 1] /= l; N[k * 3 + 2] /= l; } this.n = N; return this; } }

export const DLK = {
  eye: { t: 0.865, s: 0.05, r: 0.0066 },
  H: [[.05, .007], [.08, .0095], [.11, .013], [.16, .022], [.21, .032], [.26, .043], [.31, .052], [.36, .061], [.41, .067], [.46, .074],
    [.51, .080], [.565, .085], [.615, .085], [.665, .079], [.715, .072], [.77, .065], [.82, .054], [.87, .039], [.89, .032], [.905, .025], [.92, .0185],
    [.94, .0138], [.96, .0115], [.98, .0085], [.995, .005]],
  C: [[.05, -.031], [.11, -.029], [.16, -.021], [.21, -.014], [.26, -.009], [.31, -.005], [.36, .001], [.41, .007], [.46, .012], [.51, .014],
    [.565, .013], [.615, .011], [.665, .007], [.715, .002], [.77, -.002], [.82, -.005], [.87, -.010], [.92, -.017], [.96, -.021], [1, -.024]],
  W: [[.05, .0055], [.08, .008], [.11, .0115], [.14, .0165], [.17, .0225], [.23, .0325], [.32, .044], [.41, .052], [.50, .060], [.59, .0645],
    [.68, .0645], [.77, .058], [.815, .0535], [.86, .0465], [.885, .039], [.903, .029], [.92, .0175], [.937, .0122], [.96, .0098], [.98, .0075], [.995, .0045]],
  dorsal: { le: 0.615, te: 0.493, apex: 0.512, h: 0.09 },
  flipper: { t: 0.8, s: -0.42, dir: [-0.84, -0.46, 0.29], len: 0.152 },
  fluke: { span: 0.122, dt: 0 },
  // the mouth line: its height in the section (-1 belly .. +1 back) at the beak's tip (at t1) and at the gape's corner (t0
  // and behind); crease: how deep the groove between the jaws is cut, full: how much fuller the lower jaw is (of the width)
  mouth: { tip: -0.08, corner: -0.32, t0: 0.885, t1: 0.995, crease: 0.1, full: 0.03 },
};
export function buildSpinnerDolphin(M, low, D = DLK) {
  const m = new M();
  const { sin, cos, sqrt, abs, exp, pow, PI, max, min } = Math;
  const TAU = PI * 2, sgn = Math.sign;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const P = i => [m.p[3 * i], m.p[3 * i + 1], m.p[3 * i + 2]];
  const triN = (a, b, c) => { const A = P(a); return crs(sub(P(b), A), sub(P(c), A)); };
  const skin = (R, wrap, pi, pj, dir) => {
    const n = R[0].length, a = R[pi][pj], b = R[pi + 1][pj], c = R[pi + 1][(pj + 1) % n];
    const flip = dot(triN(a, b, c), dir) < 0;
    for (let i = 0; i < R.length - 1; i++)
      for (let j = 0; j < (wrap ? n : n - 1); j++) {
        const A = R[i][j], B = R[i + 1][j], C = R[i + 1][(j + 1) % n], D = R[i][(j + 1) % n];
        flip ? m.quad(A, D, C, B) : m.quad(A, B, C, D);
      }
  };
  const fan = (ctr, ring, dir) => {
    const n = ring.length, flip = dot(triN(ctr, ring[0], ring[1]), dir) < 0;
    for (let j = 0; j < n; j++) flip ? m.tri(ctr, ring[(j + 1) % n], ring[j]) : m.tri(ctr, ring[j], ring[(j + 1) % n]);
  };
  const cr = (K, x) => { // monotone cubic (Fritsch-Carlson) through [x, value] keys: smooth, never overshoots (no bumps)
    const n = K.length;
    if (x <= K[0][0]) return K[0][1];
    if (x >= K[n - 1][0]) return K[n - 1][1];
    let i = 0; while (x > K[i + 1][0]) i++;
    const sl = j => (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]);
    const tan = j => {
      if (j === 0) return sl(0);
      if (j === n - 1) return sl(n - 2);
      const a = sl(j - 1), b = sl(j);
      if (a * b <= 0) return 0;
      const wa = 2 * (K[j + 1][0] - K[j][0]) + (K[j][0] - K[j - 1][0]), wb = (K[j + 1][0] - K[j][0]) + 2 * (K[j][0] - K[j - 1][0]);
      return (wa + wb) / (wa / a + wb / b);
    };
    const h = K[i + 1][0] - K[i][0], t = (x - K[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * K[i][1] + (t3 - 2 * t2 + t) * h * tan(i) + (-2 * t3 + 3 * t2) * K[i + 1][1] + (t3 - t2) * h * tan(i + 1);
  };

  // ---------------- body profile, keyed on t = x + 0.5 (0 fluke tips, 1 beak tip) ----------------
  // half height H, centre line C (the beak sits low), half width W
  const srt = (L) => L.slice().sort((a, b) => a[0] - b[0]);
  const H = srt(D.H), C = srt(D.C), W = srt(D.W);
  const T0 = 0.045, T1 = 1.0;
  // mouth: the crease between the jaws runs from the beak tip back to the gape just below/behind the eye
  const MO = D.mouth, mouthS = t => mix(MO.tip, MO.corner, sst(MO.t1, MO.t0, t)); // section height (-1 belly .. +1 back) of the mouth line
  const prof = t => {
    let h = cr(H, t), c = cr(C, t), w = cr(W, t), k = 1;
    if (t > 0.985) k = sqrt(max(0, 1 - ((t - 0.985) / (T1 - 0.985)) ** 2));
    if (t < 0.07) k = sqrt(max(0, 1 - ((t - 0.07) / (T0 - 0.07)) ** 2));
    return [h * k, c, w * k];
  };
  // cross-section exponents: keeled tail stock (pointed top and bottom), full round belly, round head
  const eTop = t => mix(1.45, 2.05, sst(0.18, 0.4, t));
  const eBot = t => mix(1.5, 2.25, sst(0.2, 0.45, t)) - 0.15 * sst(0.85, 0.95, t);
  const surf = (t, th) => {
    const [h, c, w] = prof(t), cs = cos(th), s = sin(th), e = s > 0 ? eTop(t) : eBot(t);
    let z = w * sgn(cs) * pow(abs(cs), 2 / e);
    const sy = sgn(s) * pow(abs(s), 2 / e);
    let y = c + h * sy;
    // mouth crease: a fine groove between the jaws along the beak, the lower jaw a touch fuller
    const wm = sst(MO.t0 - 0.005, MO.t0 + 0.015, t) * sst(0.999, 0.99, t);
    if (wm > 0) {
      const d = (sy - mouthS(t)) * h, g = exp(-((d / 0.0016) ** 2)), lower = sst(0.001, -0.001, d);
      z *= 1 - wm * (MO.crease * g - MO.full * lower);
    }
    { // eye socket: a soft bulge around the eye
      const dt = (t - D.eye.t) / (0.011 * D.eye.r / 0.0066), dy = (sy - D.eye.s) / 0.22, g = exp(-(dt * dt + dy * dy));
      z *= 1 + 0.06 * g;
    }
    return [t - 0.5, y, z];
  };

  // ---------------- body loft ----------------
  const NR = low ? 96 : 190, NS = low ? 32 : 56, rings = [];
  for (let i = 0; i < NR; i++) {
    const u = (i + 0.5) / NR, t = T0 + (T1 - T0) * (0.5 - 0.5 * cos(PI * u));
    const r = [];
    for (let j = 0; j < NS; j++) r.push(m.v(...surf(t, (j / NS) * TAU), 1));
    rings.push(r);
  }
  skin(rings, true, NR >> 1, NS >> 2, [0, 1, 0]);
  fan(m.v(T0 - 0.5, prof(T0)[1], 0, 1), rings[0], [-1, 0, 0]);
  fan(m.v(T1 - 0.5 + 0.0005, prof(T1)[1], 0, 1), rings[NR - 1], [1, 0, 0]);

  const surfN = (t, th) => {
    const p = surf(t, th), a = sub(surf(t + 1e-4, th), surf(t - 1e-4, th)), b = sub(surf(t, th + 1e-3), surf(t, th - 1e-3));
    let n = nrm(crs(a, b));
    if (dot(n, sub(p, [t - 0.5, prof(t)[1], 0])) < 0) n = n.map(v => -v);
    return [p, n];
  };
  // body surface point in the same cross-section and direction from the axis as p, + its normal
  const onBody = p => {
    const t = p[0] + 0.5, [h, c, w] = prof(t), zc = p[2] / w, ys = (p[1] - c) / h;
    const e = ys > 0 ? eTop(t) : eBot(t);
    return surfN(t, Math.atan2(sgn(ys) * pow(abs(ys), e / 2), sgn(zc) * pow(abs(zc), e / 2)));
  };
  const thetaAtS = (t, sy, side) => { // angle of the section point at height sy (-1..1) on side +1/-1
    const e = sy > 0 ? eTop(t) : eBot(t), s = sgn(sy) * pow(abs(sy), e / 2), th = Math.asin(clamp(s, -1, 1));
    return side > 0 ? th : PI - th;
  };
  const NB = new Map(); // vertex index -> [body normal, blend weight]

  // ---------------- generic wing (flippers, flukes, dorsal fin) ----------------
  // f(u) -> {o: chord-centre point, c: unit chord dir towards the leading edge, t: unit thickness dir, le, te, th}
  // uf > 0: the part u < uf is a fillet that bends onto the body surface (flush root, blended normals).
  const wing = (nu, nv, f, apex, aux, uf = 0) => {
    const R = [], ax = typeof aux == 'function' ? aux : () => aux;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, F = f(u), ring = [], w = uf ? sst(0, uf, u) : 1;
      for (let j = 0; j < nv; j++) {
        const q = (j / nv) * TAU, X = cos(q), Y = sin(q);
        const al = X > 0 ? X * F.le : X * F.te, tk = Y * F.th * (X > 0 ? pow(1 - pow(X, 6), 0.5) * 0.3 + 0.7 * sqrt(1 - X * X) : pow(1 + X, 0.8));
        let p = [F.o[0] + F.c[0] * al + F.t[0] * tk, F.o[1] + F.c[1] * al + F.t[1] * tk, F.o[2] + F.c[2] * al + F.t[2] * tk];
        let nb = null;
        if (w < 1) {
          const [pb, n] = onBody(p);
          const off = mix(-0.0004, 0.0005, sst(0, 0.3 * uf, u));
          p = [0, 1, 2].map(k => mix(pb[k] + n[k] * off, p[k], w));
          nb = [n, 1 - sst(0, uf * 0.9, u)];
        }
        const id = m.v(p[0], p[1], p[2], ax(u));
        if (nb) NB.set(id, nb);
        ring.push(id);
      }
      R.push(ring);
    }
    skin(R, true, nu >> 1, nv >> 2, f(0.5).t);
    fan(m.v(apex[0], apex[1], apex[2], ax(1)), R[nu], sub(apex, f(0.92).o));
  };

  // dorsal fin: tall, nearly upright triangle; leading edge sweeps back to the apex, trailing edge slightly concave
  {
    const tLE = D.dorsal.le, tTE = D.dorsal.te, tAp = D.dorsal.apex, HT = D.dorsal.h;
    const back = t => { const [h, c] = prof(t); return c + h; };
    const f = u => {
      const uu = u * 0.985;
      const le = mix(tLE, tAp + 0.004, pow(uu, 1.2));                        // leading edge t, slightly convex
      const te = mix(tTE, tAp - 0.002, uu) + 0.016 * sin(PI * pow(uu, 0.8)) * (1 - 0.3 * uu); // trailing edge t, concave (hollowed forward)
      const y = mix(back((le + te) / 2) - 0.006, back(0.55) + HT, uu);
      const mid = (le + te) / 2;
      return { o: [mid - 0.5, y, 0], c: [1, 0, 0], t: [0, 0, 1], le: (le - te) / 2, te: (le - te) / 2, th: mix(0.0135, 0.0022, pow(uu, 0.75)) };
    };
    wing(low ? 14 : 24, low ? 10 : 16, f, [tAp - 0.5 + 0.001, prof(0.55)[1] + prof(0.55)[0] + HT + 0.002, 0], 0.75, 0.22);
  }

  // flippers: from the lower flank just behind and below the eye, swept back, down and a little out;
  // curved leading edge, pointed-round tip, dark (colour in the shader)
  const FLIP = { t: D.flipper.t, s: D.flipper.s, dir: nrm(D.flipper.dir), L: D.flipper.len };
  for (const sd of [1, -1]) {
    const S0 = surf(FLIP.t, thetaAtS(FLIP.t, FLIP.s, 1));
    const root = [S0[0], S0[1], S0[2] * sd], dir = [FLIP.dir[0], FLIP.dir[1], FLIP.dir[2] * sd], L = FLIP.L;
    const spine = u => [root[0] + dir[0] * u * L - 0.03 * u * u, root[1] + dir[1] * u * L - 0.01 * u * u, root[2] + dir[2] * u * L];
    const f = u => {
      u *= 0.985;
      const o = spine(u), tg = nrm(sub(spine(u + 0.01), spine(u - 0.01)));
      const c = nrm(sub([1, 0, 0.0], tg.map(v => v * tg[0])));
      let t = nrm(crs(tg, c)); if (t[1] < 0) t = t.map(v => -v);
      // slender, curved, pointed: widest a third of the way out, the tip swept back
      const tipK = u > 0.6 ? sqrt(max(0, 1 - ((u - 0.6) / 0.39) ** 2)) : 1;   // elliptical end: a rounded tip
      const ch = (0.034 + 0.010 * sin(PI * min(u / 0.6, 1)) - 0.005 * sst(0.1, 0.0, u)) * tipK;
      return { o, c, t, le: ch * (0.4 + 0.15 * u), te: ch * (0.6 - 0.15 * u), th: (0.0055 * pow(1 - 0.85 * u, 1.6) + 0.0007) * (0.5 + 0.5 * sqrt(tipK)) };   // half as thick, thinning steadily from the root to the tip
    };
    const e = spine(1);
    wing(low ? 26 : 44, low ? 12 : 20, f, [e[0] - 0.003, e[1] - 0.001, e[2]], u => 0.4 + 0.2 * sst(0.04, 0.17, u), 0.13);
    if (sd > 0) buildSpinnerDolphin.flipRoot = root, buildSpinnerDolphin.flipHinge = spine(0.11), buildSpinnerDolphin.flipDir = dir;
  }

  // flukes: swept, pointed tips, concave trailing edge with a small median notch
  const SPAN = D.fluke.span, FDT = D.fluke.dt;
  const tLE = s => FDT + 0.105 - 0.083 * pow(s, 1.25);
  const tTE = s => FDT + 0.046 - 0.038 * pow(s, 1.7) + 0.006 * exp(-((s / 0.05) ** 2));
  for (const sd of [1, -1]) {
    const f = s => {
      s *= 0.99;
      const tl = tLE(s), tt = tTE(s), to = tl - 0.38 * (tl - tt), c = prof(0.07)[1];
      return { o: [to - 0.5, c + 0.004 * s * s, sd * s * SPAN], c: [1, 0, 0], t: [0, 1, 0], le: tl - to, te: to - tt, th: 0.0085 * pow(1 - s, 0.85) + 0.0012 };
    };
    wing(low ? 22 : 36, low ? 10 : 14, f, [(tLE(1) + tTE(1)) / 2 - 0.5 - 0.004, prof(0.07)[1] + 0.004, sd * SPAN * 1.006], 0.25);
  }

  const build = m.build;
  m.build = function (t) { // blend fin-root normals into the body's, so fins and body read as one surface
    let k = 0;
    return build.call(this, (x, y, z, nx, ny, nz) => {
      let r = t ? t(x, y, z, nx, ny, nz) : [nx, ny, nz];
      const b = NB.get(k++);
      if (b) { const l = Math.hypot(r[0], r[1], r[2]) || 1; r = [0, 1, 2].map(i => mix(r[i] / l, b[0][i], b[1])); }
      return r;
    });
  };
  return m;
}
/* ==== END SPINNER DOLPHIN GEOMETRY (JS) ==== */

export const DLP = (() => {
  const { sin, cos, atan2, sqrt, PI, min, max, abs, hypot } = Math;
  const G = 9.81, TAU = PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  // stroke rate: about one beat per 0.85 body lengths travelled, never slower than ~0.55 beats/s
  const beat = (speed, L = 2) => TAU * max(0.55, abs(speed) / (0.85 * L));
  const amp = (speed, L = 2) => clamp(0.28 + 0.42 * abs(speed) / L, 0.28, 1.25);
  // cubic Hermite segment between two states (p, v) over duration T
  const herm = (p0, v0, p1, v1, T) => s => {
    const u = clamp(s / T, 0, 1), u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    const d00 = 6 * u2 - 6 * u, d10 = 3 * u2 - 4 * u + 1, d01 = -6 * u2 + 6 * u, d11 = 3 * u2 - 2 * u;
    return {
      p: [h00 * p0[0] + h10 * T * v0[0] + h01 * p1[0] + h11 * T * v1[0], h00 * p0[1] + h10 * T * v0[1] + h01 * p1[1] + h11 * T * v1[1]],
      v: [(d00 * p0[0] + d10 * T * v0[0] + d01 * p1[0] + d11 * T * v1[0]) / T, (d00 * p0[1] + d10 * T * v0[1] + d01 * p1[1] + d11 * T * v1[1]) / T],
    };
  };
  const ang = v => atan2(v[1], v[0]);
  // unwrap b towards a (so pitch blends take the short way)
  const near = (a, b) => b + TAU * Math.round((a - b) / TAU);
  // 0..1 ramp whose rate rises over the first a, is constant, and falls over the last b (spin up / spin down)
  const trap = (u, a, b) => {
    u = clamp(u, 0, 1); const area = 1 - a / 2 - b / 2;
    const v = u < a ? u * u / (2 * a) : u < 1 - b ? a / 2 + (u - a) : a / 2 + (1 - a - b) + (b / 2 - (1 - u) * (1 - u) / (2 * b));
    return v / area;
  };

  function jump(type, o = {}) {
    const L = o.L || 2, D = max(0.8, o.depth || 2.5), vs = o.speed || 3;
    const vk = o.vk || 1; // (the game: each leap a little stronger or weaker, its height 15% either way)
    const P = {
      arc: { v0: vk * 7.2, a: 0.72, spins: 0 },
      porpoise: { v0: vk * 6.2, a: 0.46, spins: 0 },
      spin: { v0: vk * 8.0, a: 1.0, spins: clamp(o.spins == null ? 4 : o.spins, 1, 7) },
      flip: { v0: vk * 7.6, a: 0.95, spins: 0 },
    }[type];
    if (!P) throw new Error('DLP.jump: unknown type ' + type);
    const hops = type === 'porpoise' ? clamp(o.hops || 3, 1, 6) : 1;
    const ex = [P.v0 * cos(P.a), P.v0 * sin(P.a)];
    const Tair = 2 * ex[1] / G;
    const segs = []; let t = 0, x = 0;
    const add = (kind, T, f, extra = {}) => { segs.push({ kind, t0: t, T, f, ...extra }); t += T; };
    // 1. approach: from level swimming at depth D, accelerate up to the exit point
    {
      const xe = D / Math.tan(P.a) * 1.25 + 0.8 * L;
      const len = hypot(xe, D) * 1.12, T = len / ((vs + P.v0) / 2);
      add('up', T, herm([0, -D], [vs, 0], [xe, 0], ex, T)); x = xe;
    }
    for (let k = 0; k < hops; k++) {
      // 2. air: ballistic
      const x0 = x;
      add('air', Tair, s => ({ p: [x0 + ex[0] * s, ex[1] * s - 0.5 * G * s * s], v: [ex[0], ex[1] - G * s] }));
      x += ex[0] * Tair;
      if (k < hops - 1) { // porpoise: short shallow dip to the next leap
        const T = 0.75, x1 = x, d = 0.75;
        const mid = [x1 + ex[0] * T * 0.5, -d];
        const A = herm([x1, 0], [ex[0], -ex[1]], mid, [ex[0] * 1.05, 0], T / 2), B = herm(mid, [ex[0] * 1.05, 0], [x1 + ex[0] * T, 0], ex, T / 2);
        add('dip', T, s => (s < T / 2 ? A(s) : B(s - T / 2)));
        x += ex[0] * T;
      }
    }
    // 3. re-entry and recovery: glide down and level out at depth D, back to swimming speed
    {
      // (the game: the water brakes it, its speed falling exponentially from the entry speed to its swimming speed, time
      // constant tq: 0.45 s head first, 0.2 s on its side after a spin, 0.18 s on its back after a tail-over-head; it
      // goes about the vertical entry speed x tq deep, then eases to its depth without plunging below it)
      const ent = [ex[0], -ex[1]], T = 1.4 + 0.25 * D + (type === 'flip' ? 0.6 : 0) + (type === 'spin' ? 0.4 : 0);
      const tq = { arc: 0.45, porpoise: 0.45, spin: 0.2, flip: 0.18 }[type], x0 = x, E0 = Math.exp(-T / tq);
      const xe = x0 + vs * T + (ent[0] - vs) * tq * (1 - E0);
      add('down', T, (s) => {
        const e = Math.exp(-s / tq), u = clamp(s / T, 0, 1), w = u * u * (3 - 2 * u), wd = 6 * u * (1 - u) / T, yb = ent[1] * tq * (1 - e);
        return { p: [x0 + vs * s + (ent[0] - vs) * tq * (1 - e), yb * (1 - w) - D * w], v: [vs + (ent[0] - vs) * e, ent[1] * e * (1 - w) - yb * wd - D * wd] };
      });
      x = xe;
    }
    const dur = t, dist = x;
    const airT0 = segs.find(s => s.kind === 'air').t0, airT1 = segs.filter(s => s.kind === 'air').pop();
    const lastAirEnd = airT1.t0 + airT1.T;
    const upSeg = segs[0], downSeg = segs[segs.length - 1];

    function pose(time) {
      const tt = clamp(time, 0, dur);
      let sg = segs[0];
      for (const s of segs) if (tt >= s.t0) sg = s;
      const s = tt - sg.t0, st = sg.f(s);
      let pitch = ang(st.v), roll = 0, kv = 0, a = amp(vs, L), rate = beat(vs, L);
      const air = sg.kind === 'air';
      const u = s / sg.T;
      if (sg.kind === 'up') { a = mix(amp(vs, L), 1.3, sst(0, 0.5, u)) * (1 - 0.6 * sst(0.85, 1, u)); rate = beat(mix(vs, P.v0 * 1.15, sst(0, 0.6, u)), L); kv = -0.25 * sst(0.7, 1, u); }
      if (air) { a = 0.12 * (1 - u); rate = beat(P.v0, L) * 0.6; kv = -0.55 * (G * L / (ex[0] * ex[0])) * (type === 'spin' ? 0.4 : 1); }
      if (sg.kind === 'dip') { a = 0.9; rate = beat(P.v0, L); kv = 0.15 * sin(PI * u); }
      if (sg.kind === 'down') { a = mix(0.15, amp(vs, L), sst(0.35, 0.9, u)); rate = beat(hypot(st.v[0], st.v[1]), L); kv = 0.3 * sin(PI * u) * (1 - u); } // (the beat follows its braked speed)
      // spinning leap: spin starts underwater just before the exit, most turns in the air, the last bit after landing;
      // the body does not follow the arc all the way down, so it lands flat-ish on its side (the big splash)
      if (type === 'spin') {
        const tS = airT0 - 0.35, tE = lastAirEnd + 0.3;
        roll = P.spins * TAU * trap((tt - tS) / (tE - tS), 0.12, 0.12);
        if (air) pitch = P.a + (ang(st.v) - P.a) * 0.55;
        if (sg.kind === 'down') pitch = mix(P.a - 2 * P.a * 0.55, ang(st.v), sst(0, 0.45, u));
      }
      // tail-over-head: a forward somersault — the flukes swing over the head, the body curls (belly inside)
      if (type === 'flip') {
        if (air) { pitch = P.a - (PI + P.a - 0.35) * sst(0.05, 0.95, u); kv = -2.4 * sin(PI * u) * (0.6 + 0.4 * u); }
        if (sg.kind === 'down') {
          const p0 = -PI + 0.35, p1 = near(-TAU, ang(st.v) - TAU);
          pitch = mix(p0, p1, sst(0, 0.55, u)); kv = -1.2 * (1 - sst(0, 0.5, u));
        }
      }
      // never exactly vertical (keeps the shader's frame stable when a flip passes through vertical)
      const cp = cos(pitch);
      if (abs(cp) < 0.05) pitch = near(pitch, atan2((sin(pitch) >= 0 ? 1 : -1) * 0.99875, (cp >= 0 ? 1 : -1) * 0.05));
      return { x: st.p[0], y: st.p[1], pitch, roll, kv, amp: a, rate, air, phase: sg.kind };
    }
    return { type, dur, dist, pose, exitT: airT0, entryT: lastAirEnd, height: ex[1] * ex[1] / (2 * G), airTime: Tair };
  }
  // jump pose -> world position, forward vector and roll; start = [x,y,z] where the jump began, heading = [hx, hz] unit
  function place(p, start, heading) {
    const h = heading, c = cos(p.pitch), s = sin(p.pitch);
    const pos = [start[0] + h[0] * p.x, p.y, start[2] + h[1] * p.x];
    const fwd = [h[0] * c, s, h[1] * c];
    const roll = p.roll + (c < 0 ? PI : 0); // past vertical the shader's frame flips: compensate
    return { pos, fwd, roll };
  }
  // write one instance (12 floats) at slot i of a Float32Array — the layout vsDolphin reads
  // seed (0..1, optional): each dolphin's own skin (greys, cape line, grime, scars). Keep it fixed per dolphin.
  // It rides in the sub-millimetre part of the length (length is rounded to whole millimetres).
  function pack(arr, i, pos, fwd, roll, ph, a, kv, kh, L, seed = 0) {
    const o = i * 12;
    arr[o] = pos[0]; arr[o + 1] = pos[1]; arr[o + 2] = pos[2]; arr[o + 3] = L > 0 ? Math.round(L * 1000) / 1000 + clamp(seed, 0, 1) * 0.0009 : 0;
    arr[o + 4] = fwd[0]; arr[o + 5] = fwd[1]; arr[o + 6] = fwd[2]; arr[o + 7] = roll;
    arr[o + 8] = ph % (TAU * 64); arr[o + 9] = a; arr[o + 10] = kv; arr[o + 11] = kh;
  }
  return { beat, amp, jump, place, pack, MAX: 24 };
})();
/* ==== END SPINNER DOLPHIN ANIMATION (JS) ==== */

const SDK = {
  body: [[0.5, 0, 0.0068, 0.0085], [0.3, 0, 0.0884, 0.0425], [0.05, 0, 0.1156, 0.0553], [-0.22, 0, 0.0612, 0.0255], [-0.34, 0, 0.0238, 0.0102]],
  tail: { root: -0.33, up: [-0.56, 0.136], lo: [-0.56, -0.136], fork: -0.47 },
};
export function meshSardine(S = SDK) {
  const m = new Mesh(), B = S.body.slice().sort((a, b) => b[0] - a[0]), rings = [], N = 8;
  for (const [x, yc, h, w] of B) { const r = []; for (let k = 0; k < N; k++) { const a = k / N * TAU; r.push(m.v(x, yc + sin(a) * h, cos(a) * w)); } rings.push(r); }
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < N; k++) { const k2 = (k + 1) % N; m.quad(rings[i][k], rings[i + 1][k], rings[i + 1][k2], rings[i][k2]); }
  const T = S.tail, yr = B[B.length - 1][1], a = m.v(T.root, yr, 0), b = m.v(T.up[0], T.up[1], 0), c = m.v(T.fork, yr, 0), d = m.v(T.lo[0], T.lo[1], 0);
  m.tri(a, b, c); m.tri(a, c, d);
  return m;
}

export function buildCrystalJelly(M, low) {
  const m = new M();
  const { sin, cos, sqrt, abs, pow, PI, max, min } = Math;
  const TAU = PI * 2;
  const mix = (a, b, t) => a + (b - a) * t;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const P = i => [m.p[3 * i], m.p[3 * i + 1], m.p[3 * i + 2]];
  const triN = (a, b, c) => { const A = P(a); return crs(sub(P(b), A), sub(P(c), A)); };
  let seed = 4242;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const skin = (R, wrap, pi, pj, dir) => {
    const n = R[0].length, a = R[pi][pj], b = R[pi + 1][pj], c = R[pi + 1][(pj + 1) % n];
    const flip = dot(triN(a, b, c), dir) < 0;
    for (let i = 0; i < R.length - 1; i++)
      for (let j = 0; j < (wrap ? n : n - 1); j++) {
        const A = R[i][j], B = R[i + 1][j], C = R[i + 1][(j + 1) % n], D = R[i][(j + 1) % n];
        flip ? m.quad(A, D, C, B) : m.quad(A, B, C, D);
      }
  };
  const fan = (ctr, ring, dir) => {
    const n = ring.length, flip = dot(triN(ctr, ring[0], ring[1]), dir) < 0;
    for (let j = 0; j < n; j++) flip ? m.tri(ctr, ring[(j + 1) % n], ring[j]) : m.tri(ctr, ring[j], ring[(j + 1) % n]);
  };
  // surface of revolution of a profile [[r, y, aux], ...] around the y axis
  const SEG = low ? 40 : 72;
  const revolve = (prof, probeI, probeDir, rOf) => {
    const R = prof.map(([r, y, a]) => Array.from({ length: SEG }, (_, j) => {
      const q = (j / SEG) * TAU, rr = rOf ? rOf(r, y, q) : r;
      return m.v(rr * cos(q), y, rr * sin(q), a);
    }));
    skin(R, true, probeI, 0, probeDir(prof[probeI]));
    return R;
  };

  // ---------------- the bell: a saucer of jelly, thick at the top, thin at the margin ----------------
  const NB = low ? 12 : 22, prof = [];
  for (let i = 0; i <= NB; i++) { const f = (i / NB) * (PI / 2); prof.push([max(0.003, 0.5 * pow(sin(f), 0.92)), 0.26 * pow(cos(f), 0.85), 1]); }
  prof.push([0.497, -0.004, 1], [0.488, -0.008, 0.75]);                                  // rounded margin
  for (let i = NB; i >= 0; i--) { const f = (i / NB) * (PI / 2); prof.push([max(0.003, 0.476 * pow(sin(f), 0.95)), 0.175 * pow(cos(f), 0.85) - 0.006, 0.75]); }
  const bell = revolve(prof, 3, p => [0, 1, 0]);
  fan(m.v(0, 0.262, 0, 1), bell[0], [0, 1, 0]);
  fan(m.v(0, 0.17, 0, 0.75), bell[bell.length - 1], [0, -1, 0]);

  // velum: the thin shelf of tissue just inside the margin
  revolve([[0.474, -0.007, 0.75], [0.44, -0.014, 0.75], [0.405, -0.02, 0.75], [0.405, -0.017, 0.75], [0.44, -0.011, 0.75], [0.474, -0.004, 0.75]], 1, () => [0, -1, 0]);

  // manubrium: the mouth tube hanging from the centre, with four frilly lips
  {
    const MP = [[0.05, 0.168], [0.058, 0.12], [0.06, 0.06], [0.056, 0.0], [0.06, -0.035], [0.075, -0.06], [0.06, -0.075]];
    const R = MP.map(([r, y], i) => Array.from({ length: SEG / 2 }, (_, j) => {
      const q = (j / (SEG / 2)) * TAU, lip = i >= 4 ? 0.35 * cos(4 * q) * (i - 3) / 3 : 0;
      return m.v(r * (1 + lip) * cos(q), y, r * (1 + lip) * sin(q), 0.25);
    }));
    skin(R, true, 2, 0, [1, 0, 0]);
    fan(m.v(0, -0.07, 0, 0.25), R[R.length - 1], [0, -1, 0]);
  }

  // ---------------- tentacles: a fringe of many thin, long tentacles, each from a small bulb ----------------
  const NT = low ? 36 : 72, TS = low ? 3 : 4, TN = low ? 8 : 12;
  const tube = (pts, rad, aux) => {
    const R = []; let r = 0.31, p = 0.9, a = 0.3;
    for (let f = 0; f < pts.length; f++) {
      const u = pts[f], t = nrm(sub(pts[min(f + 1, pts.length - 1)], pts[max(f - 1, 0)]));
      const mm = nrm([p * t[2] - a * t[1], a * t[0] - r * t[2], r * t[1] - p * t[0]]);
      r = t[1] * mm[2] - t[2] * mm[1]; p = t[2] * mm[0] - t[0] * mm[2]; a = t[0] * mm[1] - t[1] * mm[0];
      const C = rad(f / (pts.length - 1)), ring = [];
      for (let q = 0; q < TS; q++) { const F = (q / TS) * TAU; ring.push(m.v(u[0] + (mm[0] * cos(F) + r * sin(F)) * C, u[1] + (mm[1] * cos(F) + p * sin(F)) * C, u[2] + (mm[2] * cos(F) + a * sin(F)) * C, aux)); }
      R.push(ring);
    }
    const mid = pts.length >> 1, out = sub(P(R[mid][0]), pts[mid]);
    skin(R, true, mid - 1, 0, out);
    const e = pts[pts.length - 1]; fan(m.v(e[0], e[1], e[2], aux), R[R.length - 1], sub(e, pts[pts.length - 2]));
  };
  for (let k = 0; k < NT; k++) {
    const q = ((k + 0.5) / NT) * TAU + (rnd() - 0.5) * 0.03, c = cos(q), s = sin(q);
    const L = 0.35 + 0.6 * pow(rnd(), 0.7), out = 0.015 + 0.03 * rnd();
    const pts = [];
    for (let i = 0; i <= TN; i++) { const u = i / TN, rr = 0.488 + out * sin(u * PI * 0.8) - 0.03 * u; pts.push([rr * c, -0.006 - L * u, rr * s]); }
    tube(pts, u => 0.0028 * (1 - 0.6 * u) + 0.0006, 0.5); // (hair-thin: about 1 mm at the root on a 20 cm jelly)
    // marginal bulb at the base of the tentacle
    tube([[0.49 * c, 0.002, 0.49 * s], [0.492 * c, -0.006, 0.492 * s], [0.49 * c, -0.016, 0.49 * s]], u => 0.009 * sin(PI * (0.15 + 0.7 * u)) + 0.002, 0);
  }
  return m;
}
