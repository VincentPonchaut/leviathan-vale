// What reaches the lens itself, laid over the finished picture: cotton torn from a cloud, and the dark that gathers
// when he holds more than he should.
import * as THREE from 'three';
import { clamp, damp, ss } from './core.js';
import { fs, pass } from './pipeline.js';

export class Lens {
  constructor() {
    const over = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };
    // ---- fluff: tufts at several depths that swell out of the way he flies, lit from above
    this.uF = { uK: { value: new THREE.Vector4(0, 0, 0, 0) }, uQ: { value: new THREE.Vector4(.5, .5, 1.7, 0) } }; // in the cloud, tufts left on the glass, way flown, speed; where he flies to on the screen, aspect
    this.fluff = fs(/* glsl */`uniform vec4 uK,uQ;
      float tuft(vec2 p,float s){ vec4 a=texture(uNoise,p*.31+s),b=texture(uNoise,p*.83-s*1.7),c=texture(uNoise,p*2.1+s*.6); return a.r*.50+b.b*.32+c.r*.18; }
      // balls of cotton: round heaps that melt into each other, a little frayed. x: how thick, y: how much light
      vec2 cotton(vec2 q,float id,float full){ q+=(vec2(texture(uNoise,q*.11+id).r,texture(uNoise,q*.11+.5-id).b)-.5)*1.3; vec2 i=floor(q),f=q-i; float H=0.,W=1e-3,L=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)),c=i+g+id*13.7; float a=h21(c),b=h21(c+41.3),k=h21(c+7.9); if(k>full)continue; vec2 r=f-g-vec2(a,b)*.8-.1; float R=.42+.58*h21(c+91.1),d=dot(r,r)/(R*R); if(d>=1.)continue; float z=1.-d; z*=z*(1.+.6*z); H+=z; W+=z; L+=z*(r.y*.85-r.x*.35)/R; }
        float fr=(texture(uNoise,q*.55+id).r-.5)*.9+(texture(uNoise,q*1.6-id).b-.5)*.45; return vec2(H+fr*(.25+.35*min(H,1.)),L/W+fr*.35); }
      void main(){ vec2 as=vec2(uQ.z,1.),c=(vU-uQ.xy)*as; float rim=length((vU-.5)*vec2(1.9,1.7)); vec3 C=vec3(0.); float A=0.;
        // the air turns to milk at the edges, and a soft light goes through it
        { float m=smoothstep(.35,1.3,rim+.5*(texture(uNoise,c*.22+vec2(uK.z*.13,-uK.z*.09)).r-.5))*.70*uK.x; C=mix(vec3(.80,.89,1.),vec3(1.,.985,.95),smoothstep(.2,1.,vU.y))*m; A=m; }
        for(int i=0;i<5;i++){ float f=float(i),ph=uK.z+f*.2,z=fract(ph),id=floor(ph)*.37+f*1.91; float sc=mix(5.2,.55,pow(z,1.35)),ro=id*2.3+uK.z*.06*(mod(f,2.)*2.-1.); mat2 M=mat2(cos(ro),sin(ro),-sin(ro),cos(ro)); vec2 q=M*c*sc+vec2(sin(id*12.9),cos(id*7.7))*5.;
          vec2 h=cotton(q,id,.66); float soft=mix(.18,.75,z*z); float d=smoothstep(.16,.16+soft,h.x)*smoothstep(0.,.25,z)*smoothstep(1.,.72,z);
          d*=smoothstep(.12,.62,length(c)*(1.25-.35*z)+rim*.12); float lit=clamp(.50+(M[1].y*h.y)*.62+.22*min(h.x,1.2),0.,1.);
          vec3 t=mix(vec3(.55,.68,.93),vec3(.90,.94,1.),smoothstep(.15,.62,lit)); t=mix(t,vec3(1.,.985,.95),smoothstep(.58,.95,lit)); float a=d*mix(.90,.72,z)*uK.x; C=C*(1.-a)+t*a; A=A*(1.-a)+a; }
        // motes of light among them
        { vec2 q=c*9./(1.+fract(uK.z*.7)*1.5); vec2 i=floor(q),f=q-i-.5; float h=h21(i+floor(uK.z*.7)*3.1); float s=exp(-dot(f,f)*60.)*step(.90,h)*uK.x*(1.-fract(uK.z*.7)); C+=vec3(1.,.97,.88)*s*.8; }
        // what stays on the glass for a moment once he is out
        if(uK.y>.003){ vec2 q=vU*as*1.5+vec2(0.,uK.y*.35); vec2 h=cotton(q*1.25+3.1,2.7,.60); float d=smoothstep(.55-.45*uK.y,1.05-.45*uK.y,h.x*smoothstep(.45,1.15,rim+.25*uK.y)); float lit=clamp(.62+h.y*.6+.2*h.x,0.,1.); float a=d*.85*min(1.,uK.y*2.2); C=C*(1.-a)+mix(vec3(.62,.74,.95),vec3(1.,.985,.96),smoothstep(.2,.8,lit))*a; A=A*(1.-a)+a; }
        if(A<.003)discard; o=vec4(C,A); }`, this.uF, over);
    // ---- chaos: ink runs in from the rim, veins of red light in it, and the picture is cut by thin lines that do not stay
    this.uC = { uK: { value: new THREE.Vector4(0, 0, 0, 0) }, uQ: { value: new THREE.Vector4(.5, .5, 1.7, 0) } }; // how much, the moment it breaks loose, time, -; where he is, aspect
    this.chaos = fs(/* glsl */`uniform vec4 uK,uQ;
      float smoke(vec2 p,float t){ float a=texture(uNoise,p*.42+vec2(t*.05,-t*.09)).r,b=texture(uNoise,p*1.1+vec2(-t*.13,t*.07)+a*.35).b,c=texture(uNoise,p*2.9+vec2(t*.21,t*.17)+b*.2).r; return a*.45+b*.35+c*.20; }
      void main(){ vec2 as=vec2(uQ.z,1.),c=(vU-uQ.xy)*as; float k=uK.x,t=uK.z,r=length(c),an=atan(c.y,c.x); vec2 e=abs(vU-.5)*2.; float rim=max(length((vU-.5)*vec2(1.55,1.7)),max(e.x*.92,e.y*.92));
        vec2 pl=vec2(an*.95,r*1.6-t*.9*(.4+k)); float n=smoke(pl,t*(1.+k)); float lim=mix(1.45,.80,k); float d=rim+ (n-.5)*1.15*(.5+.5*k)-lim; float body=smoothstep(0.,.05,d),edge=smoothstep(-.10,.0,d)*(1.-smoothstep(0.,.06,d));
        vec3 C=vec3(.012,.0,.02)*body; float A=body*.94*smoothstep(0.,.12,k); vec3 hot=mix(vec3(1.,.05,.14),vec3(.62,.10,1.),smoothstep(.35,.65,texture(uNoise,pl*.23+.4).b)); C+=hot*edge*(.65+.8*k)*smoothstep(.05,.3,k); A=max(A,edge*.45*k);
        float v=abs(texture(uNoise,pl*vec2(1.2,.55)+t*.03).r-.5); float vein=smoothstep(.018,.0,v)*body*k; C+=hot*vein*.9;
        // cuts: for the length of a blink, from him outwards
        float tick=floor(t*13.),L=0.; for(int i=0;i<3;i++){ float h=fract(sin(tick*7.13+float(i)*3.71)*4375.5),g=fract(sin(tick*3.31+float(i)*9.7)*1733.7); if(g>.10+.42*k)continue; float da=an-(h*6.2831853-3.1415927); da-=6.2831853*floor(da/6.2831853+.5); float w=(.0028+.004*k)*(1.+3.*r)+.02*(texture(uNoise,vec2(r*2.6,h*9.)).r-.5)*r; L=max(L,smoothstep(abs(w)+.003,0.,abs(da)*r-.0008)*smoothstep(.10,.3,r)); } C+=mix(hot,vec3(1.),.45)*L*k; A=max(A,L*k*.6);
        // loose: everything black but the light behind him, for two frames; then it runs out of the picture
        if(uK.y>.003){ float b=uK.y,s=smoothstep(.62+.3*b,.5,abs(texture(uNoise,vec2(an*1.9,b*.8)).r-.5)*1.6+.20+(1.-b)*.7); float ray=s*smoothstep(.05,.22,r); C=mix(C,mix(vec3(.0),hot*1.1,ray*.55),b*.0+smoothstep(.55,1.,b)*.85); A=max(A,smoothstep(.55,1.,b)*.85); C+=hot*ray*b*.35; }
        if(A<.003&&dot(C,C)<.00001)discard; o=vec4(C,min(A,1.)); }`, this.uC, over);
    this.f = 0; this.left = 0; this.way = 0; this.c = 0; this.b = 0; this.t = 0; }
  // f: how deep in a cloud, spd: world units a second; c: how far beyond himself; to: where he flies to, at: where he is (0..1)
  update(rdt, { f, spd, c, to, at, calm }) { this.t += rdt; const s = ss(4, 120, spd); this.f = damp(this.f, f * (.35 + .65 * s), f > this.f ? 7 : 4, rdt); this.way += rdt * (.10 + 1.15 * s ** .7) * (calm ? .4 : 1); this.left = Math.max(0, this.left - rdt * .62); this.c = damp(this.c, c, c > this.c ? 9 : 14, rdt); this.b = Math.max(0, this.b - rdt * 5.5);
    const F = this.uF, C = this.uC, as = innerWidth / innerHeight; F.uK.value.set(this.f * (calm ? .45 : .88), this.left * (calm ? .4 : 1), this.way, s); F.uQ.value.set(to.x, to.y, as, 0); C.uK.value.set(this.c * (calm ? .55 : 1), calm ? 0 : this.b, this.t, 0); C.uQ.value.set(at.x, at.y, as, 0); }
  // out of a cloud: some of it comes along
  cling(k) { this.left = Math.max(this.left, .35 + .65 * k); }
  loose() { this.b = 1; }
  draw(r) { const ac = r.autoClear; r.autoClear = false; if (this.f > .01 || this.left > .01) pass(r, this.fluff, null); if (this.c > .01 || this.b > .01) pass(r, this.chaos, null); r.autoClear = ac; }
}
