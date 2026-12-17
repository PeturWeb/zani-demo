/* 3D зимен екип на чист WebGL по снимка на реален артикул (img/norex-ref.webp): меланжово яке с висока яка
   и качулка, панталон с цип на крачола и боти. Дрехите са SDF форми, превърнати в мрежа при зареждане.
   Сцени: екип → трима → размери → сгънат в кутия за доставка. */
window.ZaniScene = function (canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('OES_element_index_uint')) return null;
  const PI = Math.PI, CY = .22; /* център на екипа по височина */

  /* ---------- шейдъри ---------- */
  const VS = `
  attribute vec3 aPos, aNor;
  attribute vec4 aInfo;
  uniform mat4 uModel, uProj, uLight;
  uniform vec3 uOff, uInvS2;
  uniform float uFold, uShift, uPants;
  varying vec3 vN, vW, vO, vON;
  varying vec4 vI, vS;
  vec3 folded(vec3 p){
    if(uPants < .5){ float a = abs(p.x), over = smoothstep(.55, .75, a);
      a = a > .62 ? .62 - (a - .62)*1.25 : a;
      return vec3(sign(p.x)*a, (p.y - 1.3)*.8 + .65 - over*.12, p.z*.14 + over*.1); }
    float y = p.y > -1.15 ? p.y : -2.3 - p.y;
    return vec3(p.x*.85, y*.78 - .1, p.z*.14 - .12 + (p.y < -1.15 ? .1 : 0.0));
  }
  void main(){
    vec3 p = aPos, n = aNor;
    if(uFold > 0.0){ p = mix(p, folded(p), uFold); n = mix(n, vec3(0.0, 0.0, aNor.z < 0.0 ? -1.0 : 1.0), uFold); }
    vec4 w = uModel * vec4(p - vec3(0.0, uShift, 0.0) + uOff, 1.0);
    vN = mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * (n * uInvS2);
    vW = w.xyz; vO = aPos; vON = aNor; vI = aInfo; vS = uLight * w;
    gl_Position = uProj * w;
  }`;

  const DEPTH = `
  precision highp float;
  void main(){ vec4 e = fract(gl_FragCoord.z * vec4(1.0, 255.0, 65025.0, 16581375.0));
    gl_FragColor = e - e.yzww * vec4(1.0/255.0, 1.0/255.0, 1.0/255.0, 0.0); }`;

  /* видове: 0 яке, 1 панталон, 2 боти, 8 сянка, 10 картон, 11 тиксо, 12 етикет, 13 текст, 14 метал, 15 връв, 16 емблема */
  const FS = `
  precision highp float;
  varying vec3 vN, vW, vO, vON;
  varying vec4 vI, vS;
  uniform vec3 uColor;
  uniform float uZipY, uFold;
  uniform sampler2D uShadow, uBadge;
  float hash(vec3 p){ p = fract(p*.3183099 + vec3(.1,.17,.13)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z); }
  float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p-a, ba = b-a; return length(pa - ba*clamp(dot(pa,ba)/dot(ba,ba), 0.0, 1.0)); }
  float unpack(vec4 c){ return dot(c, vec4(1.0, 1.0/255.0, 1.0/65025.0, 1.0/16581375.0)); }
  float lit(float bias){
    vec3 q = vS.xyz/vS.w*.5 + .5;
    if(q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 1.0;
    float s = 0.0;
    for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) s += step(q.z - bias, unpack(texture2D(uShadow, q.xy + vec2(float(i), float(j))*1.5/1024.0)));
    return s/9.0;
  }
  void main(){
    float kind = vI.x, t = vI.y, ang = vI.z, ao = vI.w;
    if(abs(kind - 8.0) < .5){ float a = .42*smoothstep(1.0, .05, length(vI.yz)); gl_FragColor = vec4(vec3(.10,.15,.24)*a, a); return; }
    vec3 n = normalize(vN), v = normalize(vec3(0.0,0.0,12.0) - vW);
    bool back = !gl_FrontFacing && uFold < .05 && kind < 1.5;
    if(dot(n, v) < 0.0) n = -n;
    vec3 o = vO, on = normalize(vON);
    vec3 base = uColor;
    float gloss = 0.0, gpow = 30.0, fuzz = 1.0;

    if(kind < 1.5){
      if(kind < .5 && on.z > .1 && abs(o.x) < smoothstep(uZipY + .04, uZipY + .6, o.y)*.17*(1.0 - uFold)) discard;
      /* меланж: светли и тъмни нишки */
      base *= .70 + .38*noise(o*105.0) + .22*noise(o*40.0) + .10*noise(o*7.0);
      base += step(.76, noise(o*165.0))*.03;
      n = normalize(n + (vec3(noise(o*55.0), noise(o*55.0 + 7.3), noise(o*55.0 + 19.1)) - .5)*.34);
      bool lining = back || (kind < .5 && o.y > 1.9 && length(o.xz*vec2(1.0,1.15)) < .272) || on.y < -.86 && (t > .9 || o.y < -2.2);
      if(lining){ base = (uColor*.45 + .012)*(.62 + .7*noise(o*62.0)); fuzz = 1.6; }
      else {
        float d = 1.0, zip = 1.0, along = o.y, a = abs(o.x);
        if(kind < .5){
          if(t > -.5){
            d = abs(t - .9)*1.6;
            if(t > .9) base *= .68 + .32*step(.42, fract(ang*7.0));
            float band = abs(t + .04*cos(ang) - .73) - .027;
            if(band < 0.0){ base = vec3(.05,.053,.06); gloss = .3; gpow = 16.0; fuzz = .25; }
            d = min(d, abs(band));
          } else {
            if(o.y < .24) base *= .70 + .30*step(.45, fract(atan(o.x, o.z)*30.0));
            d = min(abs(o.y - .24), abs(o.y - 1.36) + step(.6, a));
            d = min(d, seg(vec2(a, o.y), vec2(.2,2.12), vec2(.68,1.52)));
            if(on.z > .2){
              if(o.y > .1) zip = a;
              zip = min(zip, seg(vec2(a, o.y), vec2(.37,1.03), vec2(.47,.52)));
            }
          }
        } else {
          if(o.y > -.02) base *= .72 + .28*step(.45, fract(atan(o.x, o.z)*30.0));
          d = min(abs(o.y + .02), abs(o.y + 2.16));
          if(on.z > 0.0 && o.y > -.45) d = min(d, a);
          if(on.z > -.25){
            d = min(d, seg(vec2(a, o.y), vec2(.3,-.03), vec2(.54,-.33)));
            if(o.x > 0.0) zip = seg(o.xy, vec2(.535,-.44), vec2(.565,-.98));
          }
        }
        base *= 1.0 - .42*(1.0 - smoothstep(.003, .015, d));
        base *= 1.0 + .2*(1.0 - smoothstep(.003, .009, abs(d - .03)))*step(.4, fract((o.x + o.y)*23.0));
        if(zip < .03){
          base = vec3(.045,.048,.055); fuzz = .2; gloss = .15;
          if(zip < .0105){ base = mix(vec3(.02), vec3(.24,.25,.28), step(.45, fract(along*68.0))); gloss = .7; gpow = 45.0; }
        } else if(zip < .046) base *= .68;
      }
    } else if(kind < 2.5){
      base = vec3(.075,.072,.074)*(.75 + .5*noise(o*55.0)); gloss = .45; gpow = 20.0; fuzz = .35;
      if(o.y < -2.535){ base = vec3(.045)*(.65 + .7*step(.5, fract((o.z + o.x*.3)*16.0))); gloss = .1; }
      else {
        if(on.z > .15 && abs(abs(o.x) - .49) < .085 && o.y > -2.43) base = mix(base, vec3(.015), step(.55, fract(o.y*18.0 + abs(abs(o.x)-.49)*4.0)));
        base *= 1.0 - .55*(1.0 - smoothstep(.004, .014, abs(o.y + 2.53)));
      }
    } else if(kind < 10.5){
      base = vec3(.62,.45,.29)*(.86 + .14*noise(vec3(t*38.0, ang*4.0, 0.0)) + .10*noise(vec3(t*90.0, ang*90.0, 3.0))); fuzz = 0.0;
    } else if(kind < 11.5){ base = vec3(.62,.15,.11); gloss = .4; fuzz = 0.0; }
    else if(kind < 12.5){ base = vec3(.93,.92,.89); fuzz = 0.0; }
    else if(kind < 13.5){ base = vec3(.12); fuzz = 0.0; }
    else if(kind < 14.5){ base = vec3(.6,.61,.64); gloss = 1.0; gpow = 40.0; fuzz = 0.0; }
    else if(kind < 15.5){ base = vec3(.07,.072,.08)*(.8 + .4*noise(o*120.0)); gloss = .2; }
    else { base = texture2D(uBadge, vec2(t, ang)).rgb*.95 + .015; gloss = .25; fuzz = 0.0; }

    /* слънце отляво горе, синьо небе и отражение от снега */
    vec3 alb = pow(max(base, 0.0), vec3(2.2)), L = normalize(vec3(-.55,.6,.58));
    float nl = dot(n, L), nv = max(dot(n, v), 0.0);
    float sh = lit(.0016 + .004*(1.0 - max(nl, 0.0)));
    vec3 amb = mix(vec3(.45,.48,.55), vec3(.54,.63,.83), n.y*.5 + .5);
    vec3 col = alb*(amb*ao + vec3(1.9,1.72,1.5)*max((nl + .2)/1.2, 0.0)*sh*mix(.5, 1.0, ao) + vec3(.35,.5,.8)*max(dot(n, vec3(.85,.1,-.5)), 0.0));
    col += (alb*1.5 + .009)*vec3(.72,.84,1.0)*pow(1.0 - nv, 3.0)*fuzz*ao*.9;
    col += gloss*pow(max(dot(n, normalize(L + v)), 0.0), gpow)*(.3 + .7*sh)*.16;
    col = col/(1.0 + col*.18);
    gl_FragColor = vec4(pow(col, vec3(1.0/2.2)), 1.0);
  }`;

  const SNOW_VS = `
  attribute vec4 aSeed;
  uniform mat4 uProj;
  uniform float uTime, uHW, uHH, uDpr;
  varying float vA;
  void main(){
    float z = mix(-5.0, 3.0, aSeed.z);
    float fall = fract(aSeed.y - uTime*(.025 + .035*aSeed.w));
    vec3 p = vec3((aSeed.x*2.0 - 1.0)*uHW*1.5 + sin(uTime*.7 + aSeed.w*40.0)*.2, (fall*2.0 - 1.0)*uHH*1.5, z);
    gl_Position = uProj * vec4(p, 1.0);
    gl_PointSize = (1.6 + 4.0*aSeed.w*aSeed.w*aSeed.w + max(z, 0.0)*1.2)*uDpr;
    vA = .92 - max(z, 0.0)*.16;
  }`;
  const SNOW_FS = `
  precision mediump float;
  varying float vA;
  void main(){ float a = vA*smoothstep(.5, .12, length(gl_PointCoord - .5)); gl_FragColor = vec4(vec3(a), a); }`;

  function program(vsrc, fsrc) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vsrc], [gl.FRAGMENT_SHADER, fsrc]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    ['aPos', 'aNor', 'aInfo'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(p)); return null; }
    const cache = {};
    return { p, u: n => n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(p, n)) };
  }
  const main = program(VS, FS), depth = program(VS, DEPTH), snow = program(SNOW_VS, SNOW_FS);
  if (!main || !depth || !snow) return null;

  /* ---------- математика ---------- */
  const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const mix = (a, b, t) => a + (b - a) * t;
  const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const gauss = (x, m, w) => Math.exp(-(((x - m) / w) ** 2));
  const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const M = (...m) => m.reduce(mul);
  const T = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const S = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
  const RX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
  const RY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };

  /* ---------- форми на дрехите (SDF) ---------- */
  const hash = (x, y, z) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, y, z) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    let a = x - i, b = y - j, c = z - k; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); c *= c * (3 - 2 * c);
    return mix(mix(mix(hash(i, j, k), hash(i + 1, j, k), a), mix(hash(i, j + 1, k), hash(i + 1, j + 1, k), a), b),
      mix(mix(hash(i, j, k + 1), hash(i + 1, j, k + 1), a), mix(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), a), b), c);
  };
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
  const ellipsoid = (x, y, z, a, b, c) => { const k0 = Math.hypot(x / a, y / b, z / c), k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c)); return k1 ? k0 * (k0 - 1) / k1 : -Math.min(a, b, c); };
  function spline(rows, x) { /* Catmull-Rom по редове [x, v1, v2] */
    let i = 0; while (i < rows.length - 2 && x > rows[i + 1][0]) i++;
    const p0 = rows[Math.max(0, i - 1)], p1 = rows[i], p2 = rows[i + 1], p3 = rows[Math.min(rows.length - 1, i + 2)];
    const t = clamp((x - p1[0]) / (p2[0] - p1[0])), t2 = t * t, t3 = t2 * t;
    return [1, 2].map(k => .5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3));
  }
  /* тяло с елиптично сечение по височина */
  function loft(rows) {
    const lo = rows[0][0], hi = rows[rows.length - 1][0];
    const table = Array.from({ length: 201 }, (_, i) => spline(rows, lo + (hi - lo) * i / 200));
    return (x, y, z) => {
      const [a, b] = table[Math.round(clamp((y - lo) / (hi - lo)) * 200)];
      const d = (Math.hypot(x / a, z / b) - 1) * Math.min(a, b) + .03, e = Math.max(lo - y, y - hi) + .03;
      return Math.min(Math.max(d, e), 0) + Math.hypot(Math.max(d, 0), Math.max(e, 0)) - .03;
    };
  }
  let CT = 0, CA = 0; /* къде по веригата е последната най-близка точка */
  function chain(pts) {
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
    return (x, y, z) => {
      let best = 1e9;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
        const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)), dx = px - bx * h, dy = py - by * h, dz = pz - bz * h;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) - (a[3] + (b[3] - a[3]) * h);
        if (d < best) { best = d; CT = (len[i] + (len[i + 1] - len[i]) * h) / len[len.length - 1]; CA = Math.atan2(dz, dx); }
      }
      return best;
    };
  }

  const torso = loft([[.11, .60, .29], [.18, .622, .30], [.26, .615, .30], [.38, .665, .345], [.68, .615, .325], [1.05, .64, .345], [1.45, .73, .39], [1.75, .76, .375], [1.98, .70, .33], [2.12, .52, .28], [2.22, .30, .23]]);
  const sleeve = chain([[.50, 1.86, 0, .27], [.76, 1.70, 0, .245], [.93, 1.14, -.03, .205], [1.02, .78, .03, .182], [1.07, .50, .09, .158], [1.09, .35, .11, .128]]);
  let ST = -1, SA = 0;
  function jacket(x, y, z) {
    const ax = Math.abs(x);
    const body = torso(x, y, z);
    const arm = ax > .25 ? Math.max(sleeve(ax, y, z), .36 - y) : 1;
    ST = arm < body ? CT : -1; SA = CA;
    let d = smin(body, arm, .06);
    d = smin(d, smin(ellipsoid(x, y - 2.19, z + .25, .53, .28, .21), ellipsoid(x, y - 1.86, z + .35, .37, .33, .13), .08), .06);
    const r = Math.hypot(x, z * 1.15);
    d = Math.max(d, -Math.max(r - .252, 1.99 - y));              /* отвор за врата */
    const collar = Math.hypot(r - (.292 - (y - 2.1) * .05), Math.max(y - 2.43, 2.02 - y, 0)) - .034;
    d = smin(d, collar, .025);
    if (d < .07 && d > -.07) { /* гънки */
      if (ST >= 0) d += .019 * gauss(ST, .52, .09) * Math.sin(ST * 74 + SA * 2) + .017 * gauss(ST, .83, .06) * Math.sin(ST * 105 - SA * 2) + .007 * gauss(ST, .25, .12) * Math.sin(ST * 40 + SA * 3);
      else d += .014 * gauss(y, .42, .15) * Math.sin(y * 40 + Math.sin(x * 6) * 2.2 + z * 3) + .012 * gauss(ax, .46, .17) * gauss(y, 1.3, .32) * Math.sin((y + ax * 1.5) * 24);
      d += .022 * (noise(x * 4.2, y * 5.5, z * 4.2) - .5) + .009 * (noise(x * 11, y * 13, z * 11) - .5);
    }
    return d;
  }
  const hips = loft([[-.36, .555, .27], [-.15, .60, .30], [.05, .585, .29], [.2, .56, .27]]);
  const leg = chain([[.29, -.1, 0, .31], [.335, -.62, 0, .27], [.375, -1.22, .02, .228], [.43, -1.76, 0, .208], [.48, -2.35, 0, .192]]);
  let LT = -1, LA = 0;
  function pants(x, y, z) {
    const ax = Math.abs(x), l = leg(ax, y, z);
    LT = CT; LA = CA;
    let d = Math.max(smin(hips(x, y, z), l, .07), -2.27 - y);
    if (d < .07 && d > -.07) {
      d += .024 * gauss(y, -2.1, .15) * Math.sin(y * 46 + Math.atan2(z, ax - .46) * 1.6) + .012 * gauss(y, -1.24, .2) * Math.sin(y * 34 + ax * 9 + z * 5)
        + .012 * gauss(y, -.42, .17) * Math.sin((y - ax * 1.25) * 32);
      d += .018 * (noise(x * 5, y * 4, z * 5) - .5) + .008 * (noise(x * 12, y * 14, z * 12) - .5);
    }
    return d;
  }
  function boot(x, y, z) {
    const X = Math.abs(x) - .49;
    const foot = ellipsoid(X, y + 2.46, z - .1, .17, .125, .31);
    const h = clamp((y + 2.45) / .43), shaft = Math.hypot(X, y + 2.45 - h * .43, z + .02) - mix(.168, .152, h);
    const qx = Math.abs(X) - .12, qy = Math.abs(y + 2.575) - .02, qz = Math.abs(z - .1) - .245;
    const sole = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - .028;
    return Math.max(Math.min(smin(foot, shaft, .08), sole), y + 2.02); /* отгоре е скрита в крачола */
  }

  /* ---------- мрежи ---------- */
  function upload(V, I) {
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(I), gl.STATIC_DRAW);
    return { vb, ib, n: I.length };
  }
  /* „surface nets“: от SDF към мрежа с нормали и запечена сянка в гънките */
  function polygonize(sdf, lo, hi, cell, info, around = sdf) {
    const [nx, ny, nz] = lo.map((v, i) => Math.ceil((hi[i] - v) / cell)), sx = nx + 1, sy = ny + 1;
    const F = new Float32Array(sx * sy * (nz + 1)), at = (i, j, k) => i + sx * (j + sy * k);
    const B = 4, far = cell * 4.5 + .025;
    for (let k = 0; k <= nz; k += B) for (let j = 0; j <= ny; j += B) for (let i = 0; i <= nx; i += B) {
      const c = sdf(lo[0] + (i + 2) * cell, lo[1] + (j + 2) * cell, lo[2] + (k + 2) * cell), skip = Math.abs(c) > far;
      for (let z = k; z < Math.min(k + B, nz + 1); z++) for (let y = j; y < Math.min(j + B, ny + 1); y++) for (let x = i; x < Math.min(i + B, nx + 1); x++)
        F[at(x, y, z)] = skip ? c : sdf(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
    }
    const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const ids = new Int32Array(nx * ny * nz), id = (i, j, k) => ids[i + nx * (j + ny * k)], P = [], c = new Array(8);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let inside = 0;
      for (let b = 0; b < 8; b++) { c[b] = F[at(i + (b & 1), j + (b >> 1 & 1), k + (b >> 2))]; if (c[b] < 0) inside++; }
      if (!inside || inside === 8) continue;
      let x = 0, y = 0, z = 0, m = 0;
      for (const [a, b] of EDGES) if ((c[a] < 0) !== (c[b] < 0)) {
        const t = c[a] / (c[a] - c[b]);
        x += (a & 1) + t * ((b & 1) - (a & 1)); y += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); m++;
      }
      ids[i + nx * (j + ny * k)] = P.length;
      P.push([lo[0] + (i + x / m) * cell, lo[1] + (j + y / m) * cell, lo[2] + (k + z / m) * cell]);
    }
    const I = [], quad = (a, b, c2, d, s) => s ? I.push(a, b, c2, a, c2, d) : I.push(a, c2, b, a, d, c2);
    for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const s = F[at(i, j, k)] < 0;
      console.assert(!s || (i && j && k && i < nx && j < ny && k < nz), 'дрехата е отрязана от мрежата', i, j, k);
      if (i < nx && j > 0 && j < ny && k > 0 && k < nz && s !== F[at(i + 1, j, k)] < 0) quad(id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j, k), id(i, j - 1, k), s);
      if (j < ny && i > 0 && i < nx && k > 0 && k < nz && s !== F[at(i, j + 1, k)] < 0) quad(id(i - 1, j, k - 1), id(i - 1, j, k), id(i, j, k), id(i, j, k - 1), s);
      if (k < nz && i > 0 && i < nx && j > 0 && j < ny && s !== F[at(i, j, k + 1)] < 0) quad(id(i - 1, j - 1, k), id(i, j - 1, k), id(i, j, k), id(i - 1, j, k), s);
    }
    const V = [], e = cell * .5;
    for (const [x, y, z] of P) {
      const a = sdf(x + e, y - e, z - e), b = sdf(x - e, y - e, z + e), d = sdf(x - e, y + e, z - e), f = sdf(x + e, y + e, z + e);
      const n = unit([a - b - d + f, -a - b + d + f, -a + b - d + f]), off = (a + b + d + f) / 4;
      const p = [x - n[0] * off, y - n[1] * off, z - n[2] * off];
      let occ = 0;
      for (let h = .05; h < .2; h += .065) occ += clamp((h - around(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)) / h) / 3;
      V.push(...p, ...n, ...info(...p), 1 - occ * .8);
    }
    return upload(V, I);
  }
  /* правоъгълна решетка: fn(u,v) връща [позиция, нормала, вид, a, b] */
  function grid(nu, nv, fn) {
    const V = [], I = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const [p, n, kind, a, b] = fn(i / nu, j / nv);
      V.push(...p, ...n, kind, a, b, 1);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      I.push(a, b, c, b, d, c);
    }
    return upload(V, I);
  }
  const frontZ = (sdf, x, y) => { let z = .9; for (let i = 0; i < 80 && z > -.2; i++) { const d = sdf(x, y, z); if (d < .001) break; z -= Math.max(d * .7, .002); } return z; };
  function tube(path, r, kind) {
    return grid(8, 30, (u, t) => {
      const P = path(t), Q = path(Math.min(1, t + .03)), R = path(Math.max(0, t - .03));
      const d = unit([Q[0] - R[0], Q[1] - R[1], Q[2] - R[2]]), a = unit([d[1], -d[0], 0]);
      const b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]];
      const th = u * PI * 2, c = Math.cos(th), s = Math.sin(th), n = [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s], w = r(t);
      return [[P[0] + n[0] * w, P[1] + n[1] * w, P[2] + n[2] * w], n, kind, 0, 0];
    });
  }

  /* емблемата се изрязва от снимката на артикула */
  const badgeTex = gl.createTexture(), patch = document.createElement('canvas');
  patch.width = 256; patch.height = 192;
  function loadBadge(img) {
    const g = patch.getContext('2d');
    g.fillStyle = '#111214'; g.fillRect(0, 0, 256, 192);
    if (img) g.drawImage(img, 561, 290, 39, 30, 12, 8, 232, 176);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, badgeTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, patch);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
  }
  loadBadge();
  const photo = new Image();
  photo.onload = () => { loadBadge(photo); canvas.dispatchEvent(new Event('built')); };
  photo.src = 'img/norex-ref.webp';

  /* ---------- кутия ---------- */
  const W = 2.2, H = 2.9, ZB = -.48, ZF = .30;
  const quad = (o, eu, ev, kind = 10) => grid(2, 2, (u, v) => [[0, 1, 2].map(i => o[i] + eu[i] * u + ev[i] * v),
    unit([eu[1] * ev[2] - eu[2] * ev[1], eu[2] * ev[0] - eu[0] * ev[2], eu[0] * ev[1] - eu[1] * ev[0]]), kind, u * Math.hypot(...eu), v * Math.hypot(...ev)]);
  const walls = [
    quad([-W / 2, -H / 2, ZB], [W, 0, 0], [0, H, 0]),
    quad([-W / 2, -H / 2, ZB], [0, 0, ZF - ZB], [0, H, 0]), quad([W / 2, -H / 2, ZB], [0, 0, ZF - ZB], [0, H, 0]),
    quad([-W / 2, H / 2, ZB], [W, 0, 0], [0, 0, ZF - ZB]), quad([-W / 2, -H / 2, ZB], [W, 0, 0], [0, 0, ZF - ZB])
  ];
  /* капаци: [мрежа в координати спрямо пантата, пантата, ос, посока, странични?] */
  const FLAPS = [
    [quad([0, -H / 2, 0], [W / 2, 0, 0], [0, H, 0]), [-W / 2, 0, ZF], RY, -1, true],
    [quad([-W / 2, -H / 2, 0], [W / 2, 0, 0], [0, H, 0]), [W / 2, 0, ZF], RY, 1, true],
    [quad([-W / 2, -H / 2, 0], [W, 0, 0], [0, H / 2, 0]), [0, H / 2, ZF + .014], RX, -1, false],
    [quad([-W / 2, 0, 0], [W, 0, 0], [0, H / 2, 0]), [0, -H / 2, ZF + .014], RX, 1, false]
  ];
  const tape = quad([-W / 2, -.15, 0], [W, 0, 0], [0, .3, 0], 11);
  const label = quad([.18, .48, 0], [.68, 0, 0], [0, .46, 0], 12);
  const lines = [0, 1, 2].map(i => quad([.25, .57 + i * .11, .004], [.54 - i * .1, 0, 0], [0, .04, 0], 13));
  const shadowQuad = grid(1, 1, (u, v) => [[u * 2 - 1, v * 2 - 1, 0], [0, 0, 1], 8, u * 2 - 1, v * 2 - 1]);

  /* ---------- дрехите се изграждат след първото изрисуване на страницата ---------- */
  let G = null;
  const pause = () => new Promise(r => setTimeout(r, 16)); /* между дрехите страницата си поема дъх */
  async function build() {
    const cell = innerWidth > 900 ? .022 : .028;
    const jacketMesh = polygonize(jacket, [-1.36, .06, -.62], [1.36, 2.52, .56], cell, (x, y, z) => { jacket(x, y, z); return [0, ST, ST < 0 ? 0 : SA]; });
    await pause();
    const pantsMesh = polygonize(pants, [-.76, -2.33, -.44], [.76, .26, .44], cell, (x, y, z) => { pants(x, y, z); return [1, LT, LA]; }, (x, y, z) => Math.min(pants(x, y, z), jacket(x, y, z)));
    await pause();
    const bootMesh = polygonize(boot, [-.74, -2.66, -.28], [.74, -1.95, .5], cell * .8, () => [2, -1, 0]);
    const badge = (sdf, x0, x1, y0, y1) => grid(8, 8, (u, v) => {
      const x = mix(x0, x1, u), y = mix(y1, y0, v);
      return [[x, y, frontZ(sdf, x, y) + .012], [.12, 0, 1], 16, u, v];
    });
    const cords = [-1, 1].map(s => tube(t => { const x = s * (.15 + .07 * t), y = 2.24 - .46 * t; return [x, y, frontZ(jacket, x, y) + .018 + .012 * Math.sin(PI * t)]; }, t => t > .84 ? .024 : .011, 15));
    const puller = tube(t => [0, -.13 * t, .014 * t], t => t < .2 ? .026 : t < .5 ? .011 : .03 * Math.sin(PI * Math.min(.95, (t - .42) * 1.7)), 14);
    const zipZ = Array.from({ length: 25 }, (_, i) => frontZ(jacket, 0, 1.2 + i * .05));
    G = {
      jacket: [jacketMesh, ...cords, badge(jacket, .22, .46, 1.64, 1.82)],
      pants: [pantsMesh, badge(pants, .30, .47, -.40, -.27)],
      boots: bootMesh, puller, zipAt: y => zipZ[Math.round(clamp((y - 1.2) / 1.2) * 24)]
    };
    canvas.dispatchEvent(new Event('built'));
  }
  setTimeout(build, 40);

  /* ---------- зимният фон: небе, планини, смърчове и сняг, нарисувани веднъж ---------- */
  const sky = document.getElementById('sky');
  const noise2 = (x, y) => noise(x, y, 0);
  const fbm = (x, y) => .55 * noise2(x, y) + .3 * noise2(x * 2.1, y * 2.1) + .15 * noise2(x * 4.4, y * 4.4);
  function paintSky() {
    if (!sky || !sky.clientWidth) return;
    const W2 = sky.width = Math.round(sky.clientWidth * .6), H2 = sky.height = Math.round(sky.clientHeight * .6);
    const g = sky.getContext('2d'), img = g.createImageData(W2, H2), D = img.data;
    const A = W2 / H2;
    const RANGES = [[[.1, .34], [.42, .40], [.65, .17], [.91, .28]], [[0, .55], [.33, .66], [.55, .57], [1, .42]]];
    const layers = RANGES.map((peaks, l) => Array.from({ length: W2 }, (_, x) => {
      const X = x / H2, top = Math.min(...peaks.map(([fx, y]) => y + Math.abs(X - fx * A) * (l ? .5 : .66)));
      return top + (fbm(X * 8, l * 9.1) - .5) * .12 + (noise2(X * 34, l * 3.7) - .5) * .034;
    }));
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
      const X = x / H2, Y = y / H2, h = smooth(0, .62, Y);
      const air = [mix(92, 218, h), mix(130, 231, h), mix(180, 245, h)];
      let c = mix3(air, [246, 249, 253], smooth(.54, .82, fbm(X * 2.2, Y * 6)) * .55);
      for (let l = 0; l < 2; l++) {
        const top = layers[l][x];
        if (Y < top) continue;
        const Xw = X + (fbm(Y * 6, 3.3 + l) - .5) * .4 + (Y - .45) * .2;
        let px = 0, py = 0, best = 9;
        for (const [fx, y0] of RANGES[l]) { const s = y0 + Math.abs(Xw - fx * A) * (l ? .5 : .66); if (s < best) { best = s; px = fx * A; py = y0; } }
        const d = Y - top, dx = X - px + (fbm(Y * 11, px * 5) - .5) * .13, side = smooth(-.006, .006, dx);
        const u = dx * 26 + (side > .5 ? -1 : 1) * (Y - py) * 17 + 2 * noise2(X * 11, Y * 11);
        const rock = smooth(.5, .62, fbm(u, Y * 8)) * smooth(0, .012, d) * (1 - smooth(.2, .36, d));
        let m = mix3(mix3([252, 250, 248], [142, 168, 208], side), mix3([104, 108, 122], [46, 60, 90], side), rock);
        const grain = (noise2(X * 120, Y * 120) - .5) * 16;
        c = mix3([m[0] + grain, m[1] + grain, m[2] + grain], air, l ? .1 + .7 * smooth(.14, .3, d) : .3 + .5 * smooth(.14, .36, d));
      }
      const i = (x + y * W2) * 4;
      D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    function pine(x, base, h, tone, snowy) {
      for (let i = 0; i < 16; i++) {
        const t = i / 16, y = base - h * .92 * t, w = h * (.2 * (1 - t) + .012);
        const L = [x - w * (.8 + .4 * rnd()), y + h * .03 * rnd()], R = [x + w * (.8 + .4 * rnd()), y + h * .03 * rnd()], tip = [x, y - h * .12];
        g.fillStyle = tone; g.beginPath(); g.moveTo(...tip); g.lineTo(...L); g.lineTo(x - w * .4, y - h * .012); g.lineTo(x, y + h * .012); g.lineTo(x + w * .4, y - h * .012); g.lineTo(...R); g.fill();
        g.strokeStyle = `rgba(244,248,255,${snowy * (.5 + .5 * rnd())})`; g.lineWidth = h * .014; g.lineCap = 'round';
        g.beginPath(); g.moveTo(L[0] + w * .15, L[1] - h * .012); g.quadraticCurveTo(x - w * .4, y - h * .05, x, y - h * .1);
        if (rnd() > .35) g.quadraticCurveTo(x + w * .4, y - h * .05, R[0] - w * .2, R[1] - h * .012);
        g.stroke();
      }
    }
    for (let x = -10; x < W2 + 10; x += H2 * .022) pine(x + rnd() * 9, H2 * (.82 + .03 * rnd()), H2 * (.045 + .06 * rnd() * rnd()), 'rgba(84,110,142,.85)', .45);
    const wideScreen = sky.clientWidth > 900;
    for (const [fx, fy, fh] of [[.985, .93, .56], [.93, .9, .36], [1.03, .99, .7], [.90, .88, .2], [.02, .9, .3], [-.01, .96, .46], [.47, .86, .17], [.51, .87, .12]])
      pine(W2 * fx, H2 * fy, H2 * fh * (wideScreen ? 1 : .7), '#2c4460', .85);
    const snowfield = g.createLinearGradient(0, H2 * .8, 0, H2);
    snowfield.addColorStop(0, '#f4f7fc'); snowfield.addColorStop(1, '#d9e4f2');
    g.fillStyle = snowfield; g.beginPath(); g.moveTo(0, H2 * .86);
    g.bezierCurveTo(W2 * .2, H2 * .81, W2 * .38, H2 * .9, W2 * .56, H2 * .855); g.bezierCurveTo(W2 * .72, H2 * .815, W2 * .86, H2 * .89, W2, H2 * .85);
    g.lineTo(W2, H2); g.lineTo(0, H2); g.fill();
    for (let i = 0; i < 900; i++) { const y = H2 * (.87 + .13 * rnd()); g.fillStyle = rnd() > .5 ? 'rgba(255,255,255,.9)' : 'rgba(150,175,212,.28)'; g.fillRect(rnd() * W2, y, 1 + rnd() * 3 * (y / H2 - .85) * 10, 1); }
    if (wideScreen) { /* по-светло зад текста */
      const veil = g.createLinearGradient(0, 0, W2 * .72, 0);
      [.93, .9, .82, .66, .42, .2, .06, 0].forEach((a, i, all) => veil.addColorStop(i / (all.length - 1), `rgba(244,247,252,${a})`));
      g.fillStyle = veil; g.fillRect(0, 0, W2, H2);
    }
  }

  /* ---------- снежинки ---------- */
  const flakes = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, flakes);
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: 2000 }, (_, i) => hash(i, i * 7, 13)), gl.STATIC_DRAW);

  /* ---------- сенчеста карта ---------- */
  const SM = 1024, shadowTex = gl.createTexture(), fbo = gl.createFramebuffer(), rb = gl.createRenderbuffer();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SM, SM, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST));
  [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
  gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, SM, SM);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shadowTex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const L = unit([-.55, .6, .58]), LX = unit([L[2], 0, -L[0]]), LY = [L[1] * LX[2] - L[2] * LX[1], L[2] * LX[0] - L[0] * LX[2], L[0] * LX[1] - L[1] * LX[0]];
  const lightMat = (R, D) => [LX[0] / R, LY[0] / R, -L[0] / D, 0, LX[1] / R, LY[1] / R, -L[1] / D, 0, LX[2] / R, LY[2] / R, -L[2] / D, 0, 0, 0, 0, 1];

  /* ---------- рисуване ---------- */
  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let pr = main;
  function put(m, model, color = [0, 0, 0], { off = [0, 0, 0], inv = [1, 1, 1], fold = 0, zipY = 9, shift = 0, isPants = 0 } = {}) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
    [[3, 0], [3, 12], [4, 24]].forEach(([size, at], i) => gl.vertexAttribPointer(i, size, gl.FLOAT, false, 40, at));
    gl.uniformMatrix4fv(pr.u('uModel'), false, model);
    gl.uniform3fv(pr.u('uColor'), color);
    gl.uniform3fv(pr.u('uOff'), off);
    gl.uniform3fv(pr.u('uInvS2'), inv);
    gl.uniform1f(pr.u('uFold'), fold);
    gl.uniform1f(pr.u('uZipY'), zipY);
    gl.uniform1f(pr.u('uShift'), shift);
    gl.uniform1f(pr.u('uPants'), isPants);
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
  }

  function outfit(g) {
    const model = M(T(g.x, g.y, 0), RX(g.rx), RY(g.ry), S(g.s * g.wide, g.s * g.tall, g.s * g.wide));
    const inv = [1 / (g.wide * g.wide), 1 / (g.tall * g.tall), 1 / (g.wide * g.wide)];
    const e = g.explode, shift = CY, fold = g.fold;
    /* дребните детайли се скриват, щом дрехата започне да се сгъва */
    G.jacket.forEach((m, i) => (!i || fold < .15) && put(m, model, g.jacket, { off: [0, e * 1.25, e * .5], inv, fold, zipY: g.zipY, shift }));
    G.pants.forEach((m, i) => (!i || fold < .15) && put(m, model, g.pants, { off: [0, -e * .7, -e * .2], inv, fold, shift, isPants: 1 }));
    if (fold < .15) {
      put(G.boots, model, [0, 0, 0], { off: [0, -e * .35, e * 1.6], inv, shift });
      const y = Math.min(2.36, g.zipY);
      put(G.puller, model, [0, 0, 0], { off: [0, y + e * 1.25, G.zipAt(y) + .016 + e * 1.4], inv, shift });
    }
  }

  let lastW = 0, lastH = 0;
  const MID = [.20, .25, .36], CARD = [.76, .57, .37];
  return {
    get ready() { return !!G; },
    draw(time, o) {
      const dpr = Math.min(devicePixelRatio || 1, 1.75);
      const cw = canvas.clientWidth, ch = canvas.clientHeight, w = Math.round(cw * dpr), h = Math.round(ch * dpr);
      if (!w || !h) return;
      if (w !== lastW || h !== lastH) { canvas.width = lastW = w; canvas.height = lastH = h; paintSky(); }
      const aspect = w / h, FOV = PI / 6, f = 1 / Math.tan(FOV / 2), near = 1, far = 40;
      const proj = mul([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0], T(0, 0, -12));

      const hh = 12 * Math.tan(FOV / 2), hw = hh * aspect, desk = cw > 900;
      let cx, cy, base;
      if (o.still) { cx = 0; cy = 0; base = Math.min(.98, hw / 1.7); }
      else if (desk) { cx = hw * .42; cy = .03; base = Math.min(.92, hw * .5 / 2.4); }
      else { const low = ch < 640; cx = 0; cy = hh * (low ? .52 : .46); base = Math.min(low ? .43 : .50, hw / 2.5); }

      const s = o.stage, e01 = clamp(s), e12 = clamp(s - 1), fd = clamp(s - 2);
      const fold = smooth(0, .45, fd), box = smooth(.02, .3, fd);
      const trio = e01 * (1 - e12), k = desk ? .70 : .66;
      const floor = mix(cy - 2.84 * base, cy - 2.84 * base * k, trio);
      const size = e12 * (1 - fold);
      const scale = mix(base * mix(1, k, trio), base * 1.15, box);
      const explode = Math.pow(1 - o.intro, 3) * 1.6 + Math.sin(PI * e01) * .16 + Math.sin(PI * e12) * .2;
      const bob = Math.sin(time * 1.1) * .012;
      const lead = {
        x: cx, y: mix(floor + 2.84 * scale, cy, fold) + bob, s: scale,
        wide: mix(1, .88 + o.size * .057, size), tall: mix(1, .95 + o.size * .011, size),
        rx: mix(o.tiltY, -.3, box), ry: mix(o.yaw, .46 + Math.sin(time * .7) * .14, box),
        jacket: mix3(o.jacket, MID, e12 * (1 - box)), pants: mix3(o.pants, MID, e12 * (1 - box)),
        explode: explode * (1 - fold), fold, zipY: mix(o.zipY, 2.38, Math.max(e01, box))
      };
      const others = trio > .02 ? [
        { x: cx - (desk ? 1.75 * base : 1.02) * (2 - trio), s: base * k * .9 * trio, wide: .9, yaw: .3, jacket: [.80, .30, .25], pants: [.22, .22, .25] },
        { x: cx + (desk ? 1.7 * base : .98) * (2 - trio), s: base * k * .66 * trio, wide: .96, yaw: -.35, jacket: [.18, .38, .70], pants: [.13, .18, .30] }
      ] : [];
      const people = G ? [lead, ...others.map(p => ({
        ...p, y: floor + 2.84 * p.s + Math.sin(time * 1.1 + p.x) * .012, tall: 1,
        rx: o.tiltY, ry: p.yaw + o.yaw * .6, explode: (1 - trio) * .8, fold: 0, zipY: 2.38
      }))] : [];

      const light = lightMat(Math.max(4, hw), 10);
      /* 1) сенките: дрехите, гледани от слънцето */
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, SM, SM);
      gl.clearColor(1, 1, 1, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      [0, 1, 2].forEach(i => gl.enableVertexAttribArray(i));
      pr = depth; gl.useProgram(pr.p);
      gl.uniformMatrix4fv(pr.u('uProj'), false, light);
      people.forEach(outfit);
      /* 2) самата сцена */
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      pr = main; gl.useProgram(pr.p);
      gl.uniformMatrix4fv(pr.u('uProj'), false, proj);
      gl.uniformMatrix4fv(pr.u('uLight'), false, light);
      gl.uniform1i(pr.u('uShadow'), 0);
      gl.uniform1i(pr.u('uBadge'), 1);
      if (G) {
        gl.enable(gl.BLEND); gl.depthMask(false);
        [[cx, mix(floor, cy - 2.2 * base, box), scale], ...others.map(p => [p.x, floor, p.s])]
          .forEach(([x, y, sc]) => put(shadowQuad, M(T(x, y, -.3), S(1.35 * sc, .24 * sc, 1))));
        gl.depthMask(true); gl.disable(gl.BLEND);
        people.forEach(outfit);
      }
      if (box > .01) {
        const size3 = scale * mix(.3, 1, box);
        const g = M(T(lead.x, lead.y, 0), RX(lead.rx), RY(lead.ry), S(size3, size3, size3));
        walls.forEach(m => put(m, g, CARD));
        const side = smooth(.45, .7, fd), ends = smooth(.6, .85, fd), stick = smooth(.82, 1, fd);
        FLAPS.forEach(([m, hinge, R, dir, isSide]) => put(m, M(g, T(...hinge), R(dir * 2.45 * (1 - (isSide ? side : ends)))), CARD));
        if (stick > 0) {
          const t = M(g, T(0, 0, ZF + .034));
          put(tape, M(t, T(-W / 2 * (1 - stick), 0, 0), S(stick, 1, 1)));
          if (stick > .6) { put(label, t); lines.forEach(m => put(m, t)); }
        }
      }
      /* 3) снегът */
      gl.useProgram(snow.p);
      gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
      gl.bindBuffer(gl.ARRAY_BUFFER, flakes);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
      gl.uniformMatrix4fv(snow.u('uProj'), false, proj);
      gl.uniform1f(snow.u('uTime'), time);
      gl.uniform1f(snow.u('uHW'), hw);
      gl.uniform1f(snow.u('uHH'), hh);
      gl.uniform1f(snow.u('uDpr'), dpr);
      gl.enable(gl.BLEND); gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, desk ? 500 : 260);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
  };
};
