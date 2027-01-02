/* The sea of levels 1 to 5 in the Three.js demo, one opaque shader on the flat water plane. Level 1's is the clear water of a northern coast on a bright day; the others have a climate of their own (CLIMATE):
   a warm gulf over pale sand, a moonlit sea, a grey autumn sea, black winter water with drift ice.
   It is the dearest thing in the picture for the graphics chip, so it is drawn into a picture of its own first, at no more than one pixel for each
   point of the screen (makeSea: pass), and the plane in the scene only shows that picture.
   Bottle green shallows over shingle and weed, cool blue further out, a swell that turns to the coast and breaks there, the ships' wakes, rings
   where something falls in. uWind 0 is a light breeze, 1 a fresh wind with whitecaps (main.js raises it for the boss fight).
   It hides the sea the game paints on the ground, and needs to know how far each point is from the shore: main.js works that out for every
   ground chunk (seaField) into a texture that wraps every FIELD_CH chunks. Takes the scene's shadows, blast lights and fog.
   The colours are written as they should look on screen, then taken back through the output pass's tone mapping. */
import * as THREE from 'three';

export const FIELD_W = 225, FIELD_CH = 32, SHORE_MAX = 64, RINGS = 8;
const hex = h => new THREE.Vector3(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
/* the game's own sea and surf ramps (its darker blues at night) */
const LOOK = [
  { sea: '#164474', surf: ['#d2e8f2', '#f4fafc'], glint: '#ffffff' },
  { sea: '#0b1a35', surf: ['#7ba0c4', '#a9c6e0'], glint: '#c4d8ff' },
];

/* each level's climate. tint: the deep water; bed: its floor, weed: how much of it is overgrown; shal: the bright band of the shallows, pale: how strong; sink: how fast red, green and blue are lost with depth; wind: the breeze that always blows
   (0 .. 1); ice: drift ice; surf: how hard the waves break on the shore. Level 1's are the values its sea was made with */
const CLIMATE = {
  1: { tint: [.0875, .303, .433], bed: [.50, .48, .41], weed: .85, shal: [.33, .56, .52], pale: .36, sink: [.115, .056, .066], wind: 0, ice: 0, surf: 1 },
  2: { tint: [.045, .335, .445], bed: [.80, .69, .47], weed: .22, shal: [.30, .68, .66], pale: .46, sink: [.095, .038, .042], wind: 0, ice: 0, surf: 0.42 },
  3: { tint: [.190, .390, .660], bed: [.50, .48, .41], weed: .85, shal: [.33, .52, .58], pale: .30, sink: [.115, .056, .066], wind: .15, ice: 0, surf: 0.8 },
  4: { tint: [.120, .265, .315], bed: [.40, .38, .32], weed: .90, shal: [.30, .46, .43], pale: .30, sink: [.125, .066, .078], wind: .55, ice: 0, surf: 1 },
  5: { tint: [.070, .200, .290], bed: [.34, .38, .40], weed: .35, shal: [.30, .48, .54], pale: .30, sink: [.125, .066, .066], wind: .10, ice: 1, surf: 0.35 },
};

const VERT = `
#include <common>
#include <fog_pars_vertex>
#include <shadowmap_pars_vertex>
varying vec2 vP; varying vec3 vView;
void main(){
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  #include <fog_vertex>
  vP = (modelMatrix * vec4(position, 1.)).xz; vView = mvPosition.xyz;
}`;

const FRAG = `
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
varying vec2 vP; varying vec3 vView;
uniform float uT, uWind, uNight; uniform float uOpen; /* 1: open sea as far as one can see (the field only knows what is near) */ uniform vec4 uRot; /* the waves' pattern turned: cos, sin, and moved by */ uniform vec3 uZoom; /* how much nearer the sea is than usual, about which point (the dives of the Leviathan's fight) */
uniform sampler2D uField, uNoise; uniform vec3 uTint, uBed, uShal, uSink; uniform vec4 uMix; /* weed, pale, ice, surf */
uniform vec3 uSea, uSurf[2], uGlint, uRip[${RINGS}];
uniform sampler2D uWake; uniform vec4 uBox; /* the wakes' picture, and where on the water it lies: x, z, width, height */
/* value noise: a texel of uNoise holds the four corners of its cell, so one read serves (and the blend between them stays exact) */
vec4 cell(vec2 i){ return texelFetch(uNoise, ivec2(mod(i, 256.)), 0); }
float vn(vec2 p){ vec2 i = floor(p), f = p - i; f = f*f*(3. - 2.*f); vec4 c = cell(i); return mix(mix(c.x, c.y, f.x), mix(c.z, c.w, f.x), f.y); }
float fbm(vec2 p){ return vn(p)*.55 + vn(p*2.03+7.1)*.3 + vn(p*4.1+3.7)*.15; }
/* x: the distance to the shore in game pixels: 0 on land and on enclosed ponds; y: 1 on a stream, 0 on the sea */
vec2 field(vec2 p){ if (uOpen > .5) return vec2(64., 0.); float x = p.x + 224.; x = x < 0. ? -x : x > 448. ? 896. - x : x; return texture2D(uField, vec2((x*.5 + .5)/${FIELD_W}., (p.y*.5 + .5)/${FIELD_CH * 32}.)).rg * vec2(255.*.5, 1.); }
float shore(vec2 p){ return field(p).x; }
/* the ships' wakes (wake.js draws them): x the bow wave's arms, y the churned water */
vec2 wake(vec2 p){ vec2 q = (p - uBox.xy)/uBox.zw; return q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. ? vec2(0.) : texture2D(uWake, q).rg; }
/* splashes: x the ring's height, y the foam in the middle */
vec2 rip(vec2 p){ vec2 r = vec2(0.);
  for (int i = 0; i < ${RINGS}; i++) { vec3 b = uRip[i]; if (b.z < 0.) break; /* (newest first) */ float l = distance(p, b.xy), k = l - b.z*24.;
    r.x += sin(k*.8) * exp(-k*k/60.) * exp(-b.z*.8); r.y = max(r.y, exp(-l*l/(16.+b.z*70.)) * exp(-b.z*1.7) * 1.5); }
  return r; }
/* cell pattern: x the distance to the nearest edge between cells, y to the nearest point */
vec2 cells(vec2 p, float t){ vec2 i = floor(p), f = fract(p); float a = 8., b = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = .5 + .42*sin(t + 6.283*cell(i+g).xw), r = g + o - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return vec2(sqrt(b) - sqrt(a), sqrt(a)); }
float hn(vec2 q, float d, float t){
  vec2 r = vec2(.94*q.x + .34*q.y, -.34*q.x + .94*q.y); r += vec2(vn(q*.016 + t*.04), vn(q*.019 + 17. - t*.05))*30.;
  float a = pow(.5 + .5*sin(r.y*.088 - t*1.0 + vn(r*vec2(.03,.01))*3.), 1.9), b = pow(.5 + .5*sin(r.y*.17 + r.x*.045 - t*1.5), 1.6), e = pow(.5 + .5*sin(r.y*.15 - r.x*.085 - t*1.3), 1.6);
  float h = (a*1.7 + b*.65 + e*.5)*(.72 + .28*uWind) + (vn(r*vec2(.16,.34) - vec2(0.,t*.9))*.75 + vn(r*vec2(.37,.7) + t*.8)*.17)*(.6 + .4*uWind);
  h *= .35 + .65*smoothstep(0., 38., d);
  return h + pow(.5 + .5*sin(d*.33 + t*1.35 + vn(q*.03)*4.), 2.)*exp(-d/17.)*(.7 + .5*uWind); }
void main(){
  vec2 p = vP, q = uZoom.yz + (p - uZoom.yz)/uZoom.x; q = vec2(uRot.x*q.x - uRot.y*q.y, uRot.y*q.x + uRot.x*q.y) + uRot.zw; vec2 ex = 1.3*uRot.xy, ez = 1.3*vec2(-uRot.y, uRot.x); float t = uT, d0 = shore(p); if (d0 < .85) { gl_FragColor = vec4(0.); return; } /* (a pond, or under the land: the painted ground shows) */
  float dk = mix(1., .3, uNight); vec2 rp = rip(p), wk = wake(p);
  if (field(p).y > .5) { /* a stream: no surf; clear at its banks, blue-green in the middle, fine ripples running down it */
    float k = smoothstep(.5, 5.5, d0), a = vn(vec2(p.x*.11 - t*.9, p.y*.42)), b = vn(vec2(p.x*.32 - t*1.7, p.y*.8 + 9.));
    vec3 c = mix(vec3(.34,.41,.33), mix(uSea, vec3(.10,.36,.47), .62), k)*mix(1., .35, uNight); c *= .84 + .32*a; c += vec3(.16,.19,.19)*smoothstep(.66, .86, a*.5 + b*.5)*k*dk;
    c = mix(c, uSurf[1], clamp(rp.y*.8 + smoothstep(.2, .9, wk.x + wk.y)*.5, 0., .8)); c *= mix(.58, 1., getShadowMask()); c = pow(clamp(c, 0., 1.), vec3(2.2))*.86;
    float m = min(c.r, min(c.g, c.b)); c += (m < .04 ? sqrt(m/6.25) : m + .04) - m; gl_FragColor = vec4(c, 1.);
    #include <fog_fragment>
    return; }
  float h = hn(q, d0, t); vec2 s = (vec2(hn(q+ex, shore(p+vec2(1.3,0.)), t), hn(q+ez, shore(p+vec2(0.,1.3)), t)) - h)/1.3; s += (vec2(rip(p+vec2(1.,0.)).x, rip(p+vec2(0.,1.)).x) - rp.x)*.5;
  /* (the bed as the slopes bend the view of it) */
  vec2 b = p + s*8., bq = b; float d = max(shore(b), 0.);
  /* the bed: grey-brown shingle, stones, dark weed */
  vec3 bed = vec3(.13,.20,.15)*dk; if (d < 50.) { float weed = smoothstep(.47, .6, fbm(bq*.055)), st = cells(bq/4.5, 1.).y; bed = mix(uBed*(.82 + .3*vn(bq*.5))*(1.08 - st*.28), vec3(.13,.20,.15), weed*uMix.x)*dk; bed = mix(bed, vec3(.13,.20,.15)*dk, smoothstep(26., 49., d)); } /* (further out it cannot be seen) */
  vec3 tint = uTint, deep = mix(tint*.72, tint*1.28, clamp(.5 + (vn(q*.012) - .5)*.8 + (h - 1.1)*.17, 0., 1.))*mix(1., .5, uNight);
  vec3 c = mix(deep, bed, exp(-d*uSink)*.92); c = mix(c, uShal*dk, uMix.y*exp(-pow((d-12.)/12., 2.)));
  float li = s.x*.55 + s.y*.95; c *= clamp(1. + li*(1.75 + .1*uWind), .55, 1.7);
  /* light through the thin crests, and the pale sky on the far slopes */
  c = mix(c, vec3(dot(c, vec3(.3,.59,.11)))*vec3(.93,1.02,1.05), .09); c += vec3(.03,.075,.06)*smoothstep(1.3, 2.4, h)*dk; c = mix(c, vec3(.60,.70,.74)*dk, clamp(-s.y*.42 + .03, 0., .3));
  if (li > .34) { float gl = smoothstep(.34, .6, li)*smoothstep(.55, .8, vn(q*vec2(.5,.9) + t)); c = mix(c, mix(uGlint, vec3(.86,.92,.93), .5), gl*.38*smoothstep(.4, .7, vn(q*.02 - t*.03))); }
  float n = vn(q*.3 + t*.4), lim = mix(2.62, 3.02, uWind), ce = h > lim - .55 || d0 < 34. || wk.x + wk.y > .1 || rp.y > .01 ? 1. - cells(q/5.5 + s*.8, t*.9).x : 0.; /* (the lace of the foam, only where there can be some) */
  float f = smoothstep(lim, lim + .4, h + (n - .5)*.9)*smoothstep(14., 34., d0)*(.45 + .55*ce)*.9;
  f += smoothstep(lim - .35, lim + .3, h + .15)*smoothstep(.8, .97, ce)*.2*uWind;
  float br = pow(.5 + .5*sin(d0*.33 + t*1.35 + vn(q*.03)*4.), 5.); f += br*smoothstep(26. + 6.*uWind, 6., d0)*smoothstep(.2, .55, vn(q*.07 + 5. + t*.05))*(.18 + .6*ce*ce)*uMix.w;
  float e = 4.2 + 2.6*sin(t*1.0 + vn(q*.04)*7.) + uWind*1.5; f += (smoothstep(e, e - 2.8, d0 + n*2.5) + smoothstep(e + 6., e - 1., d0)*smoothstep(.8, .97, ce)*.5)*uMix.w;
  f += smoothstep(.12, .8, wk.x + wk.y)*(.45 + .65*smoothstep(.55, .95, ce)) + rp.y*(.5 + .5*ce); c = mix(c, mix(uSurf[1], uSurf[0], .3), clamp(f, 0., .93));
  /* the moon's road: a broken band of light that stays under the eye */
  if (uNight > .5) { float mr = (p.x - 34. + 26.*(vn(q*.021 + t*.05) - .5))/46.; c += vec3(.50,.62,.80)*exp(-mr*mr)*smoothstep(.10, .55, li + .35*vn(q*vec2(.30,.9) + t*.7))*.42; }
  /* drift ice: floes crowd towards the fast ice and thin out to sea; each lies on its own shade, grey and wet at the rim, its snow lit from the left */
  if (uMix.z > .5) { vec2 fq = p + vec2(sin(t*.23 + p.y*.02), cos(t*.19 + p.x*.02))*1.6; float near = smoothstep(58., 6., d0);
    for (int k = 0; k < 2; k++) { float S = k == 0 ? 21. : 8.5; vec2 u = fq/S + float(k)*3.7, i0 = floor(u), f0 = fract(u), g1 = vec2(0.); float a = 8.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), r = g + .5 + .36*(cell(i0+g).xw*2. - 1.) - f0; float l = dot(r, r); if (l < a) { a = l; g1 = g; } }
      vec2 id = i0 + g1; float e2 = 8.; vec2 mr = g1 + .5 + .36*(cell(id).xw*2. - 1.) - f0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { if (x == 0 && y == 0) continue; vec2 r = g1 + vec2(x, y) + .5 + .36*(cell(id + vec2(x, y)).xw*2. - 1.) - f0; e2 = min(e2, dot(.5*(mr + r), normalize(r - mr))); }
      vec4 rd = cell(id + 31.); float there = step(rd.x, (k == 0 ? .10 : .07) + near*(k == 0 ? .62 : .78)), ed = (e2 - .05 - .16*rd.y*(1. - near*.7))*S + (vn(p*.9) - .5)*1.1;
      c *= 1. - .42*there*smoothstep(-2.4, 0., ed)*step(ed, 0.); float on = there*smoothstep(0., .5, ed); vec3 sn = mix(vec3(.60,.70,.80), vec3(.84,.89,.94), smoothstep(.6, 2.2, ed + (vn(p*.35) - .5)*1.6)); sn *= .93 + .10*vn(p*.22 + rd.zw*9.) + .05*clamp(-mr.x*1.6, -1., 1.); c = mix(c, sn, on); } }
  /* the shadows of what flies over it and stands beside it, and the light of blasts */
  c *= mix(.58, 1., getShadowMask());
  c = pow(clamp(c, 0., 1.), vec3(2.2))*.86;
  #if NUM_POINT_LIGHTS > 0
  for (int i = 0; i < NUM_POINT_LIGHTS; i++) { if (pointLights[i].color.r <= 0.) continue; vec3 v = pointLights[i].position - vView; c += pointLights[i].color*getDistanceAttenuation(length(v), pointLights[i].distance, pointLights[i].decay)*(c + .03)*mix(.35, 1.5, uNight); }
  #endif
  /* the output pass's NeutralToneMapping takes a little off the darks: add it first */
  float m = min(c.r, min(c.g, c.b)); c += (m < .04 ? sqrt(m/6.25) : m + .04) - m;
  gl_FragColor = vec4(c, 1.);
  #include <fog_fragment>
}`;

/* 256 x 256 random numbers, each texel with its right, lower and lower right neighbours' */
const noise = (() => { const N = 256, r = new Uint8Array(N * N), d = new Uint8Array(N * N * 4); let s = 1989; for (let i = 0; i < r.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; r[i] = s >>> 24; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 4, a = (i + 1) % N, b = ((j + 1) % N) * N; d[o] = r[j * N + i]; d[o + 1] = r[j * N + a]; d[o + 2] = r[b + i]; d[o + 3] = r[b + a]; }
  const t = new THREE.DataTexture(d, N, N); t.needsUpdate = true; return t; })();

/* the sea: { mesh, mat (the shader; its uniforms are kept by main.js), pass(renderer, scene, camera, w, h), dispose } */
export const SEA_LAYER = 1; /* (the lights shine on this layer too) */
export function makeSea(night, field, level = 1) {
  const geo = new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), mat = northernSea(night, field, CLIMATE[level] || CLIMATE[1]), rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
  const show = new THREE.ShaderMaterial({ uniforms: { uPic: { value: rt.texture }, uSize: { value: new THREE.Vector2(1, 1) } }, vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D uPic; uniform vec2 uSize; void main(){ vec4 c = texture2D(uPic, gl_FragCoord.xy/uSize); if (c.a < .5) discard; gl_FragColor = vec4(c.rgb/c.a, 1.); }' });
  const mesh = new THREE.Mesh(geo, show), src = new THREE.Mesh(geo, mat); src.receiveShadow = true; src.layers.set(SEA_LAYER); mesh.add(src); mesh.renderOrder = -2; /* (first of all: what lies under it is drawn onto it next, sea3d.js) */ const black = new THREE.Color(0), keep = new THREE.Color();
  return { mesh, mat, rt, breeze: (CLIMATE[level] || CLIMATE[1]).wind, /* (at least this much wind) */
    /* w, h: the drawing buffer's size; scale: the picture's size against it. The shadows are those of the frame before: they are drawn with the scene, after this */
    pass(renderer, scene, camera, w, h, scale) {
      const rw = Math.max(2, Math.round(w * scale)), rh = Math.max(2, Math.round(h * scale)); if (rt.width !== rw || rt.height !== rh) rt.setSize(rw, rh);
      show.uniforms.uSize.value.set(w, h); const bg = scene.background, mask = camera.layers.mask, auto = renderer.shadowMap.autoUpdate, a = renderer.getClearAlpha(); renderer.getClearColor(keep);
      scene.background = null; camera.layers.set(SEA_LAYER); renderer.shadowMap.autoUpdate = false; renderer.setClearColor(black, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.setClearColor(keep, a); renderer.shadowMap.autoUpdate = auto; camera.layers.mask = mask; scene.background = bg;
    },
    dispose() { geo.dispose(); mat.dispose(); show.dispose(); rt.dispose(); } };
}
function northernSea(night, field, C) {
  const L = LOOK[night ? 1 : 0], u = {
    ...THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog]),
    uT: { value: 0 }, uZoom: { value: new THREE.Vector3(1, 0, 0) }, uOpen: { value: 0 }, uRot: { value: new THREE.Vector4(1, 0, 0, 0) }, uWind: { value: 0 }, uNight: { value: night ? 1 : 0 }, uField: { value: field }, uNoise: { value: noise },
    uTint: { value: new THREE.Vector3(...C.tint) }, uBed: { value: new THREE.Vector3(...C.bed) }, uShal: { value: new THREE.Vector3(...C.shal) }, uSink: { value: new THREE.Vector3(...C.sink) }, uMix: { value: new THREE.Vector4(C.weed, C.pale, C.ice, C.surf) },
    uSea: { value: hex(L.sea) }, uSurf: { value: L.surf.map(hex) }, uGlint: { value: hex(L.glint) },
    uWake: { value: null }, uBox: { value: new THREE.Vector4(0, 0, 1, 1) },
    uRip: { value: Array.from({ length: RINGS }, () => new THREE.Vector3(0, 0, -1)) },
  };
  return new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, lights: true, fog: true });
}

