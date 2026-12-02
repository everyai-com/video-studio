// School ripple tank, ported from the anatomy skill's examples/ripple-tank for film. The dippers slide apart with gap, the knob and meter turn with freq, and two WebGL layers draw the strobed interference of 6 mm of water: lamp light, shadows and caustics on the paper, reflections and glass on the water.
// Stages (assemble order), assemblies (explode vectors) and controls are declared up front; draw(f, v) builds every
// solid at the current pose and control values. The waves are a pure function of t and the controls: two point sources
// at v.freq with the real capillary-gravity dispersion relation, seen by a strobe 0.75 Hz slower than the dippers.
// A frequency change can travel out from the dippers: pass v.from (the old Hz) and v.at (film seconds of the change)
// with v.freq; before v.at the water shows v.from, after it the new waves fill a disc growing at the group speed.

// ---------------------------------------------------------------- the model (examples/ripple-tank/model.mjs)
const WATER = { depth: 0.006, gravity: 9.81, tension: 0.0728, density: 998, index: 1.333, viscosity: 1.0e-6 };
const GLASS_N = 1.52;
const RANGE = { frequency: [8, 28], spacing: [20, 80] };
const BEAT = 0.75;     // the strobe runs this many Hz slower than the dippers: each wave seems to crawl out at 0.75 Hz
const SLOPE = 0.03;    // ka, the crests' steepness one wavelength out
const REACH = 24;
const omegaOf = (k) => { const { depth, gravity, tension, density } = WATER; return Math.sqrt((gravity * k + (tension / density) * k * k * k) * Math.tanh(k * depth)); };
function wavenumberOf(frequency) {
  const omega = 2 * Math.PI * frequency;
  let low = 1, high = 20000;
  for (let step = 0; step < 60; step++) { const mid = (low + high) / 2; if (omegaOf(mid) < omega) low = mid; else high = mid; }
  return (low + high) / 2;
}
function waveOf(frequency) {
  const k = wavenumberOf(frequency), lambda = (2 * Math.PI) / k, speed = (2 * Math.PI * frequency) / k;
  const h = 1e-3 * k, group = (omegaOf(k + h) - omegaOf(k - h)) / (2 * h);
  const { viscosity, depth } = WATER, omega = 2 * Math.PI * frequency;
  const damping = 2 * viscosity * k * k + (k * Math.sqrt((viscosity * omega) / 2)) / Math.sinh(2 * k * depth);
  return { frequency, k, lambda, speed, group, damping, decay: damping / group };
}
const nodalCount = (spacing, lambda) => 2 * Math.floor(spacing / lambda + 0.5);
const magnificationOf = (zLamp, zPaper, zWater) => (zLamp - zPaper) / (zLamp - zWater);
function causticOf(zLamp, zPaper, zWater, zFloor = zWater, zBed = zFloor) {
  const n = WATER.index;
  const bend = (zWater - zFloor) * (1 - 1 / n) + ((zFloor - zBed) * (n - 1)) / GLASS_N + (zBed - zPaper) * (n - 1);
  return bend / magnificationOf(zLamp, zPaper, zWater);
}
const amplitudeOf = (kMm) => SLOPE / kMm;
function stateOf(frequency, spacingMm, optics) {
  const wave = waveOf(frequency), lambdaMm = wave.lambda * 1000, kMm = wave.k / 1000, amplitude = amplitudeOf(kMm);
  return { frequency, spacing: spacingMm, lambdaMm, kMm, speed: wave.speed, group: wave.group, decay: wave.decay / 1000,
    nodal: nodalCount(spacingMm, lambdaMm), amplitude, focus: optics.caustic * amplitude * kMm * kMm, projected: lambdaMm * optics.magnification };
}
const readoutOf = (s) => `f ${s.frequency.toFixed(1)} Hz · λ ${(s.lambdaMm / 10).toFixed(2)} cm · d ${(s.spacing / 10).toFixed(1)} cm · ${s.nodal} nodal lines`;

// ---------------------------------------------------------------- geometry (examples/ripple-tank/build.mjs), world units are mm
const BASE_H = 16, FOOT_H = 7, Z_PAPER = 0.3;
const IN = { x: -150, y: -120, w: 300, d: 240, r: 0 };
const OUT = { x: -159, y: -129, w: 318, d: 258, r: 1.5 };
const FRAME = OUT.x + OUT.w - IN.x - IN.w;
const Z = { rail: 193, bed: 202, floor: 206, water: 212, rim: 218, top: 223 };
const LAMP = [0, 0, 612], LAMP_R = 1.5;
const SHADOW = (LAMP[2] - Z_PAPER) / (LAMP[2] - Z.bed);
const PAPER_HALF = [Math.ceil((OUT.w / 2) * SHADOW + 3), Math.ceil((OUT.d / 2) * SHADOW + 3)];
const PAPER = { x: -PAPER_HALF[0], y: -PAPER_HALF[1], w: PAPER_HALF[0] * 2, d: PAPER_HALF[1] * 2, r: 1.5 };
const MARGIN = 26;
const BASE = { x: PAPER.x - 58, y: PAPER.y - MARGIN, w: PAPER.w + 58 + MARGIN, d: PAPER.d + MARGIN * 2, r: 12 };
const BEAM_SPREAD = 0.94;
const XS = -70;
const BAR = { x: XS - 4, y: -66, w: 8, d: 132, r: 1 }, BAR_Z = Z.top + 2, BAR_H = 5;
const BEAM = { x: XS - 6, y: OUT.y - 4, w: 12, d: OUT.d + 8, r: 1.2 }, BEAM_Z = Z.top + 28, BEAM_H = 6;
const SPRING_Y = 56;
const BALL_R = 2.6, BALL_Z = Z.water + BALL_R - 0.9;
const CONTACT_R = Math.sqrt(BALL_R * BALL_R - (BALL_Z - Z.water) ** 2);
const MOTOR_Z = BAR_Z + BAR_H + 1.6 + 6, MOTOR_X = [XS - 10, XS + 8], ECCENTRIC_X = XS + 14.6;
const LEG_AT = [IN.w / 2 + 4.5, IN.d / 2 + 4.5];
const LEGS = [[LEG_AT[0], LEG_AT[1]], [-LEG_AT[0], LEG_AT[1]], [LEG_AT[0], -LEG_AT[1]], [-LEG_AT[0], -LEG_AT[1]]];
const LEG_R = 4.2, LEG_TOP = Z.rail - 6;
const POST = [172, BASE.y + 12], POST_R = 4.5;
const ARM_Z = LAMP[2] + 30, POST_TOP = ARM_Z + 16;
const BOX = { x: BASE.x + 8, y: 46, w: 44, d: 80, r: 4 }, BOX_Z = 2, BOX_TOP = BOX_Z + 24;
const KNOB = [BOX.x + 23, BOX.y + 56], METER = [BOX.x + 22, BOX.y + 22], SWITCH = [BOX.x + 36, BOX.y + 72], LED = [BOX.x + 8, BOX.y + 72];
const START = { frequency: 16, spacing: 50 };
const BEACH = 9, FOAM_PASS = 0.12, START_PHASE = 0.9;
const LABEL = { x: BASE.x + BASE.w - 20, y: 40, w: 13, d: 92, r: 1.5 };
const STRIP = { x: PAPER.x + 10, y: BASE.y + BASE.d - 18, w: PAPER.w - 20, d: 8, r: 1 };
const PLUG = [BOX.x + BOX.w, BOX.y + 40, BOX_Z + 9];
const LEFT_LEG = [-LEG_AT[0], LEG_AT[1]];
const RIM_Y = IN.y + IN.d + 2;
const CAP = 5.6;
const DEG = Math.PI / 180;
const OPTICS = { magnification: magnificationOf(LAMP[2], Z_PAPER, Z.water), caustic: causticOf(LAMP[2], Z_PAPER, Z.water, Z.floor, Z.bed) };
const FA = (f) => (-135 + (270 * (f - RANGE.frequency[0])) / (RANGE.frequency[1] - RANGE.frequency[0])) * DEG;
// a fixed draw order for the legs and feet (far to near at the rest camera, azimuth 35): identity per part index never changes with pose
const restDepth = ([x, y]) => x * Math.cos(35 * DEG) + y * Math.sin(35 * DEG);
const byRestDepth = (points) => [...points].sort((a, b) => restDepth(a) - restDepth(b));

