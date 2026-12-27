/**
 * GLSL for the intro. Positions are in "design px" (see introEngine), y down in the
 * scene pass like a 2D canvas, y up in the composite pass.
 */

const PLACE = `
uniform vec2 uHalf;  // half extent of the target, design px
uniform vec2 uRot;   // cos, sin of the camera roll
vec4 place(vec2 c){
  vec2 r = vec2(uRot.x*c.x - uRot.y*c.y, uRot.y*c.x + uRot.x*c.y);
  return vec4(r.x/uHalf.x, -r.y/uHalf.y, 0., 1.);
}`;

/** Quad around a segment: the fragment shader measures distance to it, so one shader draws dots and streaks. */
const CAPSULE = `
varying vec2 vC;    // position along / across the segment
varying float vLen;
varying float vRad;
vec2 capsule(vec2 a, vec2 b, float rad, vec2 corner){
  vec2 d = b - a;
  float len = length(d);
  vec2 dir = len > .001 ? d/len : vec2(1., 0.);
  vC = vec2(mix(-rad, len + rad, corner.x), corner.y*rad);
  vLen = len; vRad = rad;
  return a + dir*vC.x + vec2(-dir.y, dir.x)*vC.y;
}`;

const CAPSULE_FS = `
precision highp float;
varying vec2 vC;
varying float vLen;
varying float vRad;
float segDist(){ return length(vec2(vC.x - clamp(vC.x, 0., vLen), vC.y)); }`;

export const DUST_VS = `
precision highp float;
attribute vec4 aDust;  // x, y (nebula space -1..1), size px, brightness
uniform vec2 uNeb;
uniform float uPxScale;
varying float vB;
${PLACE}
void main(){
  gl_Position = place(aDust.xy*uNeb);
  gl_PointSize = aDust.z*uPxScale;
  vB = aDust.w;
}`;

export const DUST_FS = `
precision mediump float;
varying float vB;
void main(){
  float d = length(gl_PointCoord - .5)*2.;
  gl_FragColor = vec4(vec3(.86,.9,1.)*vB*(1. - smoothstep(.3, 1., d)), 1.);
}`;

export const STAR_VS = `
precision highp float;
attribute vec3 aPos;
attribute vec2 aLook;  // brightness, warmth
attribute vec2 aCorner;
uniform float uZ, uTrail, uUnit;
varying vec3 vCol;
${PLACE}
${CAPSULE}
void main(){
  float zr = mod(aPos.z - uZ, 7000.);
  float k = 900./max(zr, 30.);
  vec2 head = aPos.xy*k;
  vec2 tail = aPos.xy*900./(max(zr, 30.) + uTrail);
  float a = (1. - smoothstep(4900., 7000., zr))*smoothstep(40., 200., zr)*aLook.x;
  float size = clamp(k*9.*aLook.x, 1.2, 14.);
  gl_Position = place(capsule(tail, head, max(size*.75, uUnit*1.6), aCorner));
  vCol = mix(vec3(.78,.85,1.), vec3(1.,.84,.6), aLook.y)*a;
}`;

export const STAR_FS = `
${CAPSULE_FS}
varying vec3 vCol;
void main(){
  float d = segDist()/vRad;
  float glow = exp(-d*d*9.) + .28*exp(-d*d*3.);
  float along = vLen > 1. ? mix(.12, 1., clamp(vC.x/vLen, 0., 1.)) : 1.;
  gl_FragColor = vec4((vCol + vec3(.25)*vCol*exp(-d*d*20.))*glow*along*step(d, 1.), 1.);
}`;

export const LINE_VS = `
precision highp float;
attribute vec4 aSeg;   // a.xy, b.xy (figure units)
attribute vec2 aSpan;  // where this segment sits along its line, 0..1
attribute vec2 aCorner;
uniform vec2 uCenter;
uniform float uSize, uWidth, uProg;
varying float vTip;
${PLACE}
${CAPSULE}
void main(){
  float f = clamp((uProg - aSpan.x)/max(aSpan.y - aSpan.x, .0001), 0., 1.);
  vec2 a = uCenter + aSeg.xy*uSize;
  vec2 b = uCenter + mix(aSeg.xy, aSeg.zw, f)*uSize;
  vTip = step(.0001, f)*step(f, .9999);
  gl_Position = f <= 0. ? vec4(2., 2., 2., 1.) : place(capsule(a, b, uWidth*7., aCorner));
}`;

