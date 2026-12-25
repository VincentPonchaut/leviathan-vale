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
        float tick=floor(t*13.),L=0.; for(int i=0;i<3;i++){ float h=fract(sin(tick*7.13+float(i)*3.71)*4375.5),g=fract(sin(tick*3.31+float(i)*9.7)*1733.7); if(g>.14+.62*k)continue; float da=an-(h*6.2831853-3.1415927); da-=6.2831853*floor(da/6.2831853+.5); float w=(.0028+.004*k)*(1.+3.*r)+.02*(texture(uNoise,vec2(r*2.6,h*9.)).r-.5)*r; L=max(L,smoothstep(abs(w)+.003,0.,abs(da)*r-.0008)*smoothstep(.10,.3,r)); } C+=mix(hot,vec3(1.),.45)*L*k; A=max(A,L*k*.6);
        // and in the dark at the rim, eyes; they open when it has gone on for too long
        if(k>.55){ float W=0.; for(int i=0;i<9;i++){ float fi=float(i),pd=1.7+1.3*fract(fi*.618),tk=floor(t/pd+fi*.37),ph=fract(t/pd+fi*.37),h=fract(sin(tk*12.9+fi*78.2)*43758.5),g2=fract(sin(tk*39.3+fi*11.1)*24634.6); float a0=h*6.2831853; vec2 p=vec2(cos(a0),sin(a0))*vec2(.97,.93)*(.86+.10*g2)*.5; vec2 q=(vU-.5-p)*as; float ro=(g2-.5)*.7; q=mat2(cos(ro),sin(ro),-sin(ro),cos(ro))*q; float sz=(.030+.045*fract(g2*7.7))*(.7+.5*k),op=smoothstep(.0,.12,ph)*smoothstep(1.,.86,ph)*smoothstep(.55,.95,k)*(1.-smoothstep(.02,.0,abs(ph-.55))); vec2 e2=q/sz; float al=1.-e2.x*e2.x,lid=al*.42*op-abs(e2.y+.06*al); if(al<=0.)continue; float wh=smoothstep(.0,.05,lid); vec2 lk=normalize(uQ.xy-.5-p+1e-4)*.22; float ir=length((e2-lk)*vec2(1.,1.)),sl=smoothstep(.09,.05,abs(e2.x-lk.x))*step(ir,.36); vec3 ec=mix(vec3(1.7,.12,.10),vec3(2.4,1.0,.35),smoothstep(.40,.15,ir))*smoothstep(.44,.36,ir)+vec3(.20,.01,.05); ec*=1.-sl; float in0=smoothstep(-.10,.15,d); C=mix(C,ec,wh*in0); A=max(A,wh*in0); W=max(W,wh); } }
        // loose: everything black but the light behind him, for two frames; then it runs out of the picture
        if(uK.y>.003){ float b=uK.y,s=smoothstep(.62+.3*b,.5,abs(texture(uNoise,vec2(an*1.9,b*.8)).r-.5)*1.6+.20+(1.-b)*.7); float ray=s*smoothstep(.05,.22,r); C=mix(C,mix(vec3(.0),hot*1.1,ray*.55),b*.0+smoothstep(.55,1.,b)*.85); A=max(A,smoothstep(.55,1.,b)*.85); C+=hot*ray*b*.35; }
        if(A<.003&&dot(C,C)<.00001)discard; o=vec4(C,min(A,1.)); }`, this.uC, over);
    // ---- a strike: two frames of ink, then a wave of dust that runs over the glass, with embers in it
    this.uS = { uK: { value: new THREE.Vector4(9, 0, 0, 0) }, uQ: { value: new THREE.Vector4(.5, .5, 1.7, 0) } }; // seconds since, how hard, what of (0 earth, 1 water, 2 the dark), chance; where, aspect
    this.hit = fs(/* glsl */`uniform vec4 uK,uQ; float nz(vec2 p){ return texture(uNoise,p).r*.5+texture(uNoise,p*2.3+.3).b*.32+texture(uNoise,p*5.1+.7).r*.18; }
      vec2 cot(vec2 q,float id){ q+=(vec2(texture(uNoise,q*.11+id).r,texture(uNoise,q*.11+.5-id).b)-.5)*1.1; vec2 i=floor(q),f=q-i; float H=0.,W=1e-3,L=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)),c=i+g+id*13.7; vec2 r=f-g-vec2(h21(c),h21(c+41.3))*.8-.1; float R=.50+.55*h21(c+91.1),d=dot(r,r)/(R*R); if(d>=1.)continue; float z=1.-d; z*=z*(1.+.6*z); H+=z; W+=z; L+=z*(r.y*.85-r.x*.35)/R; } float fr=(texture(uNoise,q*.55+id).r-.5)*.9+(texture(uNoise,q*1.6-id).b-.5)*.45; return vec2(H+fr*(.25+.35*min(H,1.)),L/W+fr*.35); }
      void main(){ vec2 as=vec2(uQ.z,1.),c=(vU-uQ.xy)*as; float t=uK.x,k=uK.y,r=length(c),an=atan(c.y,c.x),sd=uK.w; vec3 C=vec3(0.); float A=0.;
        // ink: the world goes dark or pale for three frames and one round blot of cloud opens where he struck
        if(t<.105){ float fr=floor(t/.035); vec2 q0=cot(c*(6.5-1.6*fr)+sd*11.+fr*2.7,sd*3.+fr*1.3),q1=cot(c*13.-sd*7.,sd+fr*2.1); float R0=mix(.15,.46,fr*.5)*(.55+.55*k),e=r/R0-(q0.x-.55)*.34-(q1.x-.5)*.13; float ink=smoothstep(1.03,.97,e),rim=smoothstep(1.34,1.30,e)-smoothstep(1.13,1.09,e); ink=max(ink,rim*.85); float sh=.80+.20*smoothstep(-.35,.35,q0.y+q1.y*.5); vec3 pa=(uK.z>1.5?vec3(1.,.93,.97):vec3(1.,.985,.94))*sh,dk=vec3(.012,.008,.018); bool inv=fr>.5&&fr<1.5; float va=smoothstep(1.25,.15,r); C=mix(inv?dk:pa,inv?pa:dk,ink); A=(fr>1.5?.50*max(va,.35):fr>.5?.90:.86)*smoothstep(.25,.55,k); C*=A; }
        // dust: a front with a torn edge that opens from him and is gone at the rim
        float T=1.15+.45*k,f=t/T; if(f<1.){ float R=(.12+1.75*(1.-pow(1.-f,2.4)))*(.55+.5*k); float ro=.5*sin(sd*40.)+f*.35; mat2 M=mat2(cos(ro),sin(ro),-sin(ro),cos(ro)); vec2 q=M*c/R; vec2 h1=cot(q*2.6+sd*7.,1.3+sd),h2=cot(q*5.1-sd*5.,4.1-sd); float rr=r/R,ring=smoothstep(.22,.62,rr)*smoothstep(1.22,.86,rr+(h1.x-.6)*.10); float H=h1.x*.75+h2.x*.35; float body=smoothstep(.95-ring*1.05,1.35-ring*1.05,H)*ring; float lit=clamp(.46+(h1.y*M[1].y)*.55+h2.y*.22+.22*min(H,1.2),0.,1.),d=rr-1.;
          vec3 lo=uK.z>1.5?vec3(.055,.035,.085):uK.z>.5?vec3(.38,.62,.80):vec3(.36,.32,.30),hi=uK.z>1.5?vec3(.33,.25,.42):uK.z>.5?vec3(.96,1.,1.):vec3(.93,.88,.79); vec3 du=mix(lo,hi,smoothstep(.25,.78,lit)); float a=body*pow(1.-f,1.15)*min(1.,.70+.35*k); float ed=smoothstep(.10,.0,abs(H-(.98-ring*1.05)))*ring*pow(1.-f,2.2)*k; vec3 gl=uK.z>1.5?vec3(.75,.22,1.5):uK.z>.5?vec3(.5,.9,1.):vec3(1.6,.62,.18); C=C*(1.-a)+du*a+gl*ed*.30; A=A*(1.-a)+a;
          // embers
          vec2 g=vec2(an*7.6,r*7.-R*9.); vec2 id=floor(g),h=fract(g)-.5; float e=h21(id+sd*31.); float sp=exp(-dot(h,h)*(70.+60.*f))*step(.86,e)*smoothstep(-.7,-.1,r-R)*smoothstep(.25,.0,r-R)*(1.-f); C+=gl*sp*2.2; }
        if(A<.003&&dot(C,C)<.00001)discard; o=vec4(C,min(A,1.)); }`, this.uS, over);
    // the great cut: for a few frames there is nothing but dark and one line
    this.uL = { uK: { value: new THREE.Vector4(9, 0, 0, 0) }, uA: { value: new THREE.Vector4(0, 0, 1, 1) } };
    this.cutl = fs(/* glsl */`uniform vec4 uK,uA; void main(){ float t=uK.x,k=uK.y; vec2 as=vec2(uK.z,1.),a=uA.xy*as,b=uA.zw*as,d=b-a; float L=max(length(d),.05); d/=L; vec2 q=vU*as-a; float s=dot(q,d)/L,l=dot(q,vec2(-d.y,d.x)); float n=texture(uNoise,vec2(s*1.6+uK.w,l*2.+uK.w)).r-.5,m=texture(uNoise,vec2(s*7.-uK.w,l*9.)).b-.5; float e=smoothstep(-.12,.25,s)*smoothstep(1.16,.72,s),w=(.0045+.020*k*exp(-t*22.))*e*(1.-smoothstep(.10,.42,t)); float x=abs(l+n*.010*(1.-exp(-t*30.)))-w*(1.+m*.9); float ln=smoothstep(.0022,-.0006,x)*step(1e-4,w); float dk=(t<.075?.93:.93*exp(-(t-.075)*17.))*k; vec3 c=vec3(1.,.98,1.)*ln*(t<.075?1.:1.7); float rim=smoothstep(.020+.03*k,.0,x)*e*exp(-t*9.)*(1.-ln); c+=vec3(1.5,.16,.10)*rim*.8+vec3(.30,.05,1.1)*smoothstep(.09,.0,x)*e*exp(-t*12.)*.35*(1.-ln); float A=max(dk*(1.-ln),ln); if(A<.004&&dot(c,c)<1e-5)discard; o=vec4(c,min(A,1.)); }`, this.uL, over);
    this.lt = 9; this.st = 9; this.f = 0; this.left = 0; this.way = 0; this.c = 0; this.b = 0; this.t = 0; }
  // f: how deep in a cloud, spd: world units a second; c: how far beyond himself; to: where he flies to, at: where he is (0..1)
  update(rdt, { f, spd, c, to, at, calm }) { this.t += rdt; this.st += rdt; this.lt += rdt; this.uL.uK.value.x = this.lt; this.uL.uK.value.z = innerWidth / innerHeight; this.uS.uK.value.x = calm ? this.st + .105 : this.st; const s = ss(4, 120, spd); this.f = damp(this.f, f * (.35 + .65 * s), f > this.f ? 7 : 4, rdt); this.way += rdt * (.10 + 1.15 * s ** .7) * (calm ? .4 : 1); this.left = Math.max(0, this.left - rdt * .62); this.c = damp(this.c, c, c > this.c ? 9 : 14, rdt); this.b = Math.max(0, this.b - rdt * 5.5);
    const F = this.uF, C = this.uC, as = innerWidth / innerHeight; F.uK.value.set(this.f * (calm ? .45 : .88), this.left * (calm ? .4 : 1), this.way, s); F.uQ.value.set(to.x, to.y, as, 0); C.uK.value.set(this.c * (calm ? .55 : 1), calm ? 0 : this.b, this.t, 0); C.uQ.value.set(at.x, at.y, as, 0); this.uS.uQ.value.set(at.x, at.y, as, 0); }
  // out of a cloud: some of it comes along
  cling(k) { this.left = Math.max(this.left, .35 + .65 * k); }
  loose() { this.b = 1; }
  // a and b: where the cut begins and ends, on the screen
  line(a, b, k) { this.lt = 0; this.uL.uK.value.set(0, k, innerWidth / innerHeight, Math.random()); this.uL.uA.value.set(a.x, a.y, b.x, b.y); }
  strike(k, of = 0) { if (this.st < .12 && this.uS.uK.value.y > k) return; this.st = 0; this.uS.uK.value.set(0, k, of, Math.random()); }
  warm(r) { for (const m of [this.fluff, this.chaos, this.hit, this.cutl]) pass(r, m, null); }
  draw(r) { const ac = r.autoClear; r.autoClear = false; if (this.f > .01 || this.left > .01) pass(r, this.fluff, null); if (this.c > .01 || this.b > .01) pass(r, this.chaos, null); if (this.st < 1.9) pass(r, this.hit, null); if (this.lt < .6) pass(r, this.cutl, null); r.autoClear = ac; }
}