// ---------------------------------------------------------------- the two WebGL layers (examples/ripple-tank/live.js)
// Upstream reads each source's wavenumber, phase lag and decay from a history texture so a frequency change travels out
// from the dippers. Here the field is analytic: within the disc r < c_g (t - at) the waves are at v.freq, outside it
// at v.from, blended over a wavelength (and smeared there, as a strobe smears a changing frequency).
const WAVE_GLSL = `
uniform vec2 uS1;uniform vec2 uS2;uniform float uPhase;uniform float uReach;
uniform vec4 uW1;uniform vec4 uW0;uniform vec3 uFront;
uniform float uSlope;uniform float uCaustic;uniform float uMag;
uniform vec4 uIn;uniform float uBeach;uniform vec4 uZ;uniform float uLight;uniform float uPale;uniform float uBed;uniform vec3 uLamp;uniform float uSpread;uniform vec3 uInk;uniform float uFade;
float gPx;vec2 gGrad;vec3 gHess;float gCurv;float gAmp;float gKA;float gMove;
float coneOf(vec3 p){float drop=uLamp.z-p.z;float spread=13.4+drop*uSpread;return 1.-smoothstep(spread*.72,spread,length(p.xy-uLamp.xy));}
float sdRect(vec2 p,vec4 r,float rad){vec2 c=.5*(r.xy+r.zw);vec2 h=.5*(r.zw-r.xy)-rad;vec2 q=abs(p-c)-h;return length(max(q,0.))+min(max(q.x,q.y),0.)-rad;}
float inRect(vec2 p,vec4 r,float rad,float soft){return 1.-smoothstep(-soft,soft,sdRect(p,r,rad));}
void wave(vec2 q,float r,float kE,float dec,float wgt,float scale){
  float fine=smoothstep(2.5,5.,6.2832/kE*scale/gPx);
  float inv=1./(r+uReach);
  float A=wgt*uFront.z*uSlope/kE*fine*sqrt((uReach+6.2832/kE)*inv)*exp(-r*dec);
  float a1=-.5*inv-dec;
  float a2=a1*a1+.5*inv*inv;
  float th=kE*r-uPhase;float cs=cos(th);float sn=sin(th);
  float g1=A*(a1*cs-kE*sn);
  float g2=A*(a2*cs-2.*a1*kE*sn-kE*kE*cs);
  vec2 n=q/r;float t=g1/r;
  gGrad+=g1*n;
  gHess+=vec3((g2-t)*n.x*n.x+t,(g2-t)*n.x*n.y,(g2-t)*n.y*n.y+t);
  gCurv+=A*kE*kE;
  gAmp+=A;
  gKA+=A*kE;
}
void source(vec2 p,vec2 s,float scale){
  vec2 q=p-s;float r=sqrt(dot(q,q)+4.);
  float edge=uFront.x*uW1.z;
  float wNew=1.-smoothstep(edge-uFront.y,edge+uFront.y,r);
  if(wNew>.002)wave(q,r,uW1.x,uW1.y,wNew,scale);
  if(wNew<.998)wave(q,r,uW0.x,uW0.y,1.-wNew,scale);
  gMove=max(gMove,4.*wNew*(1.-wNew)*uW1.w);
}
void field(vec2 p,float scale){
  gGrad=vec2(0.);gHess=vec3(0.);gCurv=0.;gAmp=0.;gKA=0.;gMove=0.;
  source(p,uS1,scale);source(p,uS2,scale);
  float w=smoothstep(0.,uBeach,-sdRect(p,uIn,0.));
  gGrad*=w;gHess*=w;gCurv*=w;gAmp*=w;gKA*=w;gMove*=w;
}
vec3 dither(vec3 c){
  float m=max(c.r,max(c.g,c.b));
  float n=(hash12(gl_FragCoord.xy)+hash12(gl_FragCoord.yx*1.37+17.)-1.)/255.;
  return max(c+n*smoothstep(0.,1.5/255.,m),0.);
}
`;

const PAPER_GLSL = `${WAVE_GLSL}
uniform vec4 uOut;uniform float uLampR;uniform vec4 uPaper;uniform vec4 uBase;uniform vec2 uRound;uniform vec4 uLegs;uniform vec3 uLegO;uniform vec4 uPost;
uniform vec4 uBar;uniform vec4 uBeam;uniform vec4 uMotor;uniform vec3 uHigh;uniform vec4 uBox;uniform float uBoxTop;uniform float uBlur;uniform vec3 uExpo;uniform vec3 uFoam;uniform vec4 uShow;
float gPen;
vec2 hitAt(vec3 q,float z){return uLamp.xy+(q.xy-uLamp.xy)*(uLamp.z-z)/(uLamp.z-q.z);}
float penAt(vec3 q,float z){return max(uLampR*(z-q.z)/(uLamp.z-q.z),gPen);}
float rodLight(vec3 q,vec2 c,float rad,float top){
  vec2 ab=uLamp.xy-q.xy;float h=(top-q.z)/(uLamp.z-q.z);
  float t=clamp(dot(c-q.xy,ab)/max(dot(ab,ab),1e-4),0.,h);
  float pen=max(uLampR*t,gPen);
  return smoothstep(rad-pen,rad+pen,length(q.xy+ab*t-c));
}
float legClear(vec3 q,vec2 c){
  vec3 v=towardViewer();
  float top=(uLegs.w-q.z)/v.z;
  float t=clamp(dot(c-q.xy,v.xy)/max(dot(v.xy,v.xy),1e-4),0.,top);
  return smoothstep(uLegs.z+3.,uLegs.z+7.,length(q.xy+v.xy*t-c));
}
float causticAt(vec2 u){
  vec2 u0=u;
  field(u0,uMag);u0=u-uCaustic*gGrad;
  field(u0,uMag);u0=u-uCaustic*gGrad;
  field(u0,uMag);
  float c=uCaustic;
  float J=(1.+c*gHess.x)*(1.+c*gHess.z)-c*c*gHess.y*gHess.y;
  float b=sqrt(uBlur*uBlur+pow(.55*gPx/uMag,2.)+pow(.5*gMove,2.));
  float e=.6*pow(max(gKA/max(gAmp,1e-6)*b,1e-4),.6667);
  return sqrt(1.+e*e)/sqrt(J*J+e*e);
}
float lampAt(vec3 q){
  vec3 d=uLamp-q;float fall=pow(max(d.z,0.)/length(d),3.)*coneOf(q);
  float through=inRect(hitAt(q,uZ.y),uIn,0.,penAt(q,uZ.y));
  through*=mix(uFoam.z,1.,inRect(hitAt(q,uFoam.x),uIn+vec4(uFoam.y,uFoam.y,-uFoam.y,-uFoam.y),0.,max(penAt(q,uFoam.x),uFoam.y*.5)));
  float open=1.-inRect(hitAt(q,uZ.w),uOut,1.5,penAt(q,uZ.w));
  through*=uShow.y;open=mix(1.,open,uShow.y);
  float caustic=1.;
  if(through>.001)caustic=causticAt(hitAt(q,uZ.z));
  vec2 lo=uLegO.xy;
  float legs=rodLight(q,vec2(uLegs.x,uLegs.y)+lo,uLegs.z,uLegs.w)*rodLight(q,vec2(-uLegs.x,uLegs.y)+lo,uLegs.z,uLegs.w)*rodLight(q,vec2(uLegs.x,-uLegs.y)+lo,uLegs.z,uLegs.w)*rodLight(q,vec2(-uLegs.x,-uLegs.y)+lo,uLegs.z,uLegs.w);
  float shade=mix(1.,legs,uShow.x);
  shade*=rodLight(q,uPost.xy,uPost.z,uPost.w);
  float bridge=(1.-.96*inRect(hitAt(q,uHigh.x),uBar,1.,penAt(q,uHigh.x)))*(1.-.96*inRect(hitAt(q,uHigh.y),uBeam,1.,penAt(q,uHigh.y)))*(1.-.96*inRect(hitAt(q,uHigh.z),uMotor,3.,penAt(q,uHigh.z)));
  shade*=mix(1.,bridge,uShow.z);
  shade*=mix(1.,1.-.96*inRect(hitAt(q,uBoxTop),uBox,4.,penAt(q,uBoxTop)),uShow.w);
  return fall*shade*(through*caustic*mix(.6,1.1,clamp(caustic-1.,0.,1.))*.9+open);
}
void main(){
  vec2 vb=vbOf(gl_FragCoord.xy);
  gPx=pixelOf()/uCam.z;
  float soft=.7*gPx;
  vec3 q=onFloor(vb,uZ.x);
  vec3 s=onFloor(vb,uZ.z);
  float wet=inRect(s.xy,uIn,0.,soft)*uShow.y;
  vec2 shift=vec2(0.);
  if(wet>.001){
    field(s.xy,1.);
    vec3 n=normalize(vec3(-gGrad,1.));
    vec3 d=-towardViewer();
    vec3 inWater=refract(d,n,1./1.333);
    vec3 flatWater=refract(d,vec3(0.,0.,1.),1./1.333);
    vec3 below=refract(inWater,vec3(0.,0.,1.),1.333);
    shift=(inWater.xy/-inWater.z-flatWater.xy/-flatWater.z)*(uZ.z-uBed)+(below.xy/-below.z-d.xy/-d.z)*(uBed-uZ.x);
    vec2 lo=uLegO.xy;
    float clear=legClear(q,vec2(uLegs.x,uLegs.y)+lo)*legClear(q,vec2(-uLegs.x,uLegs.y)+lo)*legClear(q,vec2(uLegs.x,-uLegs.y)+lo)*legClear(q,vec2(-uLegs.x,-uLegs.y)+lo);
    shift*=wet*mix(1.,clear,uShow.x);
  }
  q.xy+=shift;
  float stretch=1.+8.*length(shift)/max(uZ.z-uZ.x,1.);
  gPen=1.5*soft*max(stretch,1.);
  float base=inRect(q.xy,uBase,uRound.y,soft);
  if(base<.001){gl_FragColor=vec4(0.);return;}
  float paper=inRect(q.xy,uPaper,uRound.x,soft);
  float e=lampAt(q)*mix(1.,.84,wet);
  if(uPale>.5){
    float lit=mix(1.-.05*exp(-e),1.-uExpo.x/(1.+pow(e/uExpo.y,uExpo.z)),paper);
    float off=(1.-mix(.95,1.-uExpo.x,paper))/.89*base;
    float ink=mix(off,(1.-lit)/.89*base,uLight)*uFade;
    gl_FragColor=vec4(dither(uInk*ink),ink);
  }else{
    float glow=(1.-exp(-uExpo.x*e))*mix(.34,.92,paper)*base*uLight*uFade;
    vec3 c=dither(vec3(glow));
    gl_FragColor=vec4(c,c.r);
  }
}`;

