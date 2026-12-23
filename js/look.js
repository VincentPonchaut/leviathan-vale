// Midday in the valley: the light, the air, and everything the settings panel can change.
import * as THREE from 'three';
import { G, HS, setHS } from './core.js';
import { CAM } from './player.js';

const NOON = { sun: [.64, .57, -.50], sunC: [6.5, 5.5, 4.15], sky: [[.028, .135, .47], [.10, .37, .94], [.62, .95, 1.22], [.44, .60, .94], [.66, .88, 1.22], [1.20, 1.30, 1.48], [3.0, 2.8, 2.5], [1.15, .92, .62]], sp: [.12, .9, .8, 0], hz: [.62, .90, 1.24, .72], amb: [1.0, .90, .82], foam: [1, 1, 1], pl: [2.05, 1.98, 1.86], ps: [.92, 1.10, 1.40], air: 1.7 };
export function applyLight() { const m = NOON; G.uSun.value.set(...m.sun).normalize(); G.uSunC.value.set(...m.sunC); m.sky.forEach((c, i) => G.uSkyC.value[i].set(...c)); G.uSkyP.value.set(...m.sp); G.uHz.value.set(...m.hz); G.uAmb.value.set(...m.amb); G.uFoL.value.set(...m.foam); G.uPfL.value.set(...m.pl); G.uPfS.value.set(...m.ps); G.uSA.value.set(0, 1, .35, 1); G.uSB.value.set(0, 1, 1, .15); G.uSC.value.set(0, 1.02, 1.15, m.air); }

// the covered sun: everything the light colours, brought down to blue and embers
const K0 = () => NOON, mixv = (u, a, b, k) => u.value.set(...a.map((v, i) => v + (b[i] - v) * k));
export function setNight(S, k) { const m = K0(); G.uNight.value = k; mixv(G.uSunC, m.sunC, [.42, .60, 1.02], k); mixv(G.uAmb, m.amb, [.105, .150, .215], k); mixv(G.uHz, m.hz, [.030, .062, .130, .55], k); mixv(G.uFoL, m.foam, [.16, .25, .36], k); mixv(G.uPfL, m.pl, [.17, .25, .40], k); mixv(G.uPfS, m.ps, [.05, .09, .19], k); mixv(G.uSeaL, [1, 1, 1], [.13, .24, .40], k); S.nightE = 1 + .75 * k; if (S.pipe) S.pipe.fu.uE.value = S.baseE * S.nightE; }

// group, key, label, min, max, step, start value, unit, note
export const TUNE = [
  ['Camera', 'fov', 'Field of view', 35, 110, 1, CAM.fov, '°'], ['Camera', 'dist', 'Distance', 1.5, 40, .1, CAM.dist, ' m', 'also the mouse wheel'], ['Camera', 'low', 'Hero height on screen', 2, 45, 1, CAM.low, ' %', 'feet above the bottom edge'], ['Camera', 'side', 'Hero left or right', -30, 30, 1, CAM.side, ' %'],
  ['Camera', 'sens', 'Mouse speed', .2, 3, .05, CAM.sens, '×'], ['Camera', 'vert', 'Vertical speed', .3, 1.7, .05, CAM.vert, '×'], ['Camera', 'smooth', 'Turn smoothing', 0, 100, 5, CAM.smooth, ' %', '0 follows the hand exactly'], ['Camera', 'lag', 'Follow softness', 0, 100, 5, CAM.lag, ' %'], ['Camera', 'speed', 'Widen with speed', 0, 100, 5, CAM.speed, ' %'], ['Camera', 'follow', 'Turn by itself when you run', 0, 100, 5, CAM.follow, ' %'], ['Camera', 'shake', 'Footstep shake', 0, 100, 5, CAM.shake, ' %'], ['Camera', 'roll', 'Lean in turns', 0, 100, 5, CAM.roll, ' %'],
  ['Hero', 'size', 'Hero size', 10, 250, 5, 25, ' %'], ['Hero', 'move', 'Running and flying speed', 40, 400, 5, 180, ' %'], ['Hero', 'jump', 'Jump and leap power', 40, 400, 5, 180, ' %'],
  ['World', 'haze', 'Haze', 0, 300, 10, 100, ' %'], ['World', 'mist', 'Drifting mist', 0, 200, 10, 100, ' %'], ['World', 'bright', 'Brightness', 50, 160, 5, 115, ' %'], ['World', 'sat', 'Colour strength', 0, 200, 5, 140, ' %'], ['World', 'con', 'Contrast', 0, 300, 10, 200, ' %'], ['World', 'ink', 'Drawn edges', 0, 100, 5, 0, ' %'], ['World', 'inkw', 'Edge thickness', 50, 250, 10, 90, ' %'], ['World', 'grass', 'Grass height', 0, 250, 10, 160, ' %'], ['World', 'waves', 'Waves', 0, 300, 10, 180, ' %'],
];
const HS0 = .18;
export function applyTune(S, v, k) { const p = S.pipe, h = S.hero, c = S.camera; if (!k || k in CAM) for (const q in CAM) c.o[q] = v[q];
  if (!k || k === 'size') { const n = HS0 * v.size / 100; if (n !== HS) { setHS(n); S.meadow.fit(); c.snap(); } } h.speedK = v.move / 100; h.jumpK = v.jump / 100;
  G.uSC.value.w = NOON.air * v.haze / 100; G.uMist.value = v.mist / 100; G.uGrass.value = v.grass / 100; G.uWave.value = v.waves / 100; p.u.uAO.value = 1; p.u.uInkC.value.set(.004, .008, .026, v.ink / 100); p.inkW = v.inkw / 100; if (p.fu.uInkH) p.fu.uInkH.value = v.ink / 100;
  S.baseE = .385 * v.bright / 100; p.fu.uE.value = S.baseE * (S.nightE || 1); p.fu.uGr.value.set(1.09 * v.sat / 100, .33 * v.con / 100, .20, 0); p.fu.uLo.value.set(.007, .011, .024); p.fu.uHi.value.set(1, 1, 1); p.fu.uBl.value = .15; if (p.a) p.u.uInk.value = Math.max(.9, p.h / 820) * p.inkW; }
