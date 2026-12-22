// Wave spectrum from Sierra Water 1.2.1 by Rehan (https://patch.gg/rehan/sierra-water), MIT licence, see licenses/sierra-water.txt.
// Adapted for Leviathan Vale: any pair of wavelengths, one travel direction, no hull probes, and a clock that slows for longer seas.
import * as T from 'three';
const rand = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const periods=[26.4,5.82];
export const waveBands=[
  {length:periods[0],peak:4.6,heading:0.48,spread:3.9,rms:.081},
  {length:periods[1],peak:.96,heading:.26,spread:2.25,rms:.051}
];
const tau=2*Math.PI,cutoff=.45;
export const dispersion=(k)=>Math.sqrt(9.81*k+.000074*k**3);
export const spatialFrequency=(i,n)=>i<n/2?i:i-n;

// Both bands use the long sea's peak for direction. The second band
// resolves the short tail while keeping its own radial energy spectrum.
const peakK=tau/waveBands[0].peak,peakRate=dispersion(peakK);
// Match the integrated power of max(cos(theta),0)^spread. Integrate one
// quadrant once at startup. Divide by sqrt(2*pi) for each Gaussian.
const branchMass=waveBands.map(({spread})=>{
  const step=Math.PI/1024;
  let sum=0;
  for(let i=0;i<512;i++)sum+=Math.cos((i+.5)*step)**spread;
  return sum*step/Math.sqrt(tau);
});

// Directional density relative to the band heading. The existing peak and
// return lobe survive. Shorter waves turn either side of the wind, using
// the wrapped pair in Grainger et al. (2023), Eq. 2.4 and Appendix A.
// The crossfade, finite split and widths are art-directed for this lake.
export function windSpread(ca,k,band){
  const {spread}=waveBands[band];
  let forward=Math.max(0,ca)**spread;
  const weight=smooth(1.15,2.75,k/peakK);
  if(weight>0){
    const inv=peakRate/dispersion(k);
    // At 45 degrees the pair contributes equal along- and crosswind
    // slope variance. Wider angles would make crosswind slopes dominate.
    const angle=Math.min(Math.PI/4,2*Math.exp(-2.12*inv));
    const width=.43-(.145/3)*(4*inv*inv-inv**8);
    const theta=Math.acos(Math.min(1,Math.max(-1,ca)));
    const a=(theta-angle)/width,b=(theta+angle)/width;
    const c=(theta+angle-tau)/width; // nearest wrap on [0,pi]
    const pair=(Math.exp(-.5*a*a)+Math.exp(-.5*b*b)+Math.exp(-.5*c*c))*branchMass[band]/width;
    forward+=weight*(pair-forward);
  }
  return .012+.96*forward+.08*Math.max(0,-ca)**(spread*.53);
}

export function waveSeeds(n,seed=3847103,fromLake=false) {
  const data=new Float32Array(4*n*n), random=rand(seed);
  const sign=fromLake?-1:1;
  waveBands.forEach(({length,peak,heading,rms},band)=>{
    const step=length/n,frequency=tau/length, kp=tau/peak;
    let slopeVariance=0;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=spatialFrequency(i,n),z=spatialFrequency(j,n);
      const m=Math.hypot(x,z);
      if(!m||m>=n*cutoff)continue;
      const k=frequency*m, ca=sign*(Math.cos(heading)*z+Math.sin(heading)*x)/m;
      const directional=windSpread(ca,k,band);
      // The two bands overlap gently. Suppress the high-frequency edge
      // before the Nyquist limit, where differences underresolve the slope.
      const taper=1-smooth(.24,cutoff,m/n);
      const density=directional*taper*taper*Math.exp(-1.28*(kp/k)**2)/(k**4);
      const amp=Math.sqrt(-2*Math.log(Math.max(1e-7,random()))*density);
      const phase=tau*random(), idx=4*(i+j*n)+2*band;
      data[idx]=amp*Math.cos(phase);
      data[idx+1]=amp*Math.sin(phase);
      const dx=Math.sin(tau*x/n)/step, dz=Math.sin(tau*z/n)/step;
      slopeVariance+=.5*amp*amp*(dx*dx+dz*dz);
    }
    const factor=rms/Math.sqrt(slopeVariance);
    for(let i=band*2;i<data.length;i+=4){
      data[i]*=factor; data[i+1]*=factor;
    }
  });
  return data;
}


