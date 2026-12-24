// Nobody expects it to work. If the line lies on the sun, and he is in tune, the day itself comes apart and the covered hour
// begins; cut the dark disc and the day is let out again. And if it is not harmony that holds the blade, something else gets out.
import * as THREE from 'three';
import { G, V, clamp, ss } from './core.js';
import { over, PUFF } from './fx.js';
import { SOFT } from './pipeline.js';
import { trace } from './warp.js';

const FAR = 40000, RAD = Math.tan(.0325), Q = 22;
export class SunCut {
  constructor(S, sc, ou) { this.S = S; this.t = -1; const g = new THREE.PlaneGeometry(2, 2), u = this.u = { uC: { value: V(0, 0, 0) }, uX: { value: V(1, 0, 0) }, uY: { value: V(0, 1, 0) }, uT: { value: new THREE.Vector4() }, uD: { value: new THREE.Vector4(0, -1, 0, 0) } };
    this.m = new THREE.Mesh(g, over({ uniforms: { ...ou, ...u }, vert: /* glsl */`uniform vec3 uC,uX,uY; out vec2 vQ; out vec3 vP; void main(){ vQ=position.xy*${Q.toFixed(1)}; vP=uC+(uX*position.x+uY*position.y)*${(Q * RAD * FAR).toFixed(1)}; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      frag: SOFT + PUFF + /* glsl */`uniform vec4 uT,uD; in vec2 vQ; in vec3 vP; void main(){ float t=uT.x,kd=uT.y; vec2 p=vQ/mix(1.,2.3,smoothstep(.52,1.5,t)*(1.-smoothstep(uT.w-1.5,uT.w-.65,t))); float r=length(p); float env=smoothstep(0.,.10,t)*smoothstep(uT.w,uT.w-.7,t); if(env<=0.||r>${Q.toFixed(1)})discard;
        bool bad=kd>1.5&&kd<2.5,dawn=kd>2.5; float op=smoothstep(.50,.66,t)*(1.-.0*t),shut=smoothstep(uT.w-1.5,uT.w-.65,t); float g=(.10*op+.62*op*smoothstep(.55,1.5,t))*(1.-shut),s=1.05*op*smoothstep(.5,1.7,t)*(1.-shut);
        vec2 q=p-vec2(s,g)*(p.y>0.?1.:-1.)*vec2(1.,1.); bool half1=p.y>0.?q.y>0.:q.y<0.; float rq=length(q),disc=half1?smoothstep(1.05,1.0,rq):0.; float y=abs(p.y);
        // the line itself
        float run=smoothstep(0.,1.,(t*160.-abs(p.x))*.6+.5),w=mix(.10,.025,smoothstep(.05,.4,t)); float ln=run*(exp(-y/w)+.30*exp(-y/(w*7.)))*smoothstep(${Q.toFixed(1)},9.,abs(p.x))*(1.-shut)*mix(1.,.55,op);
        // what it is made of
        vec4 z=texture(uNoise,q*.31+uT.z),z2=texture(uNoise,q*.93-uT.z+t*.02); float cool=bad?smoothstep(.5,1.1,t):dawn?0.:smoothstep(.9,2.5,t); vec3 hot=vec3(5.2,4.3,2.6)*(.75+.5*z.r),emb=mix(vec3(2.6,.62,.10),vec3(.10,.03,.02),smoothstep(.42,.62,z2.g*.6+z.r*.4+cool*.25)); vec3 body=mix(hot,emb,cool); body=mix(body,vec3(.004,.004,.012),smoothstep(1.9,3.2,t)*(dawn?0.:1.)); if(dawn)body=mix(vec3(.004,.004,.012),hot*1.2,smoothstep(1.2,2.4,t)); if(bad)body=mix(body,mix(vec3(.02,.0,.004),vec3(1.8,.05,.03),smoothstep(.55,.7,z2.r)),smoothstep(.6,1.3,t));
        float edge=exp(-abs(q.y)*7.)*op*(1.-shut); body+=(bad?vec3(4.,.25,.12):vec3(4.2,3.4,2.0))*edge;
        // what is left where it was, and what comes out
        float hole=smoothstep(1.42,1.02,r)*smoothstep(.02,.12,t); vec3 c=vec3(0.); float al=0.; float dim=(bad?.86:.66)*exp(-r*r/110.)*smoothstep(.02,.35,t)*(1.-shut*.8); al=dim; al=max(al,hole*(1.-.0)); c*=0.;
        float gap=smoothstep(g*1.35+.06,0.,y)*smoothstep(1.9+s*1.6,.2,abs(p.x))*op*(1.-shut); float fl=texture(uNoise,vec2(p.x*.35+uT.z,y*.5-t*1.6)).r; vec3 inside=bad?mix(vec3(.0),vec3(2.6,.10,.06),smoothstep(.45,.75,fl)):dawn?vec3(9.,8.,6.):vec3(4.2,3.4,2.1)*(.6+.9*fl); c=mix(c,inside,gap); al=max(al,gap);
        // it runs down from the wound
        vec2 dn=normalize(uD.xy),ac=vec2(-dn.y,dn.x); float a0=dot(p,ac),b0=dot(p,dn); if(bad){ float col=texture(uNoise,vec2(a0*.42+uT.z,.3)).r*.6+texture(uNoise,vec2(a0*1.3-uT.z,.7)).b*.4; float len=(3.+15.*smoothstep(.45,.75,col))*smoothstep(.7,3.6,t); float sw=.25*sin(b0*1.1-t*3.+a0*2.); float dr=smoothstep(len,len*.4,b0+sw)*smoothstep(-.4,.4,b0)*smoothstep(2.6,.6,abs(a0+sw))*smoothstep(.44,.56,col+.10*smoothstep(1.2,0.,abs(a0)))*(1.-shut); c=mix(c,vec3(.010,.002,.008)+vec3(1.1,.05,.05)*smoothstep(.60,.50,col)*.6,dr); al=max(al,dr); }
        else { float an=atan(p.y,p.x),ry=pow(texture(uNoise,vec2(an*.95+uT.z,t*.03)).r,3.)*3.; c+=(dawn?vec3(5.,4.4,3.2)*smoothstep(1.0,2.6,t):vec3(2.4,1.6,.7)*(1.-cool*.8))*ry*exp(-r*.34)*op*(1.-shut)*.55; }
        c=mix(c,body,disc); al=max(al,disc); c+=(bad?vec3(4.4,.5,.25):vec3(4.8,4.4,4.2))*ln*1.4;
        // it closes as something else
        if(!dawn&&!bad){ float ring=exp(-abs(r-1.06)*9.)*smoothstep(uT.w-1.3,uT.w-.7,t); c+=vec3(2.,1.7,2.6)*ring; } float vis=softD(vP,2000.); vec2 k=vec2(1.)*env*vis; o=vec4(c*max(al,min(1.,ln))*k.x,al*k.x); if(max(o.a,max(o.r,o.g))<.003)discard; }` })); this.m.frustumCulled = false; this.m.renderOrder = 20; this.m.visible = false; sc.add(this.m); }
  // does the line go through it?
  test(pl, kd, c) { const { S } = this, u = G.uSun.value, d = Math.abs(u.dot(pl.N)); if (this.t >= 0 || c < .5 || kd < 1 || S.under || d > .034 || pl.D.dot(u) < .955) return false; const o = S.cam.position.clone(), T = trace(o, u.clone(), 5200, o.distanceTo(S.hero.pos) * 1.2); if (T) return false; this.go(pl, kd); return true; }
  go(pl, kd) { const { S } = this, u = G.uSun.value, x = pl.X.clone().addScaledVector(u, -pl.X.dot(u)).normalize(), y = V(0, 0, 0).crossVectors(u, x).normalize(); if (y.dot(V(0, 1, 0)) < 0) y.negate(); const night = S.secrets.night.on; this.kd = kd === 2 ? 2 : night ? 3 : 1; this.x = x; this.y = y; this.t = 0; this.T = this.kd === 2 ? 6.2 : 4.4; this.did = 0; this.u.uX.value.copy(x); this.u.uY.value.copy(y); { const dn = V(0, -1, 0); dn.addScaledVector(u, -dn.dot(u)).normalize(); this.u.uD.value.set(dn.dot(x), dn.dot(y), 0, 0); } this.sd = Math.random() * 9; S.hit = Math.max(S.hit || 0, .30); this.free = 0; S.snd.hushAll?.(.42); S.camera.slam?.(.35); }
  update(dt, rdt) { if (this.t < 0) return; const { S } = this, u = G.uSun.value; this.t += rdt; const t = this.t; { const c = S.camera; c.bh = null; c.bh2 = 0; if (c.idle < .1 && t > .3) this.free = 1; if (!this.free && t < this.T - .6) { const y = Math.atan2(u.x, u.z), d = ((y - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; c.yaw += d * (1 - Math.exp(-5 * rdt)); c.pitch += (Math.asin(u.y) - .05 - c.pitch) * (1 - Math.exp(-5 * rdt)); } } this.m.visible = t < this.T; this.u.uC.value.copy(S.cam.position).addScaledVector(u, FAR); this.u.uT.value.set(t, this.kd, this.sd, this.T);
    if (t > .52 && this.did < 1) { this.did = 1; S.snd.world?.(1); S.snd.doom?.(1.2, .9); S.snd.click?.(1); S.powers.jolt(.7, this.kd !== 2); S.camera.slam?.(.7); S.camera.shake = Math.max(S.camera.shake, .5); if (this.kd === 2) S.snd.curse?.(1.1); else S.snd.accord?.(1, S.music.f(4)); }
    if (this.kd === 2) S.wrath.dk = Math.max(S.wrath.dk, .55 * ss(.2, 1, t) * (1 - ss(this.T - 1, this.T, t)));
    if (t > 1.25 && this.did < 2) { this.did = 2; if (this.kd === 2) { S.swarm.flood?.(u); S.secrets.cover(true, 48); S.harm?.tune(-.12); S.toast?.('You have let something out', 'it was behind the light all this time'); } else { S.secrets.cover(this.kd === 1); S.toast?.(this.kd === 1 ? 'You cut the day in two' : 'And the day is let out again', this.kd === 1 ? 'cut the dark disc in tune, and it comes back' : ''); S.tune?.(.05); } }
    if (t > this.T) { this.t = -1; this.m.visible = false; } }
}