const WATER_GLSL = `${WAVE_GLSL}
uniform vec2 uNear;uniform vec2 uFar;uniform float uContact;uniform float uFloor;uniform float uRim;uniform float uTop;uniform vec4 uEnv;uniform vec3 uGlint;uniform float uTint;uniform vec4 uWall;uniform vec2 uGlass;
float beamAt(vec2 vb){
  float sum=0.;
  float jitter=hash12(gl_FragCoord.xy);
  for(int i=0;i<28;i++){
    float z=mix(uTop+1.,uLamp.z,(float(i)+jitter)/28.);
    vec3 p=onFloor(vb,z);
    float drop=uLamp.z-z;
    sum+=coneOf(p)*smoothstep(0.,16.,drop)/(1.+drop*drop/6400.);
  }
  return sum/28.;
}
float envAt(vec3 r,float blur){
  float el=asin(clamp(r.z,-1.,1.));
  float w=sqrt(uEnv.w*uEnv.w+blur*blur);
  float g=sqrt(uGlint.y*uGlint.y+blur*blur);
  float glint=(uGlint.y/g)*exp(-pow((el-asin(uCam.z)-uGlint.x)/g,2.));
  return mix(uEnv.x,uEnv.y,smoothstep(-w,w,el-asin(uCam.z)))+uEnv.z*smoothstep(-.3,1.2,el)+uGlint.z*glint;
}
float lineAt(float x,float at,float width){return exp(-pow((x-at)/width,2.))/(width*1.772);}
vec3 wallX(vec2 vb,float x){return abs(uCam.y)>.002?onWallX(vb,x):vec3(0.,1e5,1e5);}
vec3 wallY(vec2 vb,float y){return abs(uCam.x)>.002?onWallY(vb,y):vec3(1e5,0.,1e5);}
void main(){
  vec2 vb=vbOf(gl_FragCoord.xy);
  float px=pixelOf();
  gPx=px/uCam.z;
  float soft=.7*gPx;
  vec3 s=onFloor(vb,uZ.z);
  float wet=inRect(s.xy,uIn,0.,soft);
  vec3 v=towardViewer();
  float add=0.;
  float tint=0.;
  if(wet>.001){
    field(s.xy,1.);
    float lc=max(2.2,1.6*gPx);
    vec4 dw=vec4(s.x-uIn.x,uIn.z-s.x,s.y-uIn.y,uIn.w-s.y);
    vec4 tilt=1.1*exp(-max(dw,0.)/lc);
    vec2 g=-gGrad+vec2(tilt.x-tilt.y,tilt.z-tilt.w);
    vec3 n=normalize(vec3(g,1.));
    float cosI=max(dot(n,v),0.);
    float fres=.02+.98*pow(1.-cosI,5.);
    vec3 r=reflect(-v,n);
    float spread=2.*gPx*(gCurv+dot(tilt,vec4(1.))/lc);
    float refl=fres*envAt(r,spread);
    float flat0=(.02+.98*pow(1.-uCam.z,5.))*envAt(vec3(-v.xy,v.z),0.);
    float rw=max(.45,1.2*soft);
    float rc=uContact+rw;
    float ring=(exp(-pow((length(s.xy-uS1)-rc)/rw,2.))+exp(-pow((length(s.xy-uS2)-rc)/rw,2.)))*(.45/rw)*uFront.z;
    float lift=uPale>.5?max(refl-flat0,0.)/.15:refl;
    float sink=uPale>.5?max(flat0-refl,0.)/.74:0.;
    add+=(lift+ring*.12)*wet;
    tint+=(uTint+sink+ring*.05)*wet;
  }
  float pz=px/uCam.w;
  float sz=.7*pz;
  vec3 bx=wallX(vb,uNear.x);
  vec3 by=wallY(vb,uNear.y);
  float alongX=window(bx.y,uIn.y,uIn.w,.7*px/max(abs(uCam.y),.05));
  float alongY=window(by.x,uIn.x,uIn.z,.7*px/max(abs(uCam.x),.05));
  float bandX=window(bx.z,uFloor,uZ.z,sz)*alongX;
  float bandY=window(by.z,uFloor,uZ.z,sz)*alongY;
  float band=max(bandX,bandY);
  vec3 fx=wallX(vb,uFar.x);
  vec3 fy=wallY(vb,uFar.y);
  float glass=max(window(bx.z,uZ.z,uRim,sz)*alongX,window(by.z,uZ.z,uRim,sz)*alongY);
  glass=max(glass,max(window(fx.z,uZ.z,uRim,sz)*window(fx.y,uIn.y,uIn.w,.7*px/max(abs(uCam.y),.05)),window(fy.z,uZ.z,uRim,sz)*window(fy.x,uIn.x,uIn.z,.7*px/max(abs(uCam.x),.05))));
  add+=glass*uGlass.x;
  tint+=glass*uGlass.y;
  float lw=max(.45,.9*pz);
  float lip=max(lineAt(bx.z,uZ.z+.5,lw)*alongX,lineAt(by.z,uZ.z+.5,lw)*alongY)*1.2;
  float sole=max(lineAt(bx.z,uFloor+.3,lw)*alongX,lineAt(by.z,uFloor+.3,lw)*alongY)*1.2;
  add+=band*uWall.x+(lip+sole*.35)*uWall.z;
  tint+=band*uWall.y+(lip+sole*.35)*uWall.w;
  if(uPale<.5)add+=tonemap(vec3(beamAt(vb)*.16),1.).r*.9;
  add=max(add,0.);tint=clamp(tint,0.,.9);
  float a=add+tint;
  float over=max(a,1.);
  vec3 c=dither(vec3(add)+uInk*tint)/over;
  gl_FragColor=vec4(c,a/over)*uLight*uFade;
}`;

// how far each assembly has landed (mean opacity of its parts this frame), for the shaders: the water and the light
// appear with the parts that make them. Read from the runtime's frame (ctx.fig.frame.drop); 1 when nothing is building.
function shownOf(ctx) {
  const fig = ctx.fig, drop = fig && fig.frame && fig.frame.drop;
  if (!drop || !fig.parts) return () => 1;
  const sum = {}, n = {};
  fig.parts.forEach((p, i) => { if (!p.count || !drop[i]) return; sum[p.asm] = (sum[p.asm] || 0) + drop[i].o; n[p.asm] = (n[p.asm] || 0) + 1; });
  return (a) => (n[a] ? sum[a] / n[a] : 1);
}
const ramp = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const paleOf = (ctx) => !(ctx.fig && ctx.fig.el && ctx.fig.el.getAttribute('data-theme') === 'dark');