export function createSpectrum(renderer,size=128,seed=3847103){
  const seeds=waveSeeds(size,seed);
  const init=new T.DataTexture(seeds,size,size,T.RGBAFormat,T.FloatType);
  init.needsUpdate=true;
  // Accumulating every butterfly in half precision introduced a small
  // systematic loss in low waves. Keep the two tiny scratch targets in
  // float32 and round just once to a filterable half-float height field.
  const scratch=(type=T.FloatType)=>new T.WebGLRenderTarget(size,size,{
    depthBuffer:false,type,format:T.RGFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,
    wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});
  const result=scratch(T.HalfFloatType),a=scratch(),b=scratch();
  result.texture.magFilter=T.LinearFilter;
  result.texture.minFilter=T.LinearFilter;
  const gradients=new T.WebGLRenderTarget(size,size,{depthBuffer:false,
    type:T.HalfFloatType,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,
    minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true});
  gradients.texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const camera=new T.Camera(), quad=new T.PlaneGeometry(2,2);
  const u={seed:{value:init},clock:{value:0},inputMap:{value:null},vertical:{value:false},
    lengthPair:{value:new T.Vector2(...periods)}, subsize:{value:2}};
  function pass(code){
    const material=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`const int n=${size};
        const float tau=6.283185307179586;
        uniform highp sampler2D seed, inputMap;
        uniform float clock;
        uniform vec2 lengthPair;
        uniform int subsize;
        uniform bool vertical;
        ${code}`});
    const mesh=new T.Mesh(quad,material);mesh.frustumCulled=false;
    return mesh;
  }
  const advance=pass(`
    vec4 amplitude(ivec2 k){
      vec4 a=texelFetch(seed,k,0);
      return a;
    }
    void main(){
      ivec2 uv0=ivec2(gl_FragCoord.xy);
      vec2 modes=vec2((uv0+ivec2(n/2))%n-ivec2(n/2));
      // The same circular support as waveSeeds. Skip the seed
      // lookups and phase rotation where both amplitudes are zero.
      if(dot(modes,modes)>=${(size*cutoff)**2}){
        gl_FragColor=vec4(0.,0.,0.,1.);
        return;
      }
      vec2 k=(tau*length(modes))/lengthPair;
      vec2 omega=sqrt(9.81*k+.000074*k*k*k);
      // For each band H(k)=.5*(A(k,t)+conj(A(-k,t))). Each pair
      // shares a dispersion rate but the two directions keep independent
      // seeds. Packing after projection preserves both real wave fields.
      vec4 a=amplitude(uv0),b=amplitude((ivec2(n)-uv0)%n);
      vec2 c=cos(omega*clock),s=sin(omega*clock);
      vec2 re=.5*((a.xz+b.xz)*c+(a.yw+b.yw)*s);
      vec2 im=.5*((a.yw-b.yw)*c-(a.xz-b.xz)*s);
      gl_FragColor=vec4(re.x-im.y,im.x+re.y,0.,1.);
    }`);
  // Fuse two radix-2 Stockham stages. In the second stage the two source
  // indices are n/2 apart, so their first-stage twiddles coincide. Fetch
  // four quarter-spaced entries and calculate the shared rotation once.
  const butterfly=pass(`
    vec2 turn(vec2 x, vec2 w){
      return x*w.x+vec2(-x.y,x.x)*w.y;
    }
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy);
      int i=vertical?p.y:p.x;
      ivec2 axis=vertical?ivec2(0,1):ivec2(1,0);
      if(subsize==2){
        // One initial pair for an odd number of log2 stages.
        ivec2 a=vertical?ivec2(p.x,i/2):ivec2(i/2,p.y);
        vec2 x=texelFetch(inputMap,a,0).rg;
        vec2 y=texelFetch(inputMap,a+axis*(n/2),0).rg;
        gl_FragColor=vec4((i%2==0)?x+y:x-y,0.,1.);
        return;
      }
      // Every Stockham span is a power of two. Removing the two
      // quadrant bits leaves the index of the first fetch.
      int mask=(subsize>>2)-1;
      int j=((i>>2)&~mask)|(i&mask);
      ivec2 a=vertical?ivec2(p.x,j):ivec2(j,p.y);
      ivec2 d=axis*(n/4);
      float phase=tau*float(i&(subsize-1))/float(subsize);
      vec2 w=vec2(cos(phase),sin(phase));
      vec2 w2=vec2(w.x*w.x-w.y*w.y,2.*w.x*w.y);
      vec2 even=texelFetch(inputMap,a,0).rg+turn(texelFetch(inputMap,a+2*d,0).rg,w2);
      vec2 odd=texelFetch(inputMap,a+d,0).rg+turn(texelFetch(inputMap,a+3*d,0).rg,w2);
      gl_FragColor=vec4(even+turn(odd,w),0.,1.);
    }`);
  const derivatives=pass(`
    vec2 h(ivec2 q){return texelFetch(inputMap,(q+ivec2(n))%n,0).rg;}
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy),d=ivec2(1,0);
      vec2 dx=h(p-d)-h(p+d);
      vec2 dz=h(p-d.yx)-h(p+d.yx);
      vec2 k=1.1*float(n)/lengthPair;
      gl_FragColor=.5+vec4(dx.x,dz.x,dx.y,dz.y)*k.xxyy;
    }`);
  const draw=(mesh,target)=>{
    renderer.setRenderTarget(target);
    renderer.render(mesh,camera);
  };
  let last=-1;
  function update(time){
    if(Math.abs(time-last)<.004)return;
    last=time;
    const old=renderer.getRenderTarget(),ac=renderer.autoClear;
    renderer.autoClear=false;
    u.clock.value=time;
    draw(advance,a);
    let source=a;
    for(let axis=0;axis<2;axis++) {
      u.vertical.value=axis!==0;
      for(let stride=size===128?2:4;stride<=size;stride*=4){
        u.subsize.value=stride;
        u.inputMap.value=source.texture;
        const dest=(stride===size&&axis===1)?result:(source===a?b:a);
        draw(butterfly,dest);
        source=dest;
      }
    }
    u.inputMap.value=result.texture;
    draw(derivatives,gradients);
    renderer.setRenderTarget(old);renderer.autoClear=ac;
  }
  return {texture:gradients.texture,update};
}