/* the shore distances' texture: a row for every 2 px, FIELD_CH chunks round */
export function seaField() {
  const data = new Uint8Array(FIELD_W * FIELD_CH * 32 * 2).map((v, i) => i & 1 ? 0 : SHORE_MAX * 2), t = new THREE.DataTexture(data, FIELD_W, FIELD_CH * 32, THREE.RGFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
  t.clear = v => { for (let i = 0; i < data.length; i += 2) { data[i] = v * 2; data[i + 1] = 0; } t.needsUpdate = true; }; /* (a new level: open sea everywhere, or none until its ground is built) */
  t.at = (p, i, j) => data[((((-p * 32) % (FIELD_CH * 32) + FIELD_CH * 32) % (FIELD_CH * 32) + j) * W + i) * 2];
  /* chunk p's part, from the land (1) or water (0) of the chunks above it, itself and below it (null where there is none): 225 x 32 cells each.
     streams: on the older ground, narrow water is a stream, also where a bridge cuts a short piece off */
  const W = FIELD_W, H = 96, N = W * H;
  t.setChunk = (...a) => { for (const _ of t.chunkSteps(...a)); };
  t.chunkSteps = function* (p, above, own, below, streams) { /* (in parts: main.js builds the ground a part a frame; each run has its own working arrays, as another chunk may be done in between) */
    const D = new Float32Array(N), seen = new Uint8Array(N), parts = [], brook = new Uint8Array(N);
    [above || own, own, below || own].forEach((m, k) => { for (let i = 0; i < W * 32; i++) D[k * W * 32 + i] = m[i] ? 0 : 1e4; });
    /* small enclosed waters (a village pond, a blue roof): left as painted */
    seen.fill(0); brook.fill(0); parts.length = 0;
    for (let s = 0; s < N; s++) { if (seen[s] || !D[s]) continue; const q = [s]; seen[s] = 1; let open = false;
      for (let k = 0; k < q.length; k++) { const o = q[k], i = o % W, j = o / W | 0; if (!j || j === H - 1) open = true;
        if (i > 0 && !seen[o - 1] && D[o - 1]) { seen[o - 1] = 1; q.push(o - 1); } if (i < W - 1 && !seen[o + 1] && D[o + 1]) { seen[o + 1] = 1; q.push(o + 1); }
        if (j > 0 && !seen[o - W] && D[o - W]) { seen[o - W] = 1; q.push(o - W); } if (j < H - 1 && !seen[o + W] && D[o + W]) { seen[o + W] = 1; q.push(o + W); } }
      if (!open && q.length < (streams ? 24 : 700)) for (const o of q) D[o] = 0; else if (streams) parts.push(q); }
    yield;
    /* the distance: two sweeps, a cell 2 px wide */
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = j * W + i; let d = D[o]; if (!d) continue; if (i && D[o - 1] + 2 < d) d = D[o - 1] + 2; if (j) { const u = o - W; if (D[u] + 2 < d) d = D[u] + 2; if (i && D[u - 1] + 2.83 < d) d = D[u - 1] + 2.83; if (i < W - 1 && D[u + 1] + 2.83 < d) d = D[u + 1] + 2.83; } D[o] = d; }
    yield;
    for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) { const o = j * W + i; let d = D[o]; if (!d) continue; if (i < W - 1 && D[o + 1] + 2 < d) d = D[o + 1] + 2; if (j < H - 1) { const u = o + W; if (D[u] + 2 < d) d = D[u] + 2; if (i < W - 1 && D[u + 1] + 2.83 < d) d = D[u + 1] + 2.83; if (i && D[u - 1] + 2.83 < d) d = D[u - 1] + 2.83; } D[o] = d; }
    yield;
    for (const q of parts) { let m = 0; for (const o of q) if (D[o] > m) m = D[o]; if (m < 20) for (const o of q) brook[o] = 255; } /* (at its widest under 40 px: a stream) */
    const r0 = ((-p * 32) % (FIELD_CH * 32) + FIELD_CH * 32) % (FIELD_CH * 32);
    for (let j = 0; j < 32; j++) for (let i = 0; i < W; i++) { let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += Math.min(SHORE_MAX, D[(32 + j + b) * W + Math.min(W - 1, Math.max(0, i + a))]); const o = ((r0 + j) * W + i) * 2, k = (32 + j) * W + i; data[o] = s / 9 * 2; data[o + 1] = Math.max(brook[k], i ? brook[k - 1] : 0, i < W - 1 ? brook[k + 1] : 0, brook[k - W], brook[k + W]); }
    t.needsUpdate = true;
  };
  return t;
}