// every uniform both layers read, at this frame: geometry rides each assembly's offset (assemble drops, explode)
function uniformsOf(ctx) {
  const v = ctx.v, t = ctx.t || 0, pale = paleOf(ctx), shown = shownOf(ctx);
  const o = (a) => ctx.offset(a) || [0, 0, 0];
  const ob = o('base'), os = o('stand'), ot = o('tank'), obr = o('bridge'), ol = o('lamp'), ox = o('box');
  const gap = v.gap ?? START.spacing, freq = v.freq ?? START.frequency;
  const now = stateOf(freq, gap, OPTICS);
  const changing = v.from != null && v.at != null && v.from !== freq;
  const before = changing ? stateOf(v.from, gap, OPTICS) : now;
  const show = { stand: ramp(shown('stand'), 0.5, 1), tank: ramp(shown('tank'), 0.5, 1), bridge: ramp(shown('bridge'), 0.5, 1), box: ramp(shown('box'), 0.5, 1), lamp: ramp(shown('lamp'), 0.7, 1), base: ramp(shown('base'), 0.3, 1) };
  // the dippers make waves only while they touch the water: the bridge has landed and sits where the tank is
  const dip = show.bridge * show.tank * Math.max(0, 1 - Math.abs(obr[2] - ot[2]) / 3);
  const rect = (r, d) => [r.x + d[0], r.y + d[1], r.x + r.w + d[0], r.y + r.d + d[1]];
  const box4 = (a, d) => [a[0] + d[0], a[1] + d[1], a[2] + d[0], a[3] + d[1]];
  const tz = ot[2];
  const P = ctx.P, az = (P.azimuth ?? 35) * DEG;
  const vx = Math.cos(az), vy = Math.sin(az);   // toward the viewer: the near walls face it
  const inside = rect(IN, ot);
  return {
    uS1: [XS + obr[0], -gap / 2 + obr[1]], uS2: [XS + obr[0], gap / 2 + obr[1]],
    uPhase: (2 * Math.PI * BEAT * t + START_PHASE) % (2 * Math.PI),
    uReach: REACH, uSlope: SLOPE, uCaustic: OPTICS.caustic, uMag: OPTICS.magnification,
    uW1: [now.kMm, now.decay, now.group * 1000, changing ? Math.abs(now.lambdaMm - before.lambdaMm) : 0],
    uW0: [before.kMm, before.decay, before.group * 1000, 0],
    uFront: [changing ? t - v.at : 1e4, Math.max(now.lambdaMm, before.lambdaMm) * 0.75, dip],
    uIn: inside, uBeach: BEACH, uZ: [Z_PAPER + ob[2], Z.rail + tz, Z.water + tz, Z.bed + tz],
    uLight: (v.lamp ?? 1) * show.lamp, uPale: pale ? 1 : 0, uBed: Z.bed + tz,
    uLamp: [LAMP[0] + ol[0], LAMP[1] + ol[1], LAMP[2] + ol[2]], uSpread: BEAM_SPREAD,
    uInk: pale ? [0.11, 0.11, 0.12] : [0.02, 0.025, 0.03],
    // paper
    uOut: rect(OUT, ot), uLampR: LAMP_R, uPaper: rect(PAPER, ob), uBase: rect(BASE, ob), uRound: [PAPER.r, BASE.r],
    uLegs: [LEG_AT[0], LEG_AT[1], LEG_R, Z.rail + os[2]], uLegO: os, uPost: [POST[0] + ol[0], POST[1] + ol[1], POST_R, POST_TOP + ol[2]],
    uBar: box4([BAR.x - 1.6, BAR.y, BAR.x + BAR.w + 1.6, BAR.y + BAR.d], obr), uBeam: rect(BEAM, obr),
    uMotor: box4([MOTOR_X[0] - 1.6, -6, ECCENTRIC_X, 6], obr),
    uHigh: [BAR_Z + BAR_H / 2 + obr[2], BEAM_Z + BEAM_H / 2 + obr[2], MOTOR_Z + obr[2]],
    uBox: rect(BOX, ox), uBoxTop: BOX_TOP + ox[2],
    uBlur: (0.5 * LAMP_R * (Z.water - Z_PAPER)) / (LAMP[2] - Z_PAPER),
    uExpo: pale ? [0.3, 0.7, 2.4] : [0.55, 0, 0],
    uFoam: [(Z.floor + Z.water) / 2 + tz, BEACH / 2, FOAM_PASS],
    uShow: [show.stand, show.tank, show.bridge, show.box],
    // water
    uNear: [vx >= 0 ? inside[2] : inside[0], vy >= 0 ? inside[3] : inside[1]], uFar: [vx >= 0 ? inside[0] : inside[2], vy >= 0 ? inside[1] : inside[3]],
    uContact: CONTACT_R + 0.35, uFloor: Z.floor + tz, uRim: Z.rim + tz, uTop: Z.top + tz,
    uEnv: pale ? [0.3, 1, 0, 0.02] : [0.04, 6, 0.3, 0.02], uGlint: pale ? [0.035, 0.006, 3] : [0.035, 0.006, 26],
    uTint: pale ? 0.06 : 0.08, uWall: pale ? [0, 0.2, 0, 0.45] : [0.05, 0.16, 0.5, 0], uGlass: pale ? [0, 0.05] : [0.02, 0.03],
    _show: show,
  };
}
const PAPER_U = (ctx) => { const u = uniformsOf(ctx); u.uFade = u._show.base; delete u._show; return u; };
const WATER_U = (ctx) => { const u = uniformsOf(ctx); u.uFade = u._show.tank; delete u._show; return u; };

