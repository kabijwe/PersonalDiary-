/* Mero Diary · आकाश 3D: the solar system as real spheres, seen from outside, around the Sun or around the Earth.
   Where: directions come from MeroSolar / KabijwePanchang (sidereal, Lahiri). Distances are on a log scale and sizes are
   enlarged, otherwise nothing would be visible. Real too: the stars behind, the poles, Saturn's rings, the lit side of
   every body and the Earth's day and night. Plain WebGL, no library, works offline. Without WebGL sky.js draws in 2D. */
(function () {
  "use strict";
  if (typeof document === "undefined") return;
  const R = Math.PI / 180, norm = x => ((x % 360) + 360) % 360;
  const RASHI = ["मेष", "वृष", "मिथुन", "कर्कट", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुम्भ", "मीन"];
  const PLANETS = ["बुध", "शुक्र", "पृथ्वी", "मङ्गल", "बृहस्पति", "शनि", "अरुण", "वरुण", "प्लुटो"];
  // look, radius, colour, north pole (RA, Dec), visual spin (turns a minute)
  const B = {
    "सूर्य": { k: 0, r: .062, c: "#ffc107", pole: [286.1, 63.9], spin: .4 }, "बुध": { k: 1, r: .017, c: "#c9c2b8", pole: [281, 61.4], spin: .3 }, "शुक्र": { k: 2, r: .027, c: "#f6dca6", pole: [272.8, 67.2], spin: -.2 },
    "पृथ्वी": { k: 3, r: .031, c: "#5fb4ff", pole: [0, 90], spin: 0 }, "मङ्गल": { k: 4, r: .022, c: "#f0714d", pole: [317.7, 52.9], spin: 1 }, "बृहस्पति": { k: 5, r: .054, c: "#e8bd8a", pole: [268.1, 64.5], spin: 2.2 },
    "शनि": { k: 6, r: .043, c: "#ecd596", pole: [40.6, 83.5], spin: 2 }, "अरुण": { k: 7, r: .033, c: "#8fe6ee", pole: [257.3, -15.2], spin: 1.4 }, "वरुण": { k: 8, r: .033, c: "#7d95ff", pole: [299.3, 43], spin: 1.4 },
    "प्लुटो": { k: 9, r: .013, c: "#d3b69c", pole: [133, -6.2], spin: .3 }, "चन्द्र": { k: 10, r: .018, c: "#e3e7ec", pole: [270, 66.5], spin: 0 },
    "राहु": { k: 11, r: .02, c: "#b08cff", pole: [270, 66.5], spin: .5 }, "केतु": { k: 12, r: .02, c: "#d39a7c", pole: [270, 66.5], spin: -.5 }
  };
  const IN = 1.05, OUT = 1.2, MOON = .085;
  const far = d => .12 + .85 * Math.log(Math.max(.27, d) / .25) / 5.3;                       // AU → scene, log scale
  const LAND = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/P////f///////////8HAPD//x/kwP//////////AQD///8fAOD//////////wMAgP/x/wMA/P////////8HAAAAAOADAPD////+////HwAAAAAAAQAAAJD/8f//fwAAAAAAAAIAAAAACAAQAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIABAAAAAAAAAAAAAAAAAADgBAAAAAAAAAAAAAAAAAAA4AAAAAAAAAEAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAADAAQAAAAAAAAAAABAAAAAAwAMAAAAAAAAAAAhAAAAAAMAPAAAAAAAAAAAUQAAAAADADwAAAAAAAAAAPgAAAAAAgB8AAMADAAAAHj8AAAAAAIA/AADABwAAAP5/AAAAAACAfwAA4A8AAAD/PwAAAAAAgP8AAOAfAQAA/z8AAAAAAID/AQDgDwEAAP4fAAAAAACA/wMA8B8DAAD4DwAAAAAA4P8DAPA/AgAA8AwAAAAAAOD/AwDgPwIAAMAFAAAAAADw/wcA4D8AAAAEEAAAAAAA8P8PAOA/AADAAA4AAAAAAPj/BwDwPwAAMAgPAAAAAAD4/wAA+H8AAJCNAAAAAAAA8D8AAPj/AACIMwAAAAAAAPA/AAD4/wEAFAIAAAAAAADwBwDw//8DEAgQAAAAAAAApAMA+P//AwggAAAAAAAAAAIAAPz//wAIeAAAAAAAAIADAAD8/78DDHgAAAAAAAC4UQEA/P+/Dzw8AAAAAAAAGBEAAPz/3x9+PgAAAAAAABwAAAD8/98P//8DAAAAAAAeGAAA+P/v+///BwAAAAAAvwQAAPD///3//wcAAAAAwP8HAADgn/D///9HAAAAAOD/HwAAwA/g////owMAAADw/x8AAOAQ//n//zMCAAAA8P8/AADgoP/7//8/AAAAAPD/fwAAoNfD/f///wwAAADw//8HAID/3/n///8FAAAA+P//GACA////////BwAAAPj/9w8AwP///////wcAAAD8//cHAOCI//////+AAwAD/3/gAwBAMP7/////AwPg9/8/cAABADz//////38cyP///8DBAQB4/////////xAAAAA+HPj5D1AAAAAAAAAfAMA2Gj+A/z/gvwQAAAAQAADYdz/w/wAAAAz//z8cAAAAAAAD8P8BAAAQgH8AAAAAAGAADv//ASAAAAAwAAAAAAAAwH///wHAAwAABgAAAAAAAAD4Af8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";   // 128×64 land mask, Natural Earth (public domain)

  /* ── small vector kit (x → 0° मेष, z → north of the ecliptic) ── */
  const dir = (lon, lat = 0) => { const a = lon * R, b = lat * R; return [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)]; };
  const mul = (v, k) => [v[0] * k, v[1] * k, v[2] * k], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / (Math.hypot(...a) || 1)), mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => a.map((x, i) => mix(x, b[i], k));
  const EPS = 23.4393 * R;
  // J2000 RA/Dec → unit vector in the scene (ecliptic, turned by precession − ayanamsa)
  function eq(ra, dec, turn) { const a = ra * R, d = dec * R, x = Math.cos(d) * Math.cos(a), y = Math.cos(d) * Math.sin(a), z = Math.sin(d), Y = y * Math.cos(EPS) + z * Math.sin(EPS), Z = z * Math.cos(EPS) - y * Math.sin(EPS), c = Math.cos(turn * R), s = Math.sin(turn * R); return [x * c - Y * s, x * s + Y * c, Z]; }
  const rgb = (h, a = 1) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255, a];

  const CAM = "uniform vec3 eye,cr,cu,cf;uniform vec2 F;vec4 pj(vec3 c){return vec4(c.x*F.x,c.y*F.y,c.z*1.002-.02,c.z);}vec3 cam(vec3 p){vec3 q=p-eye;return vec3(dot(q,cr),dot(q,cu),dot(q,cf));}";
  const SH = {
    star: ["attribute vec3 p;attribute vec4 c;attribute float s;varying vec4 v;" + CAM + "void main(){v=c;vec3 q=vec3(dot(p,cr),dot(p,cu),dot(p,cf));gl_Position=vec4(q.x*F.x,q.y*F.y,q.z*.9999,q.z);gl_PointSize=s;}",
      "precision mediump float;varying vec4 v;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(v.rgb,v.a*pow(max(0.,1.-d),1.4));}"],
    line: ["attribute vec3 p,q;attribute vec2 e;attribute vec4 c;uniform vec2 px;uniform float w;varying vec4 v;" + CAM +
      "void main(){v=c;vec3 a=cam(p),b=cam(q);if(a.z<.03||b.z<.03){gl_Position=vec4(2.,2.,2.,1.);return;}vec4 A=pj(a),B=pj(b);vec2 d=(B.xy/B.w-A.xy/A.w)*px;d=length(d)>1e-4?normalize(d):vec2(1.,0.);vec4 P=e.x<.5?A:B;P.xy+=vec2(-d.y,d.x)*e.y*w/px*P.w;gl_Position=P;}",
      "precision mediump float;varying vec4 v;void main(){gl_FragColor=v;}"],
    flat: ["attribute vec3 p;attribute vec4 c;varying vec4 v;" + CAM + "void main(){v=c;gl_Position=pj(cam(p));}", "precision mediump float;varying vec4 v;void main(){gl_FragColor=v;}"],
    ring: ["attribute vec2 a;uniform vec3 o,u1,u2;uniform float s;varying vec3 w;varying float r;" + CAM + "void main(){r=a.y;w=(u1*cos(a.x)+u2*sin(a.x))*a.y;gl_Position=pj(cam(o+w*s));}",
      "precision highp float;varying vec3 w;varying float r;uniform vec3 L,nrm;void main(){float b=.55+.2*sin(r*95.)+.12*sin(r*230.+1.)+.1*sin(r*41.);float a=smoothstep(1.24,1.34,r)*(1.-smoothstep(2.2,2.27,r));if(r<1.52)a*=.35;a*=1.-.92*smoothstep(1.93,1.945,r)*(1.-smoothstep(2.01,2.025,r));float d=dot(w,L);float sh=d<0.?smoothstep(.93,1.02,length(w-L*d)):1.;float li=.35+.65*abs(dot(nrm,L))*1.6;gl_FragColor=vec4(vec3(.95,.86,.66)*(.6+b*.6)*mix(.12,1.,sh)*min(1.1,li+.35),a*(.45+b*.55));}"],
    glow: ["attribute vec2 a;uniform vec3 o;uniform float s;varying vec2 v;" + CAM + "void main(){v=a;vec3 q=cam(o);q.xy+=a*s;gl_Position=pj(q);}",
      "precision mediump float;varying vec2 v;uniform vec4 c;uniform float t,kind;void main(){float d=length(v);float g;if(kind>1.5){g=smoothstep(.03,0.,abs(d-.86))*.9;}else{g=pow(max(0.,1.-d),2.6);if(kind>.5){float a=atan(v.y,v.x);g*=1.+.22*sin(a*9.+t*.35)*sin(a*5.-t*.22);}}gl_FragColor=vec4(c.rgb,c.a*g);}"],
    ball: ["attribute vec2 a;uniform vec3 o;uniform float s;varying vec2 v;" + CAM + "void main(){v=a*1.03;vec3 q=cam(o);q.xy+=v*s;gl_Position=pj(q);}",
      `precision highp float;varying vec2 v;uniform vec3 L,b1,b2,b3;uniform float t,kind,aa;uniform sampler2D land;
      float h(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float fb(vec3 p){return .5*n(p)+.25*n(p*2.03+7.)+.125*n(p*4.1+3.)+.0625*n(p*8.3+1.);}
      float cr(vec3 p,float k){vec3 i=floor(p*k),f=fract(p*k);float m=1.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec3 g=vec3(float(x),float(y),0.);vec3 o=vec3(h(i+g),h(i+g+5.),h(i+g+9.));m=min(m,length(g+o-f));}return .74+.26*smoothstep(.06,.3,m)+.07*smoothstep(.26,.33,m)*(1.-smoothstep(.33,.46,m));}
      void main(){float rr=dot(v,v);float ed=1.-smoothstep(1.-aa,1.+aa*.2,sqrt(rr));if(ed<=0.)discard;vec3 N=vec3(v,-sqrt(max(0.,1.-rr)));vec3 p=vec3(dot(N,b1),dot(N,b2),dot(N,b3));float mu=-N.z,lit=dot(N,L),day=smoothstep(-.06,.2,lit)*(.25+.75*max(0.,lit));vec3 c=vec3(.7);float rim=0.;vec3 rc=vec3(0.),em=vec3(0.);
      if(kind<.5){float g=fb(p*7.+t*.05),q=fb(p*17.-t*.08);c=mix(vec3(1.,.42,.05),vec3(1.,.93,.62),g*.9+q*.55);c*=.72+.55*mu;gl_FragColor=vec4(c*1.12,ed);return;}
      else if(kind<1.5){c=vec3(.66,.62,.58)*(.65+.6*fb(p*5.))*cr(p+2.,4.);}
      else if(kind<2.5){float f=fb(p*vec3(2.,2.,5.)+fb(p*3.)*1.6);c=mix(vec3(.86,.66,.38),vec3(1.,.93,.76),f*1.15);rim=.5;rc=vec3(1.,.9,.65);}
      else if(kind<3.5){float lo=atan(p.y,p.x)/6.2831853+.5,la=asin(clamp(p.z,-1.,1.))/3.1415927+.5;float l=texture2D(land,vec2(lo,la)).r;l=smoothstep(.38,.62,l+(fb(p*14.)-.45)*.25);float ab=abs(p.z);vec3 gr=mix(vec3(.13,.36,.13),vec3(.62,.52,.3),smoothstep(.42,.62,fb(p*4.)+.25*(1.-abs(ab-.4)*3.)));c=mix(vec3(.02,.13,.36),gr,l);c=mix(c,vec3(.93,.96,1.),smoothstep(.9,.95,ab+fb(p*6.)*.06));
        float cl=smoothstep(.5,.72,fb(p*vec3(3.,3.,5.)+vec3(t*.01,0.,2.)+fb(p*5.)));em=vec3(1.,.72,.3)*l*smoothstep(.7,.8,n(p*85.))*smoothstep(.42,.6,n(p*9.))*1.6*(1.-smoothstep(-.12,.05,lit))*.75*(1.-cl);c=mix(c,vec3(1.),cl*.8);rim=.9;rc=vec3(.35,.65,1.);
        vec3 np=vec3(cos(.4939)*cos(1.4835),cos(.4939)*sin(1.4835),sin(.4939));float m=smoothstep(.05,.03,distance(p,np));c=mix(c,vec3(1.,.1,.15),m);em+=vec3(1.,.08,.12)*m*.8;}
      else if(kind<4.5){float f=fb(p*3.5);c=mix(vec3(.46,.17,.08),vec3(.9,.47,.25),f*1.25);c*=.85+.3*fb(p*12.);c=mix(c,vec3(1.),smoothstep(.9,.94,abs(p.z)+f*.05));rim=.25;rc=vec3(1.,.6,.4);}
      else if(kind<5.5){float w=fb(p*vec3(4.,4.,9.))*.16,z=p.z+w*.35;float b=sin(z*21.)*.5+.5,b2=sin(z*47.+1.)*.5+.5;c=mix(vec3(.66,.41,.25),vec3(.97,.89,.75),b*.75+b2*.2);vec3 s=p-vec3(.86,.36,-.37);float e=length(s*vec3(1.,1.,1.9));c=mix(c,vec3(.78,.27,.14),smoothstep(.27,.15,e));c*=1.-.35*smoothstep(.72,1.,abs(p.z));rim=.15;rc=vec3(1.,.85,.6);}
      else if(kind<6.5){float z=p.z+fb(p*4.)*.03;c=mix(vec3(.75,.6,.36),vec3(.99,.91,.7),.5+.3*sin(z*19.)+.2*sin(z*41.));c*=1.-.25*smoothstep(.7,1.,abs(p.z));}
      else if(kind<7.5){c=mix(vec3(.5,.84,.88),vec3(.78,.97,.98),.5+.5*p.z+.1*fb(p*3.));rim=.6;rc=vec3(.6,1.,1.);}
      else if(kind<8.5){c=mix(vec3(.12,.24,.72),vec3(.38,.56,1.),.5+.35*sin(p.z*9.+fb(p*3.)*2.));c=mix(c,vec3(.07,.12,.42),smoothstep(.3,.16,length((p-vec3(.85,.3,-.35))*vec3(1.,1.,1.8))));c=mix(c,vec3(1.),smoothstep(.66,.78,fb(p*vec3(3.,3.,16.)))*.6);rim=.6;rc=vec3(.4,.6,1.);}
      else if(kind<9.5){c=mix(vec3(.4,.27,.2),vec3(.87,.74,.62),fb(p*3.)*1.2);c=mix(c,vec3(.97,.93,.86),smoothstep(.62,.45,length(p-vec3(.8,.1,.3))));}
      else if(kind<10.5){float f=fb(p*2.4+3.);c=mix(vec3(.42,.42,.44),vec3(.88,.87,.85),smoothstep(.36,.56,f))*cr(p+4.,3.5);}
      else{vec3 k=kind<11.5?vec3(.6,.4,1.):vec3(1.,.55,.3);float f=fb(p*3.+vec3(0.,0.,t*.12));c=k*.12+k*.35*smoothstep(.5,.7,f);c+=k*pow(1.-mu,2.2)*1.1;gl_FragColor=vec4(c,ed);return;}
      c*=.045+1.12*day;c+=em;c+=rc*rim*pow(1.-mu,2.6)*(.12+.95*day);gl_FragColor=vec4(pow(c,vec3(.88)),ed);}`]
  };

  function create(host, deps) {
    const { S, P, ayan, onPick, onLost } = deps, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cv = host.querySelector("canvas.gl"), ov = host.querySelector("canvas.tx"), g = cv.getContext("webgl", { antialias: true, alpha: false, powerPreference: "low-power" }); if (!g) return null;
    const o2 = ov.getContext("2d"), PR = {};
    for (const k in SH) {
      const p = g.createProgram(); for (const [i, t] of [g.VERTEX_SHADER, g.FRAGMENT_SHADER].entries()) { const s = g.createShader(t); g.shaderSource(s, SH[k][i]); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) { console.warn("sky-3d", k, g.getShaderInfoLog(s)); return null; } g.attachShader(p, s); }
      g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return null;
      const u = {}, a = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_ATTRIBUTES); i++) { const n = g.getActiveAttrib(p, i).name; a[n] = g.getAttribLocation(p, n); } PR[k] = { p, u, a };
    }
    const buf = (data, mode = g.STATIC_DRAW) => { const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array(data), mode); return { b, n: data.length }; };
    const quad = buf([-1, -1, 1, -1, -1, 1, 1, 1]), ringB = (() => { const o = []; for (let i = 0; i <= 96; i++) o.push(i / 96 * 2 * Math.PI, 1.22, i / 96 * 2 * Math.PI, 2.3); return buf(o); })(), dyn = buf([0], g.DYNAMIC_DRAW), dyn2 = buf([0], g.DYNAMIC_DRAW);
    { const raw = atob(LAND), px = new Uint8Array(128 * 64); for (let i = 0; i < px.length; i++) px[i] = raw.charCodeAt(i >> 3) >> (i & 7) & 1 ? 255 : 0; g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE, 128, 64, 0, g.LUMINANCE, g.UNSIGNED_BYTE, px); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); }

    /* ── state ── */
    let W = 0, H = 0, D = 1, view = "sun", ms = Date.now(), pick = "पृथ्वी", focus = null, pos = {}, T = 0, orbit = null, orbitKey = "", path = [], pathKey = "", starB = null, starTurn = 1e9, mwB = null, raf = 0, last = 0, seen = true, dirty = true, frames = 0, mine = null;
    const HOME = { yaw: 262, pitch: 27, dist: 2.75 }, C = still ? { ...HOME, at: [0, 0, 0] } : { yaw: 200, pitch: 80, dist: 7, at: [0, 0, 0] }; let lean = [0, 0], want = [0, 0]; let goal = { ...HOME, at: [0, 0, 0] }, spin = still ? 0 : 1.1, vy = 0, vp = 0, touched = false, K = {};
    const moonLat = t => { try { return window.MeroSkyAR.moonEcl(t).lat; } catch { return 0; } };

    function place(t, only) {
      const ss = S.solarSystem(t), ay = ayan(t), E = ss["पृथ्वी"], o = {}, put = (n, lon, lat, d, r) => { o[n] = { lon: norm(lon), lat, d, p: mul(dir(lon, lat), r) }; };
      if (view === "sun") { o["सूर्य"] = { lon: 0, lat: 0, d: 0, p: [0, 0, 0] }; for (const n of PLANETS) if (!only || n === only) { const q = ss[n]; put(n, q.lon - ay, Math.asin(q.z / q.r) / R, q.r, far(q.r)); o[n].L = mul(dir(o[n].lon, o[n].lat), -1); } }
      else {
        o["पृथ्वी"] = { lon: 0, lat: 0, d: 0, p: [0, 0, 0], L: dir(E.lon + 180 - ay) }; put("सूर्य", E.lon + 180 - ay, 0, E.r, far(E.r));
        for (const n of PLANETS) if (n !== "पृथ्वी" && (!only || n === only)) { const q = ss[n], dx = q.x - E.x, dy = q.y - E.y, dz = q.z - E.z; put(n, q.geoLonTropical - ay, Math.atan2(dz, Math.hypot(dx, dy)) / R, q.fromEarth, far(q.fromEarth)); o[n].L = mul(dir(q.lon - ay, Math.asin(q.z / q.r) / R), -1); }
      }
      if (!only) {
        const pp = Object.fromEntries(P.planetaryPositions(t).map(x => [x.name, x])), m = pp["चन्द्र"], ea = o["पृथ्वी"].p, lat = moonLat(t);
        o["चन्द्र"] = { lon: m.longitude, lat, d: .00257, p: add(ea, mul(dir(m.longitude, lat), view === "sun" ? .056 : MOON + .02)), L: o["पृथ्वी"].L };
        if (view === "earth") for (const n of ["राहु", "केतु"]) put(n, pp[n].longitude, 0, null, IN - .035);
      }
      return o;
    }
    const shown = () => view === "sun" ? ["सूर्य", ...PLANETS, "चन्द्र"] : ["पृथ्वी", "सूर्य", "चन्द्र", ...PLANETS.filter(n => n !== "पृथ्वी"), "राहु", "केतु"];
    const size = n => (n === "चन्द्र" ? (view === "sun" ? .0095 : .021) : n === "पृथ्वी" && view === "earth" ? .056 : n === "सूर्य" ? (view === "earth" ? .055 : .068) : B[n].r * 1.3);

    // orbits (Sun view): one closed turn from the elements of now
    function orbits() {
      const key = view + Math.round(ms / 864e5 / 3650); if (orbitKey === key) return; orbitKey = key; orbit = {}; if (view !== "sun") return;
      for (const n of PLANETS) { const l = [], per = S.PERIOD[n] * 864e5, m = 160, ay = ayan(ms); for (let i = 0; i <= m; i++) { const t = ms + (i / m - .5) * per, h = S.helio(n, t), dT = (t - ms) / 864e5 / 36525; l.push(mul(dir(h.lon - 1.39697 * dT - ay, Math.asin(h.z / h.r) / R), far(h.r))); } l[m] = l[0]; orbit[n] = l; }
    }
    // the way a planet goes: the chosen one far back and ahead, the others a short tail
    function paths() {
      const step = view === "sun" ? 0 : 1.5, key = view + pick + (step ? Math.round(ms / 864e5 / step) : ms); if (pathKey === key) return; pathKey = key; path = [];
      for (const n of shown()) {
        if (["राहु", "केतु", "चन्द्र"].includes(n) || n === (view === "sun" ? "सूर्य" : "पृथ्वी")) continue;
        const c = rgb(B[n].c), me = n === pick;
        if (view === "sun") { const m = 22, span = S.PERIOD[n] * 864e5 * .13; let a = null; for (let i = 0; i <= m; i++) { const t = ms - span * (1 - i / m), h = S.helio(n, t), p = mul(dir(h.lon - ayan(t), Math.asin(h.z / h.r) / R), far(h.r)); if (a) path.push([a, p, [c[0], c[1], c[2], .85 * (i / m) ** 1.6], me ? 2.4 : 1.7]); a = p; } }
        else { const back = me ? 210 : 50, on = me ? 210 : 0, m = me ? 140 : 14; let a = null; for (let i = 0; i <= m; i++) { const d = -back + (back + on) * i / m, p = place(ms + d * 864e5, n)[n].p; if (a && (d <= 0 || i % 2)) path.push([a, p, [c[0], c[1], c[2], d <= 0 ? .12 + .7 * (1 + d / back) : .62 * (1 - .7 * d / on)], me ? 2.2 : 1.4]); a = p; } }
      }
    }
    function stars() {
      const turn = 1.39697 * (ms / 864e5 - 10957.5) / 36525 - ayan(ms); if (Math.abs(turn - starTurn) < .02) return; starTurn = turn; const G = window.MeroStars?.get(); if (!G) return;
      const o = []; for (const [ra, de, mag, bv] of G.stars) o.push(...eq(ra, de, turn), ...rgb(window.MeroStars.colour(bv), Math.min(1, 1.25 - mag * .1)), (2.4 + 6.5 * 10 ** (-.13 * (mag + 1.5))) * D * .9); starB = buf(o);
      const w = []; for (const [ra, de, l] of G.milky) w.push(...eq(ra, de, turn), .55 + l * .05, .6 + l * .03, .85 - l * .03, .032 + l * .017, l); mwB = buf(w);
    }

    /* ── drawing ── */
    function camera() {
      const f = mul(dir(C.yaw + lean[0], Math.max(-88, Math.min(89, C.pitch + lean[1]))), -1), r = unit(cross(f, [0, 0, 1])), u = cross(r, f), k = 1 / Math.tan(21 * R), fit = Math.max(1, H / W);
      const dist = C.dist * (focus ? 1 : Math.min(fit, 1.9) * .985 + .015); K = { eye: sub(C.at, mul(f, dist)), r, u, f, F: W > H ? [k * H / W, k] : [k * H / W, k], dist };
    }
    const toCam = v => [dot(v, K.r), dot(v, K.u), dot(v, K.f)];
    function project(p) { const q = toCam(sub(p, K.eye)); return q[2] < .03 ? null : { x: (1 + q[0] * K.F[0] / q[2]) * W / 2, y: (1 - q[1] * K.F[1] / q[2]) * H / 2, z: q[2], s: K.F[1] / q[2] * H / 2 }; }
    function use(k) { const q = PR[k]; g.useProgram(q.p); g.uniform3fv(q.u.eye, K.eye); g.uniform3fv(q.u.cr, K.r); g.uniform3fv(q.u.cu, K.u); g.uniform3fv(q.u.cf, K.f); g.uniform2fv(q.u.F, K.F); return q; }
    const off = () => { for (let i = 0; i < 6; i++) g.disableVertexAttribArray(i); };
    function attrs(q, b, stride, list) { off(); g.bindBuffer(g.ARRAY_BUFFER, b.b); let o = 0; for (const [n, k] of list) { if (q.a[n] !== undefined) { g.enableVertexAttribArray(q.a[n]); g.vertexAttribPointer(q.a[n], k, g.FLOAT, false, stride * 4, o * 4); } o += k; } }
    function lines(segs) {   // [from, to, rgba, width]
      const by = new Map(); for (const s of segs) { const w = s[3] || 1.2; by.has(w) || by.set(w, []); const o = by.get(w); for (const [e, v] of [[0, -1], [0, 1], [1, -1], [1, -1], [0, 1], [1, 1]]) o.push(...s[0], ...s[1], e, v, ...s[2]); }
      const q = use("line"); g.uniform2f(q.u.px, W * D / 2, H * D / 2); for (const [w, o] of by) { g.uniform1f(q.u.w, w * D / 2); g.bindBuffer(g.ARRAY_BUFFER, dyn.b); g.bufferData(g.ARRAY_BUFFER, new Float32Array(o), g.DYNAMIC_DRAW); attrs(q, dyn, 12, [["p", 3], ["q", 3], ["e", 2], ["c", 4]]); g.drawArrays(g.TRIANGLES, 0, o.length / 12); }
    }
    function glow(p, s, c, kind = 0) { const q = use("glow"); attrs(q, quad, 2, [["a", 2]]); g.uniform3fv(q.u.o, p); g.uniform1f(q.u.s, s); g.uniform4fv(q.u.c, c); g.uniform1f(q.u.t, T); g.uniform1f(q.u.kind, kind); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
    function ball(n) {
      const o = pos[n], b = B[n], s = size(n), q = use("ball"), turn = starTurn === 1e9 ? 0 : starTurn; let pole = b.k >= 10 ? [0, 0, 1] : eq(b.pole[0], b.pole[1], turn), x = unit(cross(Math.abs(pole[2]) > .99 ? [1, 0, 0] : [0, 0, 1], pole)), a = T / 60 * 360 * b.spin;
      if (n === "पृथ्वी") { x = eq(0, 0, turn); a = norm(280.46061837 + 360.98564736629 * (ms / 864e5 - 10957.5)); }   // the real turn of the Earth
      const y = cross(pole, x), X = add(mul(x, Math.cos(a * R)), mul(y, Math.sin(a * R))), Y = cross(pole, X);
      attrs(q, quad, 2, [["a", 2]]); g.uniform3fv(q.u.o, o.p); g.uniform1f(q.u.s, s); g.uniform1f(q.u.kind, b.k); g.uniform1f(q.u.t, T); g.uniform3fv(q.u.L, toCam(o.L || [0, 0, 1])); g.uniform3fv(q.u.b1, toCam(X)); g.uniform3fv(q.u.b2, toCam(Y)); g.uniform3fv(q.u.b3, toCam(pole));
      const pr = project(o.p); g.uniform1f(q.u.aa, Math.min(.35, 1.4 / Math.max(2, (pr?.s || 1) * s * D))); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      if (n === "शनि") { const w = use("ring"); attrs(w, ringB, 2, [["a", 2]]); g.uniform3fv(w.u.o, o.p); g.uniform3fv(w.u.u1, x); g.uniform3fv(w.u.u2, y); g.uniform1f(w.u.s, s); g.uniform3fv(w.u.L, o.L); g.uniform3fv(w.u.nrm, pole); g.depthMask(false); g.drawArrays(g.TRIANGLE_STRIP, 0, ringB.n / 2); g.depthMask(true); }
    }
    function band() {
      const o = [], here = pos[pick] && pick !== (view === "sun" ? "सूर्य" : "पृथ्वी") ? Math.floor(pos[pick].lon / 30) : -1;
      for (let i = 0; i < 12; i++) { const c = i === here ? [1, .78, .4, .3] : i % 2 ? [1, .8, .55, .11] : [1, .8, .55, .05]; for (let j = 0; j < 10; j++) { const a = dir(i * 30 + j * 3), b = dir(i * 30 + j * 3 + 3); for (const [v, r] of [[a, IN], [a, OUT], [b, IN], [b, IN], [a, OUT], [b, OUT]]) o.push(...mul(v, r), ...c); } }
      const q = use("flat"); g.bindBuffer(g.ARRAY_BUFFER, dyn2.b); g.bufferData(g.ARRAY_BUFFER, new Float32Array(o), g.DYNAMIC_DRAW); attrs(q, dyn2, 7, [["p", 3], ["c", 4]]); g.drawArrays(g.TRIANGLES, 0, o.length / 7);
    }
    function scene() {
      const L = [], gold = [1, .84, .62, .5], ctr = view === "sun" ? "सूर्य" : "पृथ्वी";
      for (let d = 0; d < 360; d += 3) { L.push([mul(dir(d), IN), mul(dir(d + 3), IN), gold], [mul(dir(d), OUT), mul(dir(d + 3), OUT), gold]); if (d % 6 === 0) L.push([mul(dir(d), IN), mul(dir(d), d % 30 ? IN + .018 : OUT), d % 30 ? [1, .84, .62, .3] : [1, .84, .62, .75], d % 30 ? 1 : 1.5]); if (d % 30 === 0) L.push([mul(dir(d), .12), mul(dir(d), IN), [.75, .82, 1, .055], 1]); }
      if (mine != null) for (let j = 0; j < 10; j++) for (const r of [IN, OUT]) L.push([mul(dir(mine * 30 + j * 3), r), mul(dir(mine * 30 + j * 3 + 3), r), [1, .36, .4, 1], 2.6]);
      if (view === "sun") { for (const n in orbit) { const c = rgb(B[n].c), l = orbit[n], a = n === pick ? .6 : .24; for (let i = 1; i < l.length; i++) L.push([l[i - 1], l[i], [c[0], c[1], c[2], a], 1.2]); } }
      else {
        for (const d of [1, 5, 10, 30]) for (let i = 0; i < 72; i += 2) L.push([mul(dir(i * 5), far(d)), mul(dir(i * 5 + 5), far(d)), [.6, .7, 1, .13], 1]);
        const nd = pos["राहु"].lon; for (let i = 0; i < 48; i++) { const at = a => mul(dir(nd + a, 5.145 * Math.sin(a * R)), MOON + .02); L.push([at(i * 7.5), at(i * 7.5 + 7.5), [.85, .9, 1, .35], 1.1]); }
        for (const n of shown()) if (n !== ctr) { const c = rgb(B[n].c), e = dir(pos[n].lon); L.push([mul(e, IN - .03), mul(e, OUT), [c[0], c[1], c[2], .95], n === pick ? 3.4 : 2.2]); }
      }
      if (pick !== ctr && pos[pick]) { const c = rgb(B[pick].c), e = dir(pos[pick].lon), k = 26; for (let i = 0; i < k; i += 2) L.push([mul(e, .07 + (IN - .07) * i / k), mul(e, .07 + (IN - .07) * (i + 1) / k), [c[0], c[1], c[2], .5], 1.4]); L.push([mul(e, IN), mul(e, OUT), [c[0], c[1], c[2], 1], 3.4]); }
      return L.concat(path);
    }
    function draw() {
      camera(); orbits(); paths(); stars();
      g.viewport(0, 0, cv.width, cv.height); g.clearColor(.012, .016, .035, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.enable(g.BLEND); g.disable(g.DEPTH_TEST); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE, g.ONE, g.ONE);
      if (starB) {
        const q = use("star"), cell = 3 * R * K.F[1] * H * D / 2 * 2.5; attrs(q, mwB, 8, [["p", 3], ["c", 4]]); g.disableVertexAttribArray(q.a.s); g.vertexAttrib1f(q.a.s, Math.min(cell, 250)); g.drawArrays(g.POINTS, 0, mwB.n / 8);
        attrs(q, starB, 8, [["p", 3], ["c", 4], ["s", 1]]); g.drawArrays(g.POINTS, 0, starB.n / 8);
      }
      const sun = pos["सूर्य"].p; glow(sun, size("सूर्य") * 6.5, [1, .62, .16, .34], 0); glow(sun, size("सूर्य") * 3.1, [1, .76, .3, .85], 1); if (view === "earth") glow([0, 0, 0], .15, [.3, .6, 1, .4]);
      g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL);
      const list = shown().map(n => [n, dot(sub(pos[n].p, K.eye), K.f)]).filter(x => x[1] > .02).sort((a, b) => b[1] - a[1]);
      for (const [n] of list) ball(n);
      g.depthMask(false); band(); lines(scene());
      g.blendFuncSeparate(g.SRC_ALPHA, g.ONE, g.ONE, g.ONE); if (pos[pick] && !focus) { const pr = project(pos[pick].p), s = size(pick), px = Math.max(s * 1.65, 13 / (pr?.s || 1)); glow(pos[pick].p, px * (1 + .05 * Math.sin(T * 2.5)), rgb(B[pick].c, .95), 2); }
      g.depthMask(true); labels(); frames++;
    }
    function labels() {
      const c = o2; c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; const used = [], full = W > 500 || H > 520;
      const put = (t, x, y, font, col, w) => { c.font = font; c.lineWidth = 3.5; c.strokeStyle = "rgba(3,5,12,.85)"; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); used.push([x, y, w]); };
      const here = pos[pick] && pick !== (view === "sun" ? "सूर्य" : "पृथ्वी") ? Math.floor(pos[pick].lon / 30) : -1, nam = window.MeroLang?.sky || (x => x);
      if (!focus || C.dist > 1.4) for (let i = 0; i < 12; i++) { const p = project(mul(dir(i * 30 + 15), (IN + OUT) / 2)); if (!p) continue; const z = Math.max(9.5, Math.min(17, p.s * .062)); put(nam(RASHI[i]), p.x, p.y, `${i === here || i === mine ? 800 : 600} ${z}px Mukta,'Noto Sans Devanagari',sans-serif`, i === mine ? "#ff9aa2" : i === here ? "#fff" : "#ffdcae", z * 2); }
      const l = shown().map(n => ({ n, p: project(pos[n].p) })).filter(x => x.p && !(x.n === "चन्द्र" && view === "sun" && !focus)).sort((a, b) => (b.n === pick) - (a.n === pick) || size(b.n) - size(a.n));
      for (const { n, p } of l) {
        const r = size(n) * p.s * (n === "शनि" ? 1.5 : 1) + 9, z = n === pick ? 14 : 12, w = z * 1.9; if (p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) continue;
        const at = [[0, -r], [0, r], [w * .9 + r, 0], [-w * .9 - r, 0], [r + 12, -r], [-r - 12, r]].find(([x, y]) => !used.some(u => Math.abs(u[0] - p.x - x) < (u[2] + w) * .56 && Math.abs(u[1] - p.y - y) < 13) && !l.some(q => q.n !== n && Math.hypot(q.p.x - p.x - x, q.p.y - p.y - y) < size(q.n) * q.p.s + 6)); if (!at && n !== pick) continue;
        put(nam(n), p.x + (at || [0, -r])[0], p.y + (at || [0, -r])[1], `${n === pick ? 800 : 600} ${z}px Mukta,'Noto Sans Devanagari',sans-serif`, n === pick ? "#fff" : "#dfe5f5", w);
      }
    }

    function resize() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; const d = Math.min(2, devicePixelRatio || 1); if (w === W && h === H && d === D) return; if (d !== D) starTurn = 1e9; W = w; H = h; D = d; for (const x of [cv, ov]) { x.width = W * D; x.height = H * D; } dirty = true; }
    function loop(now) {
      raf = requestAnimationFrame(loop); if (!seen || document.hidden) return; const dt = Math.min(.1, (now - last) / 1000 || 0);
      if (!pts.size && !dirty && now - last < 31) return;   // 30 a second is enough at rest
      last = now; if (!still) T += dt; resize(); if (!W) return;
      if (focus && pos[focus]) goal.at = pos[focus].p; const k = still ? 1 : 1 - Math.exp(-dt * (touched ? 9 : 2.6));
      if (!pts.size) { goal.yaw += vy * dt + (touched || focus ? 0 : spin * dt); goal.pitch = Math.max(-85, Math.min(89, goal.pitch + vp * dt)); vy *= Math.exp(-dt * 3); vp *= Math.exp(-dt * 3); }
      const was = [C.yaw, C.pitch, C.dist, ...C.at]; lean[0] = mix(lean[0], want[0], 1 - Math.exp(-dt * 5)); lean[1] = mix(lean[1], want[1], 1 - Math.exp(-dt * 5)); if (Math.abs(lean[0] - want[0]) + Math.abs(lean[1] - want[1]) > .05) dirty = true; C.yaw = mix(C.yaw, goal.yaw, k); C.pitch = mix(C.pitch, goal.pitch, k); C.dist = mix(C.dist, goal.dist, k); C.at = mix3(C.at, goal.at, k);
      if (still && !dirty && was.every((x, i) => Math.abs(x - [C.yaw, C.pitch, C.dist, ...C.at][i]) < 1e-5)) return; dirty = false; draw();
    }

    /* ── the phone as a window: turning it a little in the hand looks a little round the side ── */
    const hold = e => { if (still || e.beta == null || e.gamma == null || !seen || !raf) return; base ||= [e.gamma, e.beta]; base[0] += (e.gamma - base[0]) * .01; base[1] += (e.beta - base[1]) * .01; const z = v => Math.max(-1, Math.min(1, v / 28)); want = [z(e.gamma - base[0]) * 16, z(e.beta - base[1]) * 11]; }; let base = null; addEventListener("deviceorientation", hold);
    /* ── fingers ── */
    const pts = new Map(); let moved = 0, gap = 0, d0 = 0, tl = 0;
    const lim = d => Math.max(focus ? size(focus) * 3.2 : .5, Math.min(7, d)), zoom = k => { touched = true; goal.dist = lim(goal.dist * k); };
    ov.addEventListener("pointerdown", e => { if (pts.size > 1) return; pts.set(e.pointerId, [e.clientX, e.clientY]); try { ov.setPointerCapture(e.pointerId); } catch {} if (pts.size === 1) moved = 0; vy = vp = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); d0 = goal.dist; moved = 99; } tl = e.timeStamp; });
    ov.addEventListener("pointermove", e => {
      const a = pts.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 2) { const [p, q] = [...pts.values()], n = Math.hypot(p[0] - q[0], p[1] - q[1]); if (gap) { touched = true; goal.dist = lim(d0 * gap / Math.max(20, n)); } return; }
      if (moved < 5) return; touched = true; const s = 170 / Math.min(W, H), dt = Math.max(8, e.timeStamp - tl); tl = e.timeStamp; goal.yaw -= dx * s; goal.pitch = Math.max(-85, Math.min(89, goal.pitch + dy * s)); vy = mix(vy, -dx * s / dt * 1000, .4); vp = mix(vp, dy * s / dt * 1000, .4);
    });
    const up = e => {
      if (!pts.delete(e.pointerId)) return; if (e.timeStamp - tl > 90) vy = vp = 0; if (still) vy = vp = 0; if (e.type === "pointercancel" || moved > 7) return; vy = vp = 0;
      const b = ov.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, bd = 30; for (const n of shown()) { const p = project(pos[n].p); if (!p) continue; const d = Math.hypot(p.x - x, p.y - y) - size(n) * p.s; if (d < bd) { bd = d; best = n; } }
      if (best) { select(best); if (focus) go(best); onPick?.(best); }
    };
    ov.addEventListener("pointerup", up); ov.addEventListener("pointercancel", up);
    ov.addEventListener("wheel", e => { if (!host.closest("dialog") && !e.ctrlKey) return; e.preventDefault(); zoom(e.deltaY > 0 ? 1.1 : .9); }, { passive: false });
    cv.addEventListener("webglcontextlost", e => { e.preventDefault(); stop(); onLost?.(); });
    const io = new IntersectionObserver(l => { seen = l[l.length - 1].isIntersecting; }); io.observe(host);

    function select(n) { pick = n; pathKey = ""; dirty = true; }
    function go(n) {   // fly to a body, or back to the whole
      focus = n && pos[n] ? n : null; touched = true; vy = vp = 0;
      if (focus) { goal.dist = size(focus) * (focus === "शनि" ? 9 : 6.2); const L = pos[focus].L; if (L) { const a = Math.atan2(L[1], L[0]) / R + 42; goal.yaw = C.yaw + ((a - C.yaw + 540) % 360 + 360) % 360 - 180; } goal.pitch = 16; } else goal = { ...goal, pitch: HOME.pitch, dist: HOME.dist, at: [0, 0, 0] }; dirty = true;
    }
    const start = () => { if (!raf) { last = 0; dirty = true; raf = requestAnimationFrame(loop); } }, stop = () => { cancelAnimationFrame(raf); raf = 0; };
    pos = place(ms); resize();
    return {
      start, stop, select, go, zoom, update(t) { if (t === ms && !dirty) return; ms = t; pos = place(ms); dirty = true; },
      setView(v) { if (v === view) return; view = v; orbitKey = pathKey = ""; if (!still) { C.dist = 5.2; } focus = null; goal = { ...goal, dist: HOME.dist, at: [0, 0, 0] }; C.at = [0, 0, 0]; pos = place(ms); if (!pos[pick]) pick = v === "sun" ? "पृथ्वी" : "सूर्य"; dirty = true; },
      intro() { if (still) return; touched = false; focus = null; vy = vp = 0; base = null; Object.assign(C, { yaw: HOME.yaw - 70, pitch: 74, dist: 6.4, at: [0, 0, 0] }); goal = { ...HOME, at: [0, 0, 0] }; dirty = true; },
      tilt() { const top = goal.pitch > 65; touched = true; goal.pitch = top ? HOME.pitch : 88.5; return !top; }, set mine(r) { mine = r; dirty = true; },
      get focus() { return focus; }, get view() { return view; }, get names() { return shown(); }, _s: () => ({ pos, frames, project, C, goal, size, err: g.getError() })
    };
  }
  window.MeroSky3D = { create, B, far, PLANETS };
})();