export const LINE_FS = `
${CAPSULE_FS}
varying float vTip;
uniform float uWidth, uAlpha, uUnit;
void main(){
  float d = segDist();
  float core = 1. - smoothstep(uWidth*.5 - uUnit*.5, uWidth*.5 + uUnit, d);
  float g = d/uWidth;
  float edge = 1. - smoothstep(vRad*.7, vRad, d);
  vec3 c = vec3(.89,.92,1.)*core*.8 + vec3(.5,.56,1.)*(.34*exp(-g*g*.35) + .12*exp(-g*.7))*edge;
  // white-gold spark at the pen tip while the figure is being drawn
  float tip = length(vC - vec2(vLen, 0.))/uWidth;
  c += vTip*edge*(vec3(1.,.95,.8)*exp(-tip*tip*.45)*1.4 + vec3(1.,.75,.35)*exp(-tip*.9)*.7);
  gl_FragColor = vec4(c*uAlpha, 1.);
}`;

export const JEWEL_VS = `
precision highp float;
attribute vec4 aStar;  // x, y, magnitude, ignition time along the line
attribute vec2 aCorner;
uniform vec2 uCenter;
uniform float uSize, uScale, uProg, uTime;
varying vec2 vQ;
varying float vGold, vSpike, vFlare;
${PLACE}
void main(){
  float mag = aStar.z;
  float tw = .85 + .15*sin(uTime*3.1 + aStar.x*17. + aStar.y*11.);
  float hit = (uProg - aStar.w - .02)/.05;
  vFlare = exp(-hit*hit)*step(.001, uProg);
  vGold = step(mag, 1.2);
  vSpike = 1. - smoothstep(1.5, 1.7, mag);
  float size = clamp(6.2 - mag, 1.2, 7.5)*3.5*uScale*tw*(1. + .8*vFlare);
  vec2 c = vec2(aCorner.x*2. - 1., aCorner.y);
  vQ = c*2.8;
  gl_Position = place(uCenter + aStar.xy*uSize + c*2.8*size);
}`;

export const JEWEL_FS = `
precision highp float;
varying vec2 vQ;
varying float vGold, vSpike, vFlare;
uniform float uAlpha;
void main(){
  float r = length(vQ);
  float body = exp(-r*r*22.) + .5*exp(-r*r*6.) + .12*exp(-r*r*1.6);
  vec2 q = abs(vQ);
  vec2 fall = max(vec2(0.), 1. - q/2.7);
  float spike = fall.x*fall.x*exp(-q.y*q.y*160.) + fall.y*fall.y*exp(-q.x*q.x*160.);
  vec3 tint = mix(vec3(.78,.84,1.), vec3(1.,.82,.45), vGold);
  vec3 c = tint*body + vec3(1.)*exp(-r*r*40.) + vec3(1.,.95,.86)*spike*(.5*vSpike + .5*vFlare);
  gl_FragColor = vec4(c*uAlpha*(1. + vFlare)*(1. - smoothstep(2.2, 2.8, r)), 1.);
}`;

export const LABEL_VS = `
precision highp float;
attribute vec2 aCorner;
uniform vec2 uCenter, uBox;
uniform vec2 uRow;     // v offset, v height
varying vec2 vUv;
${PLACE}
void main(){
  vec2 c = vec2(aCorner.x - .5, aCorner.y*.5);
  vUv = vec2(aCorner.x, uRow.x + (c.y + .5)*uRow.y);
  gl_Position = place(uCenter + c*uBox);
}`;

export const LABEL_FS = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform float uAlpha;
void main(){ gl_FragColor = vec4(vec3(1.,.84,.4)*texture2D(uTex, vUv).a*uAlpha, 1.); }`;

export const QUAD_VS = 'attribute vec2 aCorner;void main(){gl_Position=vec4(aCorner.x*2.-1., aCorner.y, 0., 1.);}';

/**
 * Sky (nebula + scene pass) seen through a swirl and a gravitational lens, the black hole
 * and its accretion disk, then the portal: a hole of real transparency onto the live app.
 */
export const COMPOSITE_FS = `
precision highp float;
uniform sampler2D uScene, uNebula, uNoise;
uniform vec2 uRes, uView, uNeb, uRot, uShake;
uniform float uUnit, uOver, uRs, uBhA, uSwirl, uTime, uFade, uTaps, uPortal, uFlash, uDisk;

float hash(vec2 p){ p = fract(p*vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*97.); }
float fbm(vec2 p){ return texture2D(uNoise, p*.125).r; }