figure({
  name: 'ripple-tank',
  width: 720, height: 730,
  bounds: [
    [BASE.x, BASE.y, -BASE_H - FOOT_H], [BASE.x + BASE.w, BASE.y, -BASE_H - FOOT_H], [BASE.x, BASE.y + BASE.d, -BASE_H - FOOT_H], [BASE.x + BASE.w, BASE.y + BASE.d, -BASE_H - FOOT_H],
    [BASE.x, BASE.y, 0], [BASE.x + BASE.w, BASE.y, 0], [BASE.x, BASE.y + BASE.d, 0], [BASE.x + BASE.w, BASE.y + BASE.d, 0],
    [0, 0, ARM_Z + 10], [POST[0] - 6, POST[1] - 6, POST_TOP + 3], [POST[0] + 6, POST[1] + 6, POST_TOP + 3],
    [BEAM.x, BEAM.y, BEAM_Z + BEAM_H], [BEAM.x + BEAM.w, BEAM.y + BEAM.d, BEAM_Z + BEAM_H],
  ],
  camera: { azimuth: 35, elevation: 44, pad: 60 },
  pivot: [0, 0, 160],
  stages: ['Base and paper', 'Legs', 'Tank', 'Bridge and dippers', 'Lamp', 'Control box'],
  assemblies: {
    base: { move: [0, 0, -70] },
    stand: { move: [0, 0, 14] },
    tank: { move: [0, 0, 96] },
    bridge: { move: [0, 0, 190] },
    lamp: { move: [40, -70, 150] },
    box: { move: [-110, 0, 24] },
  },
  explodeOrder: ['lamp', 'bridge', 'tank', 'box', 'stand', 'base'],
  controls: {
    freq: { value: START.frequency, min: RANGE.frequency[0], max: RANGE.frequency[1] },   // Hz, the dippers and the knob
    gap: { value: START.spacing, min: RANGE.spacing[0], max: RANGE.spacing[1] },          // mm between the dippers
    lamp: { value: 1, min: 0, max: 1 },                                                    // the strobe lamp, off → on
  },
  focus: {
    dippers: [XS, 0, Z.water + 6],
    paper: [-40, 60, Z_PAPER],
    knob: [KNOB[0], KNOB[1], BOX_TOP + 6],
    lamp: [LAMP[0], LAMP[1], LAMP[2] + 10],
  },
  meta: {
    RANGE, BEAT, OPTICS, stateOf,
    readout: (v) => readoutOf(stateOf(v.freq ?? START.frequency, v.gap ?? START.spacing, OPTICS)),
    caption: `Two dippers 5 cm apart touch 6 mm of water at 16 Hz, and the lamp draws their ${nodalCount(50, waveOf(16).lambda * 1000)} nodal lines on the paper ${((Z.water - Z_PAPER) / 10).toFixed(1)} cm below at ${OPTICS.magnification.toFixed(2)}× life size.`,
    // film: ANAT.operate(fig, { freq: 24, from: 16, at: C.timeOf(beat) }) sends the new frequency out from the dippers
    travel: 'v.from (old Hz) + v.at (film s of the change): the new waves fill a disc growing at the group speed',
  },

  shaders: {
    paper: { layer: 'between', frag: PAPER_GLSL, uniforms: PAPER_U, visible: (ctx) => shownOf(ctx)('base') > 0.3 },
    water: { layer: 'between', frag: WATER_GLSL, uniforms: WATER_U, visible: (ctx) => (ctx.v.lamp ?? 1) > 0 && shownOf(ctx)('tank') > 0.5 && shownOf(ctx)('lamp') > 0.7 },
  },

  draw(f, v) {
    const { k, P } = f, G = k.G, at = f.at;
    const V = G.viewOf(P);
    const gap = v.gap, half = gap / 2;
    const UP = (o) => G.frameOf(o, [0, 0, 1], [1, 0, 0], [0, 1, 0]);
    const boxF = (F, s0, s1, r) => {
      const pts = [];
      for (const s of [s0, s1]) for (let j = 0; j < 8; j++) pts.push(f.on(F, s, r * Math.cos(j * Math.PI / 4), r * Math.sin(j * Math.PI / 4)));
      const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (const p of pts) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], p[i]); b[i + 3] = Math.max(b[i + 3], p[i]); }
      return b;
    };
    const disc = (F, s0, s1, r, o = {}) => f.solid(G.disc(s0, s1, r, F, P, o.bevel ? { bevel: o.bevel } : {}), f.on(F, (s0 + s1) / 2, 0, 0), { box: boxF(F, s0, s1, r), tone: o.tone || 'mid', crease: o.crease, lit: o.lit });
    const slab = (plan, z, h, steps = 3, bevel = 0.5, o = {}) => f.slab(plan, z, h, { steps, bevel, ...o });
    const sphere = (c, r, o) => {
      const profile = [];
      for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (i / 12) * Math.PI; profile.push([r * Math.sin(a), r * Math.cos(a), 1]); }
      return f.lathe(profile, UP(c), { steps: 28, ...o });
    };
    const screwX = (c, r, length, tone = 'mid') => {
      const F = G.frameAlong(c, [1, 0, 0]);
      disc(F, 0, length * 0.4, r * 0.45, { tone });
      disc(F, length * 0.4, length, r, { tone });
      f.line(G.ribsOf(F, length * 0.4 + 0.3, length - 0.3, r, 14, P), { tone: 'lo' });
    };
    // a polyline cut into runs by a classifier (shared end points keep a cable continuous); the cut is in world space,
    // so every pose makes the same runs
    const runsBy = (points, cls) => {
      const out = [];
      let cur = null;
      points.forEach((p, i) => {
        const c = cls(p, i);
        if (!cur || cur.c !== c) { const prev = cur && cur.pts[cur.pts.length - 1]; cur = { c, pts: prev ? [prev] : [] }; out.push(cur); }
        cur.pts.push(p);
      });
      return out.filter((r) => r.pts.length > 1);
    };
    // a cable: the kit's tube, cut into short runs first (tubePieces is quadratic in a run's length), one part
    const EMPTY = { fill: '', shades: [], top: '', outline: '', crease: '' };
    const cable = (points, bend, o = {}) => {
      const total = G.pathLength(points), n = Math.max(1, Math.ceil(total / 24)), pieces = [];
      for (let i = 0; i < n; i++) pieces.push(...k.T.tubePieces(G.cut(points, (total * i) / n, (total * (i + 1)) / n), 1.1, P, { maxLength: o.maxLength ?? 18, spacing: 1.2, caps: [i === 0, i === n - 1] }));
      pieces.sort((a, b) => k.depthOf(a.mid, P) - k.depthOf(b.mid, P));
      const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (const p of points) for (let j = 0; j < 3; j++) { b[j] = Math.min(b[j], p[j] - 1.1); b[j + 3] = Math.max(b[j + 3], p[j] + 1.1); }
      f.solid(EMPTY, [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], { box: b, crease: 'none' });
      f.raw(pieces.map((q) => k.T.tubeSvg(q, { tone: 'mid' })).join(''));
    };
    const glass = (plan, z, h) => {
      const p = k.slabOf(plan, z, h, P, 1, 0);
      f.solid({ fill: '', shades: [], top: '', outline: p.outline + p.crease, crease: '' }, [plan.x + plan.w / 2, plan.y + plan.d / 2, z + h / 2], { box: [plan.x, plan.y, z, plan.x + plan.w, plan.y + plan.d, z + h], tone: 'faint', crease: 'none' });
    };

    // ------------------------------------------------ Base and paper (back layer: under the lamp light on the paper)
    // the lamp cable drops off the back edge of the base, behind it
    const ARM_U = G.unit3([LAMP[0] - POST[0], LAMP[1] - POST[1], 0]);
    const ARM_N = [-ARM_U[1], ARM_U[0], 0];
    const ARM_LENGTH = Math.hypot(LAMP[0] - POST[0], LAMP[1] - POST[1]);
    const FACING = Math.sign(-(ARM_N[0] * Math.cos(35 * DEG) + ARM_N[1] * Math.sin(35 * DEG))) || 1;   // rest camera: the knob side stays fixed
    const onArm = (a, b, z = 0) => [POST[0] + ARM_U[0] * a + ARM_N[0] * b, POST[1] + ARM_U[1] * a + ARM_N[1] * b, z];
    const armRing = (a0, a1, b0, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([a, b]) => onArm(a, b).slice(0, 2));
    const cableFoot = onArm(-16, 0, 1.2);
    const lampLow = runsBy(G.fillet([
      onArm(-6, 0, ARM_Z + 2), onArm(-11.5, 0, ARM_Z - 1), onArm(-7.6, 0, ARM_Z - 12), onArm(-7.6, 0, 12), onArm(-14, 0, 5), cableFoot,
      [cableFoot[0] + 1, BASE.y + 4, 1.2], [cableFoot[0] + 1.4, BASE.y - 2.6, -1.4], [cableFoot[0] + 1.6, BASE.y - 3, -12],
    ], 3, 8), (p) => (p[1] < BASE.y - 0.2 ? 'back' : 'up'));
    f.stage('Lamp').assembly('lamp');
    for (const r of lampLow.filter((r) => r.c === 'back')) cable(r.pts, 3, { maxLength: 8 });

    f.stage('Base and paper').assembly('base');
    const shadow = f.halo(BASE, -BASE_H - FOOT_H, BASE_H);
    const FEET = byRestDepth([...k.corners(BASE, 28), [BASE.x + BASE.w / 2, BASE.y + 28], [BASE.x + BASE.w / 2, BASE.y + BASE.d - 28], [BASE.x + 28, 0], [BASE.x + BASE.w - 28, 0]]);
    for (const [x, y] of FEET) {
      f.cyl(x, y, 10, -BASE_H - FOOT_H, 2, { steps: 28, tone: 'lo' });
      f.cyl(x, y, 8, -BASE_H - FOOT_H + 2, FOOT_H - 2, { steps: 28 });
    }
    f.slab(BASE, -BASE_H, BASE_H, { steps: 8, bevel: 1.6, first: true, shadow });
    f.line(k.planOutline(k.insetPlan(BASE, 6), 0, P), { tone: 'lo' });
    const BASE_SCREWS = k.corners(BASE, 14);
    f.line(BASE_SCREWS.map(([x, y]) => k.ring(x, y, 2.8, 0, P, 16)).join(''), { tone: 'lo' });
    f.dots(BASE_SCREWS.map(([x, y]) => [x, y, 0]), { size: 0.55 });
    const SIDE = k.sideTicks(BASE.y + 26, BASE.y + BASE.d - 26, 10, 5, BASE.x + BASE.w, -2.6, [2.6, 5.2], P, 'y');
    f.line(SIDE.minor, { tone: 'lo' }).line(SIDE.major, { tone: 'mid' });
    f.slab(STRIP, 0, 0.8, { steps: 3, tone: 'lo', crease: 'none' });
    const TICKS = k.topTicks(STRIP.x + 5, STRIP.x + STRIP.w - 5, 5, 5, STRIP.y + 0.9, 0.8, [2.2, 4.4], P);
    f.line(TICKS.minor, { tone: 'lo' }).line(TICKS.major, { tone: 'mid' });
    f.dots([[STRIP.x + 2.4, STRIP.y + 4, 0.8], [STRIP.x + STRIP.w - 2.4, STRIP.y + 4, 0.8]], { size: 0.45 });
    f.slab(LABEL, 0, 1, { steps: 3 });
    f.line(k.planOutline(k.insetPlan(LABEL, 1.8), 1, P), { tone: 'faint' });
    f.text(k.topMatrix([LABEL.x + 8.4, LABEL.y + LABEL.d - 7], 1, P, 'y'), 'RIPPLE TANK', { size: 4.6, tone: 'lo' });
    f.line([0, 1].map((row) => k.onTop([[LABEL.x + 3.6 + row * 2.6, LABEL.y + 7], [LABEL.x + 3.6 + row * 2.6, LABEL.y + (row ? 21 : 28)]], 1, P)).join(''), { tone: 'lo', free: true });
    f.dots([[LABEL.x + LABEL.w / 2, LABEL.y + 2.8, 1], [LABEL.x + LABEL.w / 2, LABEL.y + LABEL.d - 2.8, 1]], { size: 0.45 });
    f.slab(PAPER, 0, Z_PAPER, { steps: 3, tone: 'lo', flat: true, crease: 'none' });
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const cx = (sx > 0 ? PAPER.x + PAPER.w : PAPER.x) - sx * 2, cy = (sy > 0 ? PAPER.y + PAPER.d : PAPER.y) - sy * 2;
      const along = [sx / Math.SQRT2, -sy / Math.SQRT2], across = [sx / Math.SQRT2, sy / Math.SQRT2];
      const ring = [[-10, -3.6], [10, -3.6], [10, 3.6], [-10, 3.6]].map(([a, b]) => [cx + along[0] * a + across[0] * b, cy + along[1] * a + across[1] * b]);
      f.prism(ring, Z_PAPER, 0.2, { tone: 'faint', flat: true, crease: 'none' });
    }

    // ------------------------------------------------ everything above the paper paints over the light (front layer)
    f.layer('front');

    // the lamp: post, arm, rod and shade, with its cable down the post
    f.stage('Lamp').assembly('lamp');
    for (const r of lampLow.filter((r) => r.c === 'up')) cable(r.pts, 3, { maxLength: 8 });
    f.cyl(POST[0], POST[1], 9.6, 0, 3.6, { steps: 40, bevel: 0.8 });
    f.dots(G.dotsOf(UP([POST[0], POST[1], 0]), 3.6, 7.6, 6, P, { all: true }), { size: 0.45, flat: true });
    f.cyl(POST[0], POST[1], 6.4, 3.6, 4.4, { steps: 28 });
    f.cyl(POST[0], POST[1], POST_R, 8, ARM_Z - 6 - 8, { steps: 28, crease: 'none', anchor: [POST[0], POST[1], 120] });
    f.line([140, 280, 420].map((z) => k.sideArc(POST[0], POST[1], POST_R, z, P, 16)).join(''), { tone: 'faint' });
    f.prism(armRing(-8, 8, -8, 8), ARM_Z - 6, 16, { bevel: 0.6 });
    f.dots([onArm(-5, -5, ARM_Z + 10), onArm(5, 5, ARM_Z + 10)], { size: 0.45 });
    {
      const F = G.frameAlong(onArm(0, 8 * -FACING, ARM_Z + 2), G.mul3(ARM_N, -FACING));
      disc(F, 0, 2.8, 1.4);
      disc(F, 2.8, 7, 3);
      f.line(G.ribsOf(F, 3.1, 6.7, 3, 16, P), { tone: 'lo' });
    }
    f.cyl(POST[0], POST[1], POST_R, ARM_Z + 10, POST_TOP - ARM_Z - 10, { steps: 28, crease: 'none' });
    f.cyl(POST[0], POST[1], 5.2, POST_TOP, 2.4, { steps: 28, bevel: 0.4 });
    f.cyl(0, 0, 2.6, LAMP[2] + 20, ARM_Z - LAMP[2] - 20, { steps: 20, crease: 'none' });
    f.cyl(0, 0, 5, LAMP[2] + 18.4, 2.2, { steps: 24 });
    const SHADE = [[LAMP[2], 13.4], [LAMP[2] + 12.6, 13.4], [LAMP[2] + 13.6, 12.6, 1], [LAMP[2] + 16.4, 9.4, 1], [LAMP[2] + 18.4, 5]];
    f.solid(G.solidOf(SHADE, UP([0, 0, 0]), P, { bevel: 0.5 }), [0, 0, LAMP[2] + 9], { box: [-13.4, -13.4, LAMP[2], 13.4, 13.4, LAMP[2] + 18.4], tone: 'hi', crease: 'lo' });
    f.line(G.arcOf(UP([0, 0, 0]), LAMP[2] + 3.4, 13.4, P), { tone: 'faint' });
    f.raw(k.fadedSvg(G.ribsOf(UP([0, 0, 0]), LAMP[2] + 5.6, LAMP[2] + 10.6, 13.4, 36, P, { fade: [0.12, 0.5] }), { tone: 'lo' }));
    f.dots(G.dotsOf(UP([0, 0, 0]), LAMP[2] + 1.4, 13.4, 24, P, { fade: [0.04, 0.42] }), { size: 0.4, tone: 'mid', flat: true });
    f.prism(armRing(8, ARM_LENGTH + 7, -3.5, 3.5), ARM_Z, 6, { bevel: 0.5 });
    f.dots([20, ARM_LENGTH / 2, ARM_LENGTH - 4].map((a) => onArm(a, 0, ARM_Z + 6)), { size: 0.45 });
    cable(G.fillet([
      onArm(ARM_LENGTH - 3.6, -2.2 * FACING, LAMP[2] + 20.6), onArm(ARM_LENGTH - 6, -5.6 * FACING, ARM_Z + 2), onArm(ARM_LENGTH - 16, -1.6 * FACING, ARM_Z + 7.1),
      onArm(22, -1.6 * FACING, ARM_Z + 7.1), onArm(15, -5.6 * FACING, ARM_Z + 3), onArm(8.3, -5.6 * FACING, ARM_Z + 3),
    ], 4, 8), 4, { maxLength: 24 });
    disc(G.frameAlong(onArm(ARM_LENGTH - 3.6, -2.2 * FACING, LAMP[2] + 20.6), [0, 0, -1]), 0, 1.6, 2);

    // the motor cable: off the bridge, along the near rim, down the left leg, over the base to the control box
    const motorRuns = runsBy(G.fillet([
      [MOTOR_X[0] - 1.6, 1.6, MOTOR_Z + 2], [MOTOR_X[0] - 4.4, 2, MOTOR_Z + 4], [XS - 7.6, 6, BEAM_Z + 2], [XS - 7.6, IN.y + IN.d - 4, BEAM_Z + 2],
      [XS - 7.4, IN.y + IN.d + 3.4, BEAM_Z - 4], [XS - 7.4, IN.y + IN.d + 3.4, Z.top + 3], [XS - 12, RIM_Y, Z.top + 1.1], [OUT.x + 6, RIM_Y, Z.top + 1.1],
      [OUT.x - 2, OUT.y + OUT.d + 2, Z.top - 3], [OUT.x - 2, OUT.y + OUT.d + 2, Z.rail - 8], [LEFT_LEG[0] - 5.4, LEFT_LEG[1] + 1.4, Z.rail - 20],
      [LEFT_LEG[0] - 5.4, LEFT_LEG[1] + 1.4, 16], [LEFT_LEG[0] - 14, LEFT_LEG[1] - 4, 1.2], [PLUG[0] + 22, PLUG[1], 1.2], [PLUG[0] + 8, PLUG[1], 1.2],
      [PLUG[0] + 4, PLUG[1], PLUG[2]], [PLUG[0], PLUG[1], PLUG[2]],
    ], 6, 8), (p) => (p[2] > Z.top - 1 ? (p[1] < IN.y + IN.d - 4 ? 'bridge' : 'rim') : p[2] > Z.rail - 12 ? 'tank' : p[2] > 6 ? 'leg' : 'floor'));
    const motorRun = (c) => motorRuns.filter((r) => r.c === c);
    f.stage('Control box').assembly('box');
    for (const r of motorRun('floor')) cable(r.pts, 6, { maxLength: 12 });
    f.stage('Legs').assembly('stand');
    for (const r of motorRun('leg')) cable(r.pts, 6, { maxLength: 12 });
    for (const z of [Z.rail - 44, 118, 44]) {
      slab({ x: LEFT_LEG[0] - 5.4, y: LEFT_LEG[1] - 0.6, w: 5.4, d: 2.4, r: 0.4 }, z + 0.3, 2.4, 2, 0.2);
      f.cyl(LEFT_LEG[0] - 5.4, LEFT_LEG[1] + 1.4, 2, z, 3, { steps: 14 });
    }
    f.stage('Tank').assembly('tank');
    for (const r of motorRun('tank')) cable(r.pts, 6, { maxLength: 12 });

    // the control box: frequency knob, meter, switch and lamp
    f.stage('Control box').assembly('box');
    for (const [x, y] of byRestDepth(k.corners(BOX, 7))) f.cyl(x, y, 3, 0, BOX_Z, { steps: 16, tone: 'lo' });
    slab(BOX, BOX_Z, BOX_TOP - BOX_Z, 6, 0.8);
    f.line(k.planOutline(k.insetPlan(BOX, 3), BOX_TOP, P, 4), { tone: 'faint' });
    f.dots(k.corners(BOX, 5.4).map(([x, y]) => [x, y, BOX_TOP]), { size: 0.45 });
    const slotOf = (x, y0, y1, z, h) => k.pathOf([
      ...Array.from({ length: 9 }, (_, i) => [y1 - h + h * Math.sin((i / 8) * Math.PI), z + h * Math.cos((i / 8) * Math.PI)]),
      ...Array.from({ length: 9 }, (_, i) => [y0 + h - h * Math.sin((i / 8) * Math.PI), z - h * Math.cos((i / 8) * Math.PI)]),
    ].map(([y, zz]) => at([x, y, zz])), true);
    f.line([BOX_Z + 7, BOX_Z + 12, BOX_Z + 17].map((z) => slotOf(BOX.x + BOX.w, BOX.y + 8, BOX.y + 24, z, 0.9)).join(''), { tone: 'faint' });
    disc(G.frameAlong(PLUG, [1, 0, 0]), 0, 2.2, 2.6);
    const fa = FA(v.freq);
    f.cyl(KNOB[0], KNOB[1], 10, BOX_TOP, 1, { steps: 40 });
    const KNOB_TICKS = k.radialTicks(KNOB[0], KNOB[1], 9.6, 10, 5, BOX_TOP + 1, [1.2, 2.4], P, -135 * DEG, 270 * DEG);
    f.line(KNOB_TICKS.minor, { tone: 'lo' }).line(KNOB_TICKS.major, { tone: 'mid' });
    f.cyl(KNOB[0], KNOB[1], 6.6, BOX_TOP + 1, 7, { steps: 36, tone: 'hi', crease: 'lo' });
    f.line(k.knurl(KNOB[0], KNOB[1], 6.6, BOX_TOP + 1, BOX_TOP + 8, 40, P), { tone: 'lo' });
    f.line(k.ring(KNOB[0], KNOB[1], 5, BOX_TOP + 8, P, 32), { tone: 'faint' });
    f.raw(`<path class="iso-line" data-tone="hi" style="stroke-width:1" d="${k.lineOnTop([KNOB[0] + Math.sin(fa) * 1.4, KNOB[1] - Math.cos(fa) * 1.4], [KNOB[0] + Math.sin(fa) * 5.6, KNOB[1] - Math.cos(fa) * 5.6], BOX_TOP + 8, P)}"/>`);
    f.cyl(METER[0], METER[1], 13, BOX_TOP, 3.2, { steps: 56, bevel: 0.6, tone: 'hi', crease: 'lo' });
    f.line(k.ring(METER[0], METER[1], 11.2, BOX_TOP + 3.2, P, 56), { tone: 'lo' });
    const METER_TICKS = k.radialTicks(METER[0], METER[1], 10.4, 20, 5, BOX_TOP + 3.2, [1.1, 2.4], P, -135 * DEG, 270 * DEG);
    f.line(METER_TICKS.minor, { tone: 'lo' }).line(METER_TICKS.major, { tone: 'mid' });
    f.raw(`<path class="iso-line" data-tone="hi" style="stroke-width:1" d="${k.lineOnTop([METER[0] - Math.sin(fa) * 2.2, METER[1] + Math.cos(fa) * 2.2], [METER[0] + Math.sin(fa) * 9.6, METER[1] - Math.cos(fa) * 9.6], BOX_TOP + 3.4, P)}"/>`);
    f.line(k.ring(METER[0], METER[1], 1.4, BOX_TOP + 3.4, P, 14), { tone: 'mid' });
    f.cyl(SWITCH[0], SWITCH[1], 3, BOX_TOP, 2, { steps: 6 });
    f.raw(`<path class="iso-line" data-tone="hi" style="stroke-width:1.4" d="${k.segment([SWITCH[0], SWITCH[1], BOX_TOP + 2], [SWITCH[0] + 2.6, SWITCH[1] + 1.4, BOX_TOP + 8], P)}"/>`);
    f.dots([[SWITCH[0] + 2.6, SWITCH[1] + 1.4, BOX_TOP + 8]], { size: 1, tone: 'hi' });
    f.cyl(LED[0], LED[1], 2.4, BOX_TOP, 0.8, { steps: 16 });
    sphere([LED[0], LED[1], BOX_TOP + 0.8], 1.4, { tone: 'hi' });

    // the four legs: knurled foot, levelling screw, nut, leg, collar, bracket
    f.stage('Legs').assembly('stand');
    for (const [x, y] of byRestDepth(LEGS)) {
      f.cyl(x, y, 7, Z_PAPER, 5.6, { steps: 32 });
      f.line(k.knurl(x, y, 7, Z_PAPER, Z_PAPER + 5.6, 32, P), { tone: 'lo' });
      f.cyl(x, y, 2.3, 5.9, 12, { steps: 20, tone: 'hi', crease: 'none' });
      f.line([7.6, 9, 10.4, 11.8, 13.2, 14.6, 16, 17.4].map((z) => k.sideArc(x, y, 2.3, z, P, 12)).join(''), { tone: 'lo' });
      f.cyl(x, y, 4.8, 17.9, 3.2, { steps: 6 });
      f.cyl(x, y, LEG_R, 21.1, LEG_TOP - 21.1, { steps: 24, crease: 'none' });
      f.line([30, 104].map((z) => k.sideArc(x, y, LEG_R, z, P, 14)).join(''), { tone: 'faint' });
      f.cyl(x, y, 5, 100, 8, { steps: 24, bevel: 0.4 });
      f.line(k.knurl(x, y, 5, 100.8, 107.2, 24, P), { tone: 'lo' });
      const bracket = { x: x - 5, y: y - 5, w: 10, d: 10, r: 1 };
      slab(bracket, LEG_TOP, Z.rail - LEG_TOP, 2, 0.4);
      f.dots([[bracket.x + bracket.w, y, LEG_TOP + 3], [x, bracket.y + bracket.d, LEG_TOP + 3]], { size: 0.4 });
    }

    // the tank: a glass-bottomed tray in a frame, with a sloped foam beach inside the walls
    f.stage('Tank').assembly('tank');
    const railMinusX = { x: OUT.x, y: OUT.y, w: FRAME, d: OUT.d, r: 1 };
    const railPlusX = { x: IN.x + IN.w, y: OUT.y, w: FRAME, d: OUT.d, r: 1 };
    const railMinusY = { x: IN.x, y: OUT.y, w: IN.w, d: FRAME, r: 0.3 };
    const railPlusY = { x: IN.x, y: IN.y + IN.d, w: IN.w, d: FRAME, r: 0.3 };
    slab(railMinusX, Z.rail, Z.bed - Z.rail, 2, 0.4);
    slab(railMinusY, Z.rail, Z.bed - Z.rail, 2, 0.4);
    const POST_PLAN = (x, y) => ({ x, y, w: FRAME, d: FRAME, r: 0.8 });
    const cornerPost = (plan) => { slab(plan, Z.bed, Z.top - Z.bed, 2, 0.4); f.dots([[plan.x + plan.w / 2, plan.y + plan.d / 2, Z.top]], { size: 0.45 }); };
    cornerPost(POST_PLAN(OUT.x, OUT.y));
    cornerPost(POST_PLAN(IN.x + IN.w, OUT.y));
    cornerPost(POST_PLAN(OUT.x, IN.y + IN.d));
    glass({ x: IN.x - 4, y: IN.y, w: 4, d: IN.d, r: 0 }, Z.floor, Z.rim - Z.floor);
    glass({ x: IN.x, y: IN.y - 4, w: IN.w, d: 4, r: 0 }, Z.floor, Z.rim - Z.floor);
    {
      const FOOT = k.insetPlan(IN, BEACH);
      const top = (x, y) => at([x, y, Z.water - 0.4]);
      const foot = (x, y) => at([x, y, Z.floor]);
      const [x0, y0, x1, y1] = [IN.x, IN.y, IN.x + IN.w, IN.y + IN.d];
      const [u0, v0, u1, v1] = [FOOT.x, FOOT.y, FOOT.x + FOOT.w, FOOT.y + FOOT.d];
      const faces = [
        [[top(x0, y0), top(x1, y0), foot(u1, v0), foot(u0, v0)], 3],
        [[top(x0, y0), top(x0, y1), foot(u0, v1), foot(u0, v0)], 1],
        [[top(x1, y0), top(x1, y1), foot(u1, v1), foot(u1, v0)], 2],
        [[top(x0, y1), top(x1, y1), foot(u1, v1), foot(u0, v1)], 0],
      ];
      const shell = faces.map(([ring, sh]) => `<path class="iso-fill" d="${k.pathOf(ring, true)}"/><path class="iso-shade" data-shade="${sh}" d="${k.pathOf(ring, true)}"/>`).join('');
      const seams = k.pathOf([foot(u0, v0), foot(u1, v0), foot(u1, v1), foot(u0, v1)], true) + [[x0, y0, u0, v0], [x1, y0, u1, v0], [x1, y1, u1, v1], [x0, y1, u0, v1]].map(([a, b, c, d]) => k.pathOf([top(a, b), foot(c, d)])).join('');
      f.solid(EMPTY, [0, 0, Z.floor + 2], { box: [IN.x, IN.y, Z.floor, IN.x + IN.w, IN.y + IN.d, Z.water - 0.4], crease: 'none', bias: -1 });
      f.raw(`<g class="iso-solid">${shell}</g>`);
      f.line(seams, { tone: 'faint' });
    }
    const rimMinusX = { x: IN.x - 4 - (CAP - 4) / 2, y: IN.y, w: CAP, d: IN.d, r: 0.6 };
    const rimPlusX = { x: IN.x + IN.w - (CAP - 4) / 2, y: IN.y, w: CAP, d: IN.d, r: 0.6 };
    const rimMinusY = { x: IN.x, y: IN.y - 4 - (CAP - 4) / 2, w: IN.w, d: CAP, r: 0.6 };
    const rimPlusY = { x: IN.x, y: IN.y + IN.d - (CAP - 4) / 2, w: IN.w, d: CAP, r: 0.6 };
    const rim = (plan) => slab(plan, Z.rim, Z.top - Z.rim, 2, 0.3);
    rim(rimMinusX);
    rim(rimMinusY);

    // the bridge: two pillars on the rim carry a beam; the vibrating bar hangs from it on two coil springs
    f.stage('Bridge and dippers').assembly('bridge');
    for (const r of motorRun('bridge')) cable(r.pts, 6, { maxLength: 12 });
    const pillar = (y0) => {
      slab({ x: XS - 5, y: y0, w: 10, d: 6, r: 1 }, Z.top, BEAM_Z - Z.top, 3, 0.5);
      screwX([XS + 5, y0 + 3, Z.top + 9], 2.4, 5.6);
    };
    const spring = (y) => {
      const count = 8 * 24, back = [], front = [];
      let run = [], near = null;
      for (let i = 0; i <= count; i++) {
        const share = i / count, ang = share * 8 * Math.PI * 2;
        const pt = at([XS + 2.3 * Math.cos(ang), y + 2.3 * Math.sin(ang), BAR_Z + BAR_H + 0.6 + (BEAM_Z - 0.6 - BAR_Z - BAR_H - 0.6) * share]);
        const facing = Math.cos(ang) * V[0] + Math.sin(ang) * V[1] > 0;
        if (near === null) near = facing;
        if (facing !== near) { run.push(pt); (near ? front : back).push(k.pathOf(run)); run = [pt]; near = facing; continue; }
        run.push(pt);
      }
      if (run.length > 1) (near ? front : back).push(k.pathOf(run));
      f.cyl(XS, y, 1.4, BAR_Z + BAR_H, 0.8, { steps: 16, box: [XS - 2.4, y - 2.4, BAR_Z + BAR_H, XS + 2.4, y + 2.4, BEAM_Z] });
      f.raw(k.lineSvg(back.join(''), { tone: 'lo' }));
      f.line(front.join(''), { tone: 'hi' });
    };
    pillar(rimMinusY.y - 0.2);
    spring(-SPRING_Y);
    const BAR_TICKS = k.topTicks(-48, 48, 2, 5, BAR.x + 0.8, BAR_Z + BAR_H, [1.2, 2.4], P, 'y');
    slab(BAR, BAR_Z, BAR_H, 2, 0.4, { tone: 'hi', crease: 'lo' });
    f.line(BAR_TICKS.minor, { tone: 'lo' }).line(BAR_TICKS.major, { tone: 'mid' });
    f.line(k.lineOnTop([BAR.x + 0.8, 0], [BAR.x + 3.8, 0], BAR_Z + BAR_H, P), { tone: 'hi' });
    f.dots([[XS, BAR.y + 2.4, BAR_Z + BAR_H], [XS, BAR.y + BAR.d - 2.4, BAR_Z + BAR_H]], { size: 0.4 });
    // a dipper: a ball on a rod, clamped to the bar at y (half the gap either side of centre)
    const dipper = (y) => {
      sphere([XS, y, BALL_Z], BALL_R, { tone: 'hi', lit: true });
      f.cyl(XS, y, 0.8, BALL_Z + BALL_R * 0.7, BAR_Z - 1.6 - BALL_Z - BALL_R * 0.7, { steps: 12, tone: 'hi', lit: true, crease: 'none' });
      const clamp = { x: XS - 5.6, y: y - 3, w: 11.2, d: 6, r: 0.8 };
      slab(clamp, BAR_Z - 1.6, BAR_H + 3.6, 2, 0.4);
      f.line(k.lineOnTop([clamp.x + 0.8, y], [clamp.x + 4.2, y], BAR_Z + BAR_H + 2, P), { tone: 'lit' });
      screwX([clamp.x + clamp.w, y, BAR_Z + 2.4], 1.9, 4.6);
    };
    dipper(-half);
    // the motor on its saddle, with the eccentric that shakes the bar (shown at the strobe-frozen phase)
    const MF = G.frameAlong([MOTOR_X[0], 0, MOTOR_Z], [1, 0, 0]);
    const motorLength = MOTOR_X[1] - MOTOR_X[0];
    slab({ x: XS - 4, y: -4.6, w: 8, d: 9.2, r: 0.8 }, BAR_Z + BAR_H, 3, 2, 0.3);
    f.lathe([[-1.6, 0], [-1.6, 3.2], [-0.4, 4.6, 1], [0, 5.2], [0, 0]], MF, { steps: 32 });
    disc(MF, 0, motorLength, 6, { bevel: 0.4 });
    f.raw(k.fadedSvg(G.ribsOf(MF, 3, motorLength - 4, 6, 28, P, { fade: [0.08, 0.45] }), { tone: 'lo' }));
    f.line(G.arcOf(MF, 2, 6, P) + G.arcOf(MF, motorLength - 3, 6, P), { tone: 'faint' });
    f.lathe([[motorLength, 0], [motorLength, 4.6], [motorLength + 1.6, 4.2, 1], [motorLength + 2.2, 2.4], [motorLength + 2.2, 0]], MF, { steps: 32 });
    disc(MF, motorLength + 2.2, ECCENTRIC_X - MOTOR_X[0] - 2.4, 0.9, { tone: 'hi', crease: 'none' });
    disc(MF, ECCENTRIC_X - MOTOR_X[0] - 2.4, ECCENTRIC_X - MOTOR_X[0], 5.2, { tone: 'hi', crease: 'lo', bevel: 0.4 });
    f.dots([[ECCENTRIC_X, 0, MOTOR_Z]], { size: 0.5, tone: 'hi' });
    f.line(k.sideRing([ECCENTRIC_X + 0.05, 2.9 * Math.cos(START_PHASE), MOTOR_Z + 2.9 * Math.sin(START_PHASE)], 1.05, 'x', P, 14), { tone: 'hi' });
    slab({ x: MOTOR_X[0] + 1.6, y: -1.4, w: 2.4, d: 2.8, r: 0.4 }, MOTOR_Z + 5.6, 1.6, 2, 0);
    slab({ x: MOTOR_X[0] + 1.6, y: 2.4, w: 2.4, d: 2.8, r: 0.4 }, MOTOR_Z + 5.2, 1.6, 2, 0);
    dipper(half);
    spring(SPRING_Y);

    // the near side of the tank, in front of the water
    f.stage('Tank').assembly('tank');
    slab(railPlusY, Z.rail, Z.bed - Z.rail, 2, 0.4);
    slab(railPlusX, Z.rail, Z.bed - Z.rail, 2, 0.4);
    f.dots([-80, 0, 80].map((y) => [railPlusX.x + FRAME, y, Z.rail + 4.5]), { size: 0.42 });
    glass({ x: OUT.x + 2.5, y: OUT.y + 2.5, w: OUT.w - 5, d: OUT.d - 5, r: 0 }, Z.bed, Z.floor - Z.bed);
    f.line(k.segment([IN.x, IN.y, Z.water], [IN.x + IN.w, IN.y, Z.water], P) + k.segment([IN.x, IN.y, Z.water], [IN.x, IN.y + IN.d, Z.water], P), { tone: 'faint' });
    f.line(k.segment([IN.x + IN.w, IN.y, Z.water], [IN.x + IN.w, IN.y + IN.d, Z.water], P) + k.segment([IN.x, IN.y + IN.d, Z.water], [IN.x + IN.w, IN.y + IN.d, Z.water], P), { tone: 'lo' });
    glass({ x: IN.x + IN.w, y: IN.y, w: 4, d: IN.d, r: 0 }, Z.floor, Z.rim - Z.floor);
    glass({ x: IN.x, y: IN.y + IN.d, w: IN.w, d: 4, r: 0 }, Z.floor, Z.rim - Z.floor);
    rim(rimPlusY);
    rim(rimPlusX);
    for (const r of motorRun('rim')) cable(r.pts, 6, { maxLength: 12 });
    cornerPost(POST_PLAN(IN.x + IN.w, IN.y + IN.d));

    f.stage('Bridge and dippers').assembly('bridge');
    pillar(rimPlusY.y - 0.2);
    slab(BEAM, BEAM_Z, BEAM_H, 3, 0.6);
    f.dots([BEAM.y + 5, -SPRING_Y, SPRING_Y, BEAM.y + BEAM.d - 5].map((y) => [XS, y, BEAM_Z + BEAM_H]), { size: 0.45 });
    f.line(k.planOutline(k.insetPlan(BEAM, 2), BEAM_Z + BEAM_H, P, 2), { tone: 'faint' });
  },
});
