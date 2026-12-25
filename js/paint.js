// The painter: finds which way the forms run, and lays every patch of the picture down as strokes along them.
// After Kyprianidis, Kang and Doellner, "Image and Video Abstraction by Anisotropic Kuwahara Filtering" (2009), and
// Kyprianidis, Semmo, Kang and Doellner, "Anisotropic Kuwahara Filtering with Polynomial Weighting Functions" (2010).
import * as THREE from 'three';
import { fs } from './pipeline.js';

const TENSOR = /* glsl */`uniform sampler2D tS;uniform vec2 uPx;vec3 f(vec2 d){return textureLod(tS,vU+d*uPx,0.).rgb;}
void main(){vec3 a=f(vec2(-1.,-1.)),b=f(vec2(0.,-1.)),c=f(vec2(1.,-1.)),d=f(vec2(-1.,0.)),e=f(vec2(1.,0.)),g=f(vec2(-1.,1.)),h=f(vec2(0.,1.)),i=f(vec2(1.,1.));vec3 x=(c+2.*e+i-a-2.*d-g)*.25,y=(g+2.*h+i-a-2.*b-c)*.25;o=vec4(dot(x,x),dot(y,y),dot(x,y),1.);if(bad(o))o=vec4(0.);}`;
const BLUR = /* glsl */`uniform sampler2D tS;uniform vec2 uPx;void main(){vec4 s=vec4(0.);float w=0.;for(int i=-5;i<=5;i++){float k=exp(-float(i*i)/9.);s+=textureLod(tS,vU+float(i)*uPx,0.)*k;w+=k;}o=s/w;}`;
const KUWA = /* glsl */`uniform sampler2D tS,tT;uniform vec4 uP; // px size, radius, hardness
void main(){vec3 t=textureLod(tT,vU,0.).rgb;float q=sqrt(max((t.x-t.y)*(t.x-t.y)+4.*t.z*t.z,0.)),l1=.5*(t.x+t.y+q),l2=.5*(t.x+t.y-q);vec2 v=vec2(l1-t.x,-t.z);float n=length(v);v=n>1e-9?v/n:vec2(0.,1.);float A=l1+l2>1e-7?(l1-l2)/(l1+l2):0.;
  float a=uP.z*clamp(1.+A,.1,2.),b=uP.z*clamp(1./(1.+A),.1,2.);mat2 SR=mat2(v.x/a*.5,-v.y/b*.5,v.y/a*.5,v.x/b*.5);
  int mx=int(sqrt(a*a*v.x*v.x+b*b*v.y*v.y)),my=int(sqrt(a*a*v.y*v.y+b*b*v.x*v.x));const float Z=.36,E=3.85;
  vec4 m[8];vec3 s[8];for(int k=0;k<8;k++){m[k]=vec4(0.);s[k]=vec3(0.);}
  {vec3 c=textureLod(tS,vU,0.).rgb;for(int k=0;k<8;k++){m[k]+=vec4(c,1.)*.125;s[k]+=c*c*.125;}}
  for(int y=0;y<=my;y++)for(int x=-mx;x<=mx;x++){if(y==0&&x<=0)continue;vec2 p=vec2(float(x),float(y)),r=SR*p;float d=dot(r,r);if(d>.25)continue;
    vec3 c1=textureLod(tS,vU+p*uP.xy,0.).rgb,c0=textureLod(tS,vU-p*uP.xy,0.).rgb;float w[8];float z,sum=0.;vec2 R=r*2.;float xx=Z-E*R.x*R.x,yy=Z-E*R.y*R.y;
    z=max(0.,R.y+xx);w[0]=z*z;z=max(0.,-R.x+yy);w[2]=z*z;z=max(0.,-R.y+xx);w[4]=z*z;z=max(0.,R.x+yy);w[6]=z*z;
    R=.70710678*vec2(R.x-R.y,R.x+R.y);xx=Z-E*R.x*R.x;yy=Z-E*R.y*R.y;z=max(0.,R.y+xx);w[1]=z*z;z=max(0.,-R.x+yy);w[3]=z*z;z=max(0.,-R.y+xx);w[5]=z*z;z=max(0.,R.x+yy);w[7]=z*z;
    for(int k=0;k<8;k++)sum+=w[k];float g=exp(-12.5*d)/max(sum,1e-6);for(int k=0;k<8;k++){float wk=w[k]*g;m[k]+=vec4(c1*wk,wk);s[k]+=c1*c1*wk;m[(k+4)&7]+=vec4(c0*wk,wk);s[(k+4)&7]+=c0*c0*wk;}}
  vec4 O=vec4(0.);for(int k=0;k<8;k++){vec3 c=m[k].rgb/m[k].w,e=abs(s[k]/m[k].w-c*c);float w=1./(1.+pow(uP.w*(e.r+e.g*.6+e.b*.6),4.));O+=vec4(c*w,w);}
  // bristles: grain pulled along the same directions
  float br=0.,bw=0.;vec2 pu=gl_FragCoord.xy;vec2 dir=v;for(int sd=-1;sd<=1;sd+=2){vec2 c=pu,dd=dir*float(sd);for(int i=0;i<8;i++){c+=dd*1.6;vec3 u=textureLod(tT,c*uP.xy,0.).rgb;float qq=sqrt(max((u.x-u.y)*(u.x-u.y)+4.*u.z*u.z,0.));vec2 w=vec2(.5*(u.x+u.y+qq)-u.x,-u.z);float wn=length(w);if(wn>1e-9){w/=wn;if(dot(w,dd)<0.)w=-w;dd=normalize(mix(dd,w,.6));}float k=1.-float(i)/9.;br+=(h21(floor(c/1.6)+7.)*.6+h21(floor(c/3.7)+91.)*.4)*k;bw+=k;}}
  o=vec4(O.rgb/max(O.a,1e-6),br/bw);if(bad(o))o=vec4(textureLod(tS,vU,0.).rgb,.5);}`;