vec3 stars(vec2 p){
  vec2 uv = p/(uView*uOver) + .5;
  vec2 e = min(uv, 1. - uv);
  return texture2D(uScene, clamp(uv, 0., 1.)).rgb*smoothstep(0., .07, min(e.x, e.y));
}
vec3 nebula(vec2 p){
  p.y = -p.y;
  p = vec2(uRot.x*p.x + uRot.y*p.y, -uRot.y*p.x + uRot.x*p.y);
  return texture2D(uNebula, p/uNeb*.5 + .5).rgb;
}

// streaky gas on Keplerian orbits, turning the same way as the swirl
float gas(float r, float a, float t){
  float flow = a - t*1.9/pow(max(r, 1.2), 1.5);
  vec2 d = vec2(cos(flow), sin(flow));
  float w = fbm(d*2.2 + vec2(r*.9, 3.1));
  float rings = .5 + .5*sin(r*8. + w*16.);
  float clumps = fbm(d*6. + vec2(r*3.1, -r*1.7));
  return mix(.5, 1., rings)*(.35 + 1.76*clumps*clumps);
}

void main(){
  vec2 p = (gl_FragCoord.xy - .5*uRes)*uUnit;
  float rawR = length(p);
  vec2 screen = p/uView;
  p += uShake;
  float Rs = max(uRs, .001);
  float r = length(p), th = atan(p.y, p.x);
  vec2 q = p/Rs;
  float qr = length(q);
  float shadow = 1. - smoothstep(.96, 1.02, qr);

  vec3 col = vec3(0.);
  if(shadow*uBhA < .999){
    float ang = uSwirl*(.8 + 6.*Rs/(r + .8*Rs + 60.));
    float rsrc = r*(1. + .8*uSwirl);
    float E = 2.*Rs*uBhA;
    float lr = rsrc - E*E/max(rsrc, 1.);        // thin lens; negative = mirrored inner image
    vec2 dir = vec2(cos(th - ang), sin(th - ang));
    float jit = hash(gl_FragCoord.xy);
    for(int i = 0; i < 12; i++){
      if(float(i) >= uTaps) break;
      col += stars(dir*lr*(1. + uSwirl*.24*(float(i) + jit)/uTaps));
    }
    col = col/uTaps + nebula(dir*lr*(1. + uSwirl*.12));
    col *= 1. - shadow*uBhA;
  }

  if(uBhA > .001){
    // accretion disk, almost edge-on and slightly tilted
    vec2 dq = vec2(.98723*q.x - .15932*q.y, .15932*q.x + .98723*q.y);
    vec2 dp = vec2(dq.x, dq.y/.19);
    float dr = length(dp);
    vec3 bh = vec3(0.);
    float band = 0.;
    if(dr > 1.4 && dr < 5.7){
      band = smoothstep(1.45, 2., dr)*(1. - smoothstep(2.4, 5.6, dr));
      band *= 1. - shadow*step(0., dp.y);         // the far half sits behind the hole
      float heat = 1. - smoothstep(1.6, 5.6, dr);
      vec3 hot = mix(vec3(.55,.32,1.), vec3(1.,.62,.26), smoothstep(.15, .6, heat));
      hot = mix(hot, vec3(1.,.95,.8), smoothstep(.7, 1., heat));
      bh += hot*band*gas(dr, atan(dp.y, dp.x), uTime)*(1. - .75*dp.x/dr)*1.3;
    }
    // the disk's far side, lensed over and under the shadow
    if(qr > 1. && qr < 1.9){
      float arc = smoothstep(1.02, 1.12, qr)*(1. - smoothstep(1.22, 1.85, qr));
      float top = .45 + .55*smoothstep(-.4, .9, q.y/qr);
      vec3 arcCol = mix(vec3(1.,.93,.78), vec3(1.,.68,.3), smoothstep(1.1, 1.6, qr));
      float tuck = 1. - step(dp.y, 0.)*(1. - smoothstep(0., 1.2, abs(dp.y)))*band;
      bh += arcCol*arc*top*tuck*gas(qr*1.7, atan(q.y, q.x), uTime*.7)*.95;
    }
    float ringD = (qr - 1.035)/.022;
    bh += vec3(1.,.9,.75)*exp(-ringD*ringD)*1.3;
    float out1 = max(qr - 1., 0.);
    bh += vec3(.45,.3,1.)*exp(-out1*1.1)*.22*(1. - shadow);
    bh += vec3(1.,.55,.25)*exp(-abs(dq.y)*2.6 - abs(dq.x)*.42)*.16*(1. - shadow);
    col += bh*uBhA*uDisk;
  }

  col = 1. - exp(-col*1.35);
  col *= 1. - .38*pow(length(screen)*1.25, 2.2);
  col *= uFade;

  // --- out the other side: light breaks through the singularity and opens onto the app ---
  float alpha = 1.;
  if(uFlash > .001 || uPortal > .001){
    vec2 rd = p/max(r, .001);
    float edgeN = fbm(rd*1.7 + vec2(uTime*.35, -uTime*.2)) - .5;
    float rays = fbm(rd*7. + uTime*.15);
    float R = uPortal*(1. + edgeN*.13);
    float soft = uPortal*.12 + 4.;
    alpha = smoothstep(R - soft, R, r);
    col *= alpha;
    float out2 = max(r - R, 0.), in2 = max(R - r, 0.);
    float ed = (r - R)/(uPortal*.014 + 2.5);
    float ed2 = (r - R*1.07)/(uPortal*.008 + 1.5);
    vec3 light = vec3(1.,.95,.84)*exp(-ed*ed)*(.7 + 1.2*rays);
    light += vec3(1.,.8,.5)*exp(-ed2*ed2)*.45*rays;                       // echo ring
    light += vec3(1.,.66,.26)*exp(-out2/(uPortal*(.05 + .5*rays*rays) + 16.))*exp(-in2/(uPortal*.05 + 6.))*(.3 + 1.3*rays);
    light += vec3(.5,.36,1.)*exp(-out2/(uPortal*.4 + 60.))*exp(-in2/(uPortal*.12 + 20.))*.32;
    light *= uFlash;
    // the spark before the opening
    float s = r/34.;
    light += (vec3(1.,.96,.88)*exp(-s*s) + vec3(1.,.7,.35)*exp(-r/90.)*.8*(.4 + rays))
      *uFlash*(1. - smoothstep(0., 160., uPortal));
    col += 1. - exp(-light*1.2);
    alpha = max(alpha, max(col.r, max(col.g, col.b)));
  }
  col += (hash(gl_FragCoord.xy + 7.) - .5)/255.*alpha;   // dither: the nebula would band otherwise
  gl_FragColor = vec4(clamp(col, 0., alpha), min(alpha, 1.));
}`;

/** Matter torn off the sky: streaks that spiral into the disk plane and vanish at the horizon. */
export const DEBRIS_VS = `
precision highp float;
attribute vec4 aOrbit;   // birth, life, start radius, start angle
attribute vec2 aLook;    // size, spin
attribute vec2 aCorner;
uniform float uT, uRs, uUnit;
uniform vec2 uHalf, uShake;
varying vec3 vCol;
${CAPSULE}
vec3 orbit(float k){
  k = clamp(k, 0., 1.);
  float r = mix(aOrbit.z, uRs*.95, pow(k, 2.4));
  float a = aOrbit.w + aLook.y*(k + 1.6*k*k*k);
  vec2 d = vec2(cos(a)*r, sin(a)*r*mix(1., .24, smoothstep(.15, .95, k)));
  return vec3(.98723*d.x + .15932*d.y, -.15932*d.x + .98723*d.y, sin(a));
}
void main(){
  float k = (uT - aOrbit.x)/aOrbit.y;
  vec3 h = orbit(k);
  vec3 t = orbit(k - .02 - .035*k);
  float live = step(0., k)*step(k, 1.);
  float behind = step(0., h.z)*(1. - smoothstep(uRs*.98, uRs*1.06, length(h.xy)));
  float a = live*smoothstep(0., .25, k)*(1. - smoothstep(.9, 1., k))*(1. - behind);
  vCol = mix(vec3(.6,.55,1.), mix(vec3(1.,.72,.36), vec3(1.,.95,.84), smoothstep(.6, 1., k)), smoothstep(.2, .65, k))*a;
  vec2 pos = capsule(t.xy, h.xy, max(aLook.x*(1. + uRs*.004), uUnit*1.4), aCorner) - uShake;
  gl_Position = a < .002 ? vec4(2., 2., 2., 1.) : vec4(pos/uHalf, 0., 1.);
}`;

export const DEBRIS_FS = `
${CAPSULE_FS}
varying vec3 vCol;
void main(){
  float d = segDist()/vRad;
  gl_FragColor = vec4(vCol*exp(-d*d*5.)*mix(.05, 1., clamp(vC.x/max(vLen, .01), 0., 1.))*step(d, 1.), 0.);
}`;