export class Painter {
  constructor(r) { this.r = r; this.on = 0; const v2 = () => ({ value: new THREE.Vector2() }), t = () => ({ value: null }); this.a = { tS: t(), uPx: v2() }; this.b = { tS: t(), uPx: v2() }; this.c = { tS: t(), tT: t(), uP: { value: new THREE.Vector4(0, 0, 5, 200) } }; this.ten = fs(TENSOR, this.a); this.blu = fs(BLUR, this.b); this.kuw = fs(KUWA, this.c); this.w = 0; }
  size(w, h) { w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h)); if (this.w === w && this.h === h) return; this.w = w; this.h = h; for (const t of this.t || []) t.dispose(); const mk = (x, y) => new THREE.WebGLRenderTarget(x | 0, y | 0, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }); this.t = [mk(w / 2, h / 2), mk(w / 2, h / 2), mk(w, h)]; }
  // src: the finished picture before it is toned. st: { r: brush in thousandths of the height, q: how firmly strokes keep their edges }
  render(pass, src, ow, oh, st) { const r = this.r, k = Math.min(1, Math.sqrt(1.7e6 / (ow * oh))) * (st.scale || .72); this.size(ow * k, oh * k); const [t0, t1, t2] = this.t; this.a.tS.value = src; this.a.uPx.value.set(1 / t0.width, 1 / t0.height); pass(r, this.ten, t0); const s = Math.max(.6, t0.height / 400) * 1.8; this.b.tS.value = t0.texture; this.b.uPx.value.set(s / t0.width, 0); pass(r, this.blu, t1); this.b.tS.value = t1.texture; this.b.uPx.value.set(0, s / t0.height); pass(r, this.blu, t0); this.c.tS.value = src; this.c.tT.value = t0.texture; this.c.uP.value.set(1 / this.w, 1 / this.h, Math.max(2, st.r / 1000 * this.h), st.q || 160); pass(r, this.kuw, t2); return t2.texture; }
  get tensor() { return this.t[0].texture; }
}
