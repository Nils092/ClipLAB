// imakio – 3D-Landschaft im Hero (WebGL2, ohne Bibliothek). Eine Kamerafahrt durch ein Jahr, gesteuert vom Scrollen:
// 0 Traum: Winternacht am Bergsee → 1 Funke: Frühlingsmorgen → 2 Welt: Sommertag über den Gipfeln → Herbstabend
// → 3 Bauen: am Ufer wächst eine Stadt mit Hafen und Brücke → 4 Live: die Stadt bei Nacht, der Mond dahinter.
// Gelände, Normalen, Schatten: einmalig auf der Grafikkarte berechnet. Die Lichtpunkte (app.js) liegen als eigene Leinwand darüber.
// Nach dem Hero bleibt die Landschaft fest hinter der Seite stehen: weich, gedimmt, mit eigenem Ort je Abschnitt (KEY ab Zeile „Seite“).
// Ohne WebGL2, auf reiner Software-Grafik oder in hellen Farbwelten bleibt der bisherige Hintergrund. Test: ?scape=1 erzwingt sie.
(() => {
  "use strict";
  const cv = document.getElementById("scape"), stage = document.querySelector(".stage"); if (!cv || !stage) return;
  const body = document.body, q = new URLSearchParams(location.search), force = q.get("scape") === "1";
  if (q.get("scape") === "0") return;
  const gl = cv.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !force });
  if (!gl) return;
  const dbg = gl.getExtension("WEBGL_debug_renderer_info"), card = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (!force && /swiftshader|llvmpipe|softpipe|basic render/i.test(card)) return;   // reine Software-Grafik: bisheriger Hintergrund
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, small = innerWidth < 760;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;

  const L = 72, HALF = 27, TEX = small ? 1024 : 2048;       // Tal wiederholt sich nahtlos alle 72 Einheiten
  const xc = (z) => 2.1 * Math.sin(z / L * Math.PI * 2) + 0.9 * Math.sin(z / L * Math.PI * 6 + 1);
  const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const float L=${L}.0, HALF=${HALF}.0, MAXH=14.0;
float deck(float a){ a=abs(a); return a<2.75?1.12+.10*(1.-(a/2.75)*(a/2.75)):max(.05,1.12-(a-2.75)*.70); }
float xc(float z){ return 2.1*sin(z/L*6.2831853)+0.9*sin(z/L*18.8495559+1.0); }
float unpackH(vec4 c){ return (floor(c.r*255.0+.5)*256.0+floor(c.g*255.0+.5))/65535.0*(MAXH+2.0)-2.0; }
`;
  const NOISE = `
float h21(ivec2 p){ uint n=uint(p.x)*1597334677u ^ uint(p.y)*3812015801u; n=(n^(n>>15))*2246822519u; n^=n>>13; n*=3266489917u; n^=n>>16; return float(n)/4294967295.0; }
vec3 nd(vec2 x){ vec2 i=floor(x),f=x-i; ivec2 p=ivec2(i); vec2 u=f*f*f*(f*(f*6.-15.)+10.), du=30.*f*f*(f*(f-2.)+1.);
  float a=h21(p),b=h21(p+ivec2(1,0)),c=h21(p+ivec2(0,1)),d=h21(p+ivec2(1,1));
  return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y, du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx)); }
float vn(vec2 x){ return nd(x).x; }
`;
  // Himmel: gemeinsame Funktion für Himmel, Dunst und Spiegelung
  const SKY = `
uniform vec3 uAcc,uMoon,uSun; uniform float uDawn,uWarm,uT,uStars,uTown;
vec3 sunCol(){ return mix(vec3(1.0,.95,.86),vec3(1.0,.50,.22),uWarm); }
vec3 haze(vec3 d){ float y=max(d.y,0.0);
  vec3 n=mix(vec3(.016,.024,.044)+uAcc*.022, vec3(.0016,.0026,.0065), 1.0-exp(-y*4.6));
  n+=(uAcc*.034+vec3(.010,.016,.028))*exp(-y*10.0)*(.35+.65*max(d.z,0.0));
  float m=max(dot(d,uMoon),0.0); n+=vec3(.30,.40,.62)*(pow(m,30.0)*.13+pow(m,6.0)*.028);
  float s=max(dot(d,uSun),0.0);
  vec3 g=mix(vec3(.255,.345,.470), vec3(.030,.085,.225), 1.0-exp(-y*3.6)); g*=mix(1.,.62,uWarm);
  g+=vec3(.95,.40,.15)*uWarm*exp(-y*6.)*(pow(s,3.)*.34+.035)+vec3(.46,.17,.15)*uWarm*exp(-pow((y-.16)*6.,2.))*(.04+.10*s);
  g+=sunCol()*(pow(s,10.0)*.09+pow(s,80.0)*.26);
  n+=vec3(.105,.078,.056)*uTown*exp(-y*7.5)*max(d.z,0.); return mix(n,g,uDawn); }
`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = (vs, fs) => { const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, a); gl.attachShader(p, b);
    ["aP", "aQ", "aR"].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(a) || gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); } return { p, u }; };
  const FULL = COMMON + `layout(location=0) in vec2 aP; out vec2 v; void main(){ v=aP*.5+.5; gl_Position=vec4(aP,1.,1.); }`;

  let P;
  try {
    P = {
      height: prog(FULL, COMMON + NOISE + `in vec2 v; out vec4 o;
float mount(vec2 p){ p=p*.105+vec2(17.3,5.1); float a=0.,b=1.; vec2 d=vec2(0); mat2 m=mat2(.8,-.6,.6,.8);
  for(int i=0;i<11;i++){ vec3 n=nd(p); d+=n.yz*(i<5?1.0:.6); a+=b*n.x/(1.+dot(d,d)); b*=.5; p=m*p*2.0; } return a; }
vec2 h22(ivec2 p){ return vec2(h21(p),h21(p+ivec2(4177,911))); }
// Rinnen entlang der Falllinie (Wellen quer zum Hang, von Zelle zu Zelle überblendet) – gibt Bergen ihre Grate und Schluchten
vec3 gully(vec2 p,vec2 dir){ ivec2 ip=ivec2(floor(p)); vec2 fp=fract(p); vec3 va=vec3(0); float wt=0.;
  for(int i=-2;i<=1;i++) for(int j=-2;j<=1;j++){ vec2 o=vec2(i,j), pp=fp+o-h22(ip-ivec2(i,j))*.5; float w=exp(-dot(pp,pp)*2.); wt+=w; float m=dot(pp,dir)*6.2831853; va+=vec3(cos(m),-sin(m)*(pp+dir))*w; } return va/wt; }
float base(float s,float z){ float x=s+xc(z), d=abs(s); float bay=vn(vec2(s*.5+40.,z*.33))*1.5; float k=smoothstep(2.4+bay,17.+bay,d), big=vn(vec2(x*.085+3.,z*.085+8.));
  return mount(vec2(x,z))*(1.0+k*(4.8+7.4*big))*smoothstep(1.7+bay,6.4+bay,d)+k*k; }
float H(float s,float z){ float x=s+xc(z), d=abs(s); float bay=vn(vec2(s*.5+40.,z*.33))*1.5; float b=base(s,z), e=.22; vec2 g=vec2(base(s+e,z)-base(s-e,z),base(s,z+e)-base(s,z-e))/(2.*e);
  float sl=length(g); vec2 dir=vec2(g.y,-g.x)/(sl+.35)*1.15; vec3 q=vec3(0); float a=.5,f=1.; for(int i=0;i<5;i++){ q+=gully(vec2(x,z)*.62*f,dir+vec2(q.z,-q.y)*.55)*a*vec3(1.,f,f); a*=.46; f*=2.; }
  float hh=b+q.x*min(1.15,b*.30)*smoothstep(.15,.9,sl);
  float R=min(max(hh,b*.55),13.7)-.42*(1.-smoothstep(1.7+bay,3.6+bay,d)); float pl=smoothstep(29.5,33.,z)*(1.-smoothstep(50.,55.,z))*(1.-smoothstep(7.4,12.5,d)); return mix(R,d>2.5?.05:-.42,pl); }
void main(){ float s=(v.x*2.-1.)*HALF, z=v.y*L; float w=smoothstep(.7,1.,v.y); float h=H(s,z); if(w>0.) h=mix(h,H(s,z-L),w);
  float q=floor(clamp((h+2.)/(MAXH+2.),0.,1.)*65535.+.5); float hi=floor(q/256.); o=vec4(hi/255.,(q-hi*256.)/255.,0.,1.); }`),
      detail: prog(FULL, COMMON + NOISE + `in vec2 v; out vec4 o;
float pn(vec2 x,int per){ vec2 i=floor(x),f=x-i; ivec2 p=ivec2(i); vec2 u=f*f*(3.-2.*f); 
  #define W(a,b) h21(ivec2((p.x+a)%per,(p.y+b)%per))
  return mix(mix(W(0,0),W(1,0),u.x),mix(W(0,1),W(1,1),u.x),u.y); }
float R(vec2 p){ p=fract(p); float a=0.,b=.5; int q=6; for(int i=0;i<7;i++){ float n=pn(p*float(q),q); a+=b*(i<4?1.-abs(n*2.-1.):n); b*=.56; q*=2; } return a; }
void main(){ float e=1./512.; float c=R(v); vec2 g=vec2(R(v+vec2(e,0.))-c,R(v+vec2(0.,e))-c)*26.; float s=pn(v*9.,9)*.5+pn(v*27.,27)*.3+pn(v*81.,81)*.2; o=vec4(clamp(g*.5+.5,0.,1.),clamp(c*.95,0.,1.),s); }`),
      bake: prog(FULL, COMMON + `in vec2 v; out vec4 o; uniform sampler2D uH; uniform vec3 uL;
float h(vec2 uv){ ivec2 t=textureSize(uH,0); uv=vec2(clamp(uv.x,0.,1.),fract(uv.y))*vec2(t)-.5; vec2 i=floor(uv),f=uv-i; ivec2 p=ivec2(i); 
  #define T(a,b) unpackH(texelFetch(uH,ivec2(clamp(p.x+a,0,t.x-1),(p.y+b+t.y)%t.y),0))
  return mix(mix(T(0,0),T(1,0),f.x),mix(T(0,1),T(1,1),f.x),f.y); }
float W(float x,float z){ return h(vec2((x-xc(z))/HALF*.5+.5,z/L)); }
void main(){ float z=v.y*L, x=(v.x*2.-1.)*HALF+xc(z), e=${(L / TEX * 1.4).toFixed(4)}; float c=W(x,z);
  vec3 n=normalize(vec3(W(x-e,z)-W(x+e,z),2.*e,W(x,z-e)-W(x,z+e)));
  float sh=1.; float t=.12; for(int i=0;i<34;i++){ vec3 p=vec3(x,c+.03,z)+uL*t; sh=min(sh,7.*(p.y-W(p.x,p.z))/t+.3); t*=1.14; if(sh<0.) break; }
  float ao=0.; for(int i=0;i<8;i++){ float a=float(i)*.7854; vec2 d=vec2(cos(a),sin(a)); ao+=max(0.,max((W(x+d.x*.35,z+d.y*.35)-c)/.35,(W(x+d.x*1.3,z+d.y*1.3)-c)/1.3)); }
  o=vec4(n.xz*.5+.5,clamp(sh,0.,1.),1./(1.+ao*.16)); }`),
      sky: prog(COMMON + `layout(location=0) in vec2 aP; uniform vec3 uR,uU,uF; uniform vec2 uTan; out vec3 d; void main(){ d=uF+uR*aP.x*uTan.x+uU*aP.y*uTan.y; gl_Position=vec4(aP,.99999,1.); }`,
        COMMON + NOISE + SKY + `in vec3 d; uniform float uFlip,uTime,uMR,uAur; out vec4 o;
void main(){ vec3 r=normalize(d); r.y*=uFlip; vec3 c=haze(r); float y=r.y;
  vec3 a=abs(r); vec2 g=(a.z>a.x&&a.z>a.y)?r.xy/a.z:(a.x>a.y?r.zy/a.x+7.:r.xz/a.y+13.); g*=95.; ivec2 ip=ivec2(floor(g)); float n=h21(ip);
  if(n>.93){ vec2 q=fract(g)-.5-(vec2(h21(ip+91),h21(ip+37))-.5)*.6; float b=(n-.93)/.07; c+=vec3(.80,.88,1.)*smoothstep(.16+b*.1,0.,length(q))*b*b*(.65+.35*sin(uTime*(1.+b*2.)+n*90.))*uStars*smoothstep(.0,.25,y)*1.1; }
  float az=atan(r.x,r.z); 
  float w1=vn(vec2(az*2.2+uTime*.02,uTime*.05)), band=.30+.20*w1; float ray=.45+.55*vn(vec2(az*26.+w1*7.,uTime*.22)); float cur=smoothstep(band-.09,band+.05,y)*exp(-max(y-band,0.)*7.);
  float w2=vn(vec2(az*3.1+9.-uTime*.016,uTime*.04+5.)), b2=.20+.24*w2; float cu2=smoothstep(b2-.07,b2+.05,y)*exp(-max(y-b2,0.)*8.)*(.4+.6*vn(vec2(az*34.+w2*5.,uTime*.18+3.)));
  float env=smoothstep(.25,.7,vn(vec2(az*1.5+uTime*.012,3.)));
  c+=(mix(uAcc,vec3(.55,.75,1.),.35)*cur*ray*.16*env+uAcc*cu2*.10)*(1.-uDawn)*uAur;
  if(y>.015){ vec2 cp=r.xz/(y+.13)*1.05+vec2(uTime*.010,uTime*.004); float a1=vn(cp)*.5+vn(cp*2.1+7.)*.26+vn(cp*4.3+3.)*.14+vn(cp*9.1)*.07+vn(cp*19.)*.035; float cv=smoothstep(.50,.80,a1), th=smoothstep(.62,.92,a1); float sg=max(dot(r,uSun),0.);
    vec3 dayC=mix(vec3(.50,.54,.62),vec3(.27,.32,.42),th)*mix(1.,.55,uWarm)+sunCol()*(pow(sg,6.)*.22+.10+uWarm*pow(sg,2.)*.32)*(1.-.5*th); vec3 nightC=vec3(.016,.022,.038)+vec3(.24,.31,.46)*pow(max(dot(r,uMoon),0.),14.)*.42; c=mix(c,mix(nightC,dayC,uDawn),cv*smoothstep(.015,.16,y)*mix(.42,.72,uDawn)); }
  float m=dot(r,uMoon); float disc=smoothstep(uMR,uMR+.00013,m); vec2 mp=(r-uMoon).xy*46.; c+=vec3(.86,.92,1.)*(disc*(.78-.30*vn(mp*2.2+3.)-.12*vn(mp*6.))+pow(max(m,0.),900.)*.22)*(1.-smoothstep(.12,.55,uDawn));
  float s=dot(r,uSun); c+=sunCol()*(smoothstep(.9996,.99982,s)*1.1+pow(max(s,0.),700.)*.45)*uDawn;
  o=vec4(c,1.); }`),
      land: prog(COMMON + `layout(location=0) in vec2 aP; uniform sampler2D uH; uniform mat4 uM; uniform float uZ,uRise,uFlip; out vec3 w; out vec2 uv;
float hs(vec2 p){ ivec2 t=textureSize(uH,0); p=p*vec2(t)-.5; vec2 i=floor(p),f=p-i; ivec2 q=ivec2(i);
  #define T(a,b) unpackH(texelFetch(uH,ivec2(clamp(q.x+a,0,t.x-1),(q.y+b+t.y)%t.y),0))
  return mix(mix(T(0,0),T(1,0),f.x),mix(T(0,1),T(1,1),f.x),f.y); }
void main(){ uv=vec2(aP.x*.5+.5,aP.y); float z=aP.y*L, h=hs(uv); float r=clamp(uRise*1.6-abs(aP.x)*.6,0.,1.); r=r*r*(3.-2.*r); h=h>0.?h*r-(1.-r)*.3:h; w=vec3(aP.x*HALF+xc(z),h*uFlip,z+uZ); gl_Position=uM*vec4(w,1.); }`,
        COMMON + NOISE + SKY + `in vec3 w; in vec2 uv; uniform sampler2D uB,uD; uniform vec3 uC,uSpark,uGrass,uLeaf; uniform float uSp,uFlip,uClip,uBuild,uSnow,uBloom; out vec4 o;
void main(){ vec3 p=vec3(w.x,w.y*uFlip,w.z); if(uClip>.5&&p.y<-.02) discard; vec4 b=texture(uB,uv); vec2 xz=b.xy*2.-1.; vec3 g=normalize(vec3(xz.x,sqrt(max(.02,1.-dot(xz,xz))),xz.y)), n=g;
  vec3 v=p-uC; float dist=length(v); v/=dist;
  // Feinstruktur dreiseitig aufgelegt: keine verzogenen Muster an steilen Wänden
  vec3 tw=pow(abs(g),vec3(4.)); tw/=tw.x+tw.y+tw.z; vec4 X1=texture(uD,p.zy*.34),Y1=texture(uD,p.xz*.34),Z1=texture(uD,p.xy*.34), X2=texture(uD,p.zy*1.9),Y2=texture(uD,p.xz*1.9),Z2=texture(uD,p.xy*1.9);
  vec4 d1=X1*tw.x+Y1*tw.y+Z1*tw.z, d2=X2*tw.x+Y2*tw.y+Z2*tw.z; vec3 dn=vec3(0.,(X1.g-.5),(X1.r-.5))*tw.x+vec3((Y1.r-.5),0.,(Y1.g-.5))*tw.y+vec3((Z1.r-.5),(Z1.g-.5),0.)*tw.z; vec3 dm=vec3(0.,(X2.g-.5),(X2.r-.5))*tw.x+vec3((Y2.r-.5),0.,(Y2.g-.5))*tw.y+vec3((Z2.r-.5),(Z2.g-.5),0.)*tw.z;
  float near=smoothstep(22.,3.,dist); vec3 rn=normalize(g-dn*1.25-dm*.8*near);
  float mac=vn(p.xz*.55)*.6+vn(p.xz*1.7+9.)*.4, dh=d1.b*.6+d2.b*.4;
  // Fels: Schichten, helle Kanten, dunkle Risse
  float strat=vn(vec2(p.y*3.4+mac*1.6+dn.x*2.,p.z*.10+p.x*.07)); vec3 rock=mix(vec3(.060,.060,.064),vec3(.215,.200,.185),dh*.75+strat*.35-.12); rock=mix(rock,vec3(.17,.135,.10),smoothstep(.55,.9,d1.a)*.35); rock*=.55+.75*smoothstep(.18,.62,dh);
  // Bewuchs: Wiese auf flacheren Hängen, Waldboden darunter, nach oben karger
  float up=g.y+(d1.a-.5)*.20+(mac-.5)*.12; float tl=3.9+mac*2.4; float veg=smoothstep(.56,.74,up)*(1.-smoothstep(tl-.4,tl+1.6,p.y)); float wood=smoothstep(.42,.62,mac+(d1.a-.5)*.4)*smoothstep(.60,.76,up)*(1.-smoothstep(3.0,4.2,p.y+mac))*smoothstep(.10,.35,p.y);
  vec3 grass=uGrass*(.60+.95*d2.a)*(.75+.5*mac); grass=mix(grass,uGrass*vec3(1.5,1.18,.75),smoothstep(.5,.85,d1.a)*.45); vec3 wd=mix(vec3(.018,.036,.017),uLeaf*.42,.45)*(.45+1.1*d2.a); vec3 alb=mix(rock,mix(grass,wd,wood*.85),veg);
  alb+=uBloom*vec3(.55,.48,.52)*smoothstep(.78,.90,d2.a+.18*(d1.a-.5))*veg*(1.-wood)*near*.35;
  // Schnee: liegt oberhalb der Schneegrenze, zuerst in Mulden und auf flachem Grund
  float sl=p.y-uSnow+(mac-.5)*2.2+(d1.a-.5)*1.3; float snow=smoothstep(-.35,.9,sl)*smoothstep(.40,.66,g.y+(dh-.45)*.42+clamp(sl*.02,0.,.10)); vec3 sn=vec3(.76,.81,.90)*(.88+.16*d1.a); alb=mix(alb,sn,snow); n=normalize(mix(rn,normalize(g-dn*.45-dm*.25*near),snow));
  float shore=smoothstep(.13,.0,p.y); alb*=1.-.55*shore; float ao=b.w*(.62+.5*smoothstep(.2,.6,dh));
  // Licht: Mond bei Nacht, Sonne und Himmelslicht am Tag
  float nl=max(dot(n,normalize(vec3(.8,.52,.42))),0.)*b.z; vec3 amb=mix(vec3(.020,.028,.050)+uAcc*.012,mix(vec3(.155,.200,.290),vec3(.16,.13,.17),uWarm),uDawn)*(.35+.65*n.y)*ao;
  vec3 c=alb*(amb*1.5+vec3(.72,.82,1.0)*nl*mix(1.5,1.02,snow)*(1.-uDawn));
  vec3 ls=normalize(vec3(.8,max(uSun.y,.16)*.95+.10,.42)); float sd=max(dot(n,ls),0.)*mix(b.z,1.,.10); c+=alb*sunCol()*sd*uDawn*mix(1.75,1.70,uWarm); c+=alb*vec3(.30,.36,.24)*max(-n.y*.3+.25,0.)*uDawn*.12;
  float rim=pow(1.-max(dot(n,-v),0.),4.); c+=mix(uAcc*.10+vec3(.03,.05,.09),haze(vec3(v.x,.1,v.z))*.35,uDawn)*rim*ao*(.25+.75*snow);
  vec3 q=uSpark-p; float dq=dot(q,q); c+=(alb+.015)*mix(uAcc*1.7,vec3(.75,.86,1.),.45)*max(dot(n,normalize(q))*.8+.2,0.)*uSp*9./(1.8+dq)*ao;
  float cs=abs(uv.x*2.-1.)*HALF, cz=uv.y*L, town=smoothstep(32.6,33.4,cz)*(1.-smoothstep(49.5,51.,cz))*(1.-smoothstep(7.3,8.2,cs))*smoothstep(2.44,2.54,cs);
  if(town>0.){ vec2 st=abs(fract(vec2((cs-2.97)/.36,(cz-33.8)/.40))-.5); float road=max(smoothstep(.40,.46,st.x),smoothstep(.40,.46,st.y)); float pool=.35+.65*vn(vec2(cs*5.,cz*5.)), bk=smoothstep(.0,.35,uBuild); c=mix(c,vec3(.014,.016,.021)*(1.+uDawn*5.),town*.92*bk); c+=town*uBuild*mix(vec3(.010,.009,.010),vec3(.20,.135,.075),road)*pool*(1.-.75*uDawn); }
  vec3 hz=haze(normalize(vec3(v.x,max(v.y,.015),v.z))); float f=1.-exp(-pow(dist*mix(.024,.0135,uDawn),1.7)); float mist=exp(-max(p.y,0.)*1.25)*(1.-exp(-dist*.075))*(.35+.65*vn(p.xz*.32+vec2(uT*.05,uT*.03)))*mix(1.,.36,uDawn);
  c=mix(c,hz*1.05,clamp(f,0.,1.)); c=mix(c,hz*mix(1.35,1.12,uDawn)+uAcc*.006*(1.-uDawn),clamp(mist*.62,0.,1.)); o=vec4(c,1.); }`),
      // Wald: Nadel- und Laubbäume; Standort, Baumgrenze und Schatten kommen aus den Geländetexturen
      tree: prog(COMMON + NOISE + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aQ; uniform sampler2D uH,uB; uniform mat4 uM; uniform vec3 uC; uniform float uZ,uRise,uFlip,uBare,uBuild; out vec3 w,n; out vec4 k;
void main(){ vec2 uv=vec2(aQ.x/HALF*.5+.5,aQ.y/L); ivec2 t=textureSize(uH,0); float h=unpackH(texelFetch(uH,ivec2(uv*vec2(t)),0)); vec4 b=textureLod(uB,uv,1.); vec2 xz=b.xy*2.-1.; float ny=sqrt(max(.0,1.-dot(xz,xz)));
  vec3 o=vec3(aQ.x+xc(aQ.y),h-.02,aQ.y+uZ); float mac=vn(o.xz*vec2(.55)+vec2(0.,-uZ*.55))*.6+vn((o.xz-vec2(0.,uZ))*1.7+9.)*.4; float tl=2.9+mac*2.; float dist=length(o-uC);
  float flat_=step(h,.12)*step(31.0,aQ.y)*step(aQ.y,50.)*step(abs(aQ.x),7.7); bool ok=h>.043&&ny>.70&&h<tl&&mac+(aQ.w-.5)*.34>.44&&uRise>.98&&flat_*uBuild<.30; float con=step(fract(aQ.w*7.7),.60+smoothstep(.8,2.2,h)*.5); float H=aQ.z*mix(.74,1.,con)*(1.-smoothstep(.0,.28,uBuild*flat_))*(1.-.35*smoothstep(1.6,tl,h));
  float a=aP.x, y=aP.y; float saw=fract(y*4.+.02); float rc=(1.-y)*.27*(.72+.50*(1.-saw))+.006, rd=pow(max(sin(3.14159*clamp(y*1.12-.10,0.,1.)),0.),.7)*.33*mix(1.,.40,uBare)*(.62+.62*h21(ivec2(int(mod(a+.1,6.28)*3.),int(aQ.w*999.)+int(y*7.))))+.012;
  float r=mix(rd,rc,con)*H; vec3 q=vec3(cos(a+aQ.w*20.)*r,y*H,sin(a+aQ.w*20.)*r); w=o+q; n=normalize(vec3(cos(a+aQ.w*20.),mix((y-.45)*1.7,.55,con),sin(a+aQ.w*20.))); k=vec4(con,fract(aQ.w*3.31),b.z,y); vec3 g=w; g.y*=uFlip; gl_Position=ok&&dist<34.?uM*vec4(g,1.):vec4(2.,2.,2.,1.); }`,
        COMMON + NOISE + SKY + `in vec3 w,n; in vec4 k; uniform vec3 uC,uLeaf,uSpark; uniform float uSnow,uBare,uBloom,uSp,uClip; out vec4 o;
void main(){ if(uClip>.5&&w.y<0.) discard; vec3 N=normalize(n), v=w-uC; float dist=length(v); v/=dist; float tx=vn(w.xy*46.+w.z*31.)*.6+vn(w.zy*95.)*.4;
  vec3 fir=mix(vec3(.018,.044,.022),vec3(.045,.085,.036),k.y)*(.5+tx); vec3 lf=uLeaf*mix(vec3(.75,.85,.8),vec3(1.25,1.0,.9),k.y); lf=mix(lf,vec3(.62,.46,.50),uBloom*step(.84,fract(k.y*5.3))*.8); lf*=.45+tx; lf=mix(lf,vec3(.050,.042,.036),uBare*.8); vec3 alb=mix(lf,fir,k.x);
  float snow=smoothstep(-.5,.7,w.y-uSnow)*smoothstep(.10,.55,N.y+(tx-.5)*.9)*mix(.45,.9,k.x); alb=mix(alb,vec3(.74,.80,.90),snow); float ao=.42+.58*k.w;
  vec3 amb=mix(vec3(.020,.028,.050)+uAcc*.012,mix(vec3(.155,.200,.290),vec3(.16,.13,.17),uWarm),uDawn)*(.55+.45*N.y)*ao*1.5; vec3 ld=normalize(vec3(.8,.52,.42)); vec3 c=alb*(amb+vec3(.72,.82,1.)*max(dot(N,ld)*.75+.25,0.)*k.z*1.1*(1.-uDawn)*ao);
  vec3 ls=normalize(vec3(.8,max(uSun.y,.16)*.95+.10,.42)); c+=alb*sunCol()*(max(dot(N,ls)*.75+.25,0.)*1.7+pow(max(dot(v,uSun),0.),4.)*.7)*mix(k.z,1.,.12)*uDawn*ao*mix(1.,.8,uWarm);
  vec3 q=uSpark-w; c+=alb*mix(uAcc*1.7,vec3(.75,.86,1.),.45)*max(dot(N,normalize(q))*.7+.3,0.)*uSp*9./(1.8+dot(q,q));
  vec3 hz=haze(normalize(vec3(v.x,max(v.y,.015),v.z))); c=mix(c,hz*1.05,1.-exp(-pow(dist*mix(.024,.0135,uDawn),1.7))); c=mix(c,hz*mix(1.35,1.12,uDawn),clamp(exp(-w.y*1.25)*(1.-exp(-dist*.075))*mix(.38,.16,uDawn),0.,1.)); o=vec4(c,1.); }`),
      // Hafen, Brücke, Boote: Körper mit Farbe und Material (0 matt, 1 leuchtend, 2 mit Fenstern)
      prop: prog(COMMON + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aA; uniform mat4 uM; uniform float uFlip,uTime,uBuild,uCz,uTrain; out vec3 w,n,l; out vec4 c; out float ord;
float rx(float z){ return 1.75; }
void main(){ vec3 p=aP,m=aN; float z=aA.y, e=1.; if(aA.z!=0.&&aA.w>-1.5){ float u=mod(aA.y-33.4+uTime*aA.z,15.6); z=33.4+u; e=smoothstep(0.,.7,u)*smoothstep(15.6,14.9,u); if(aA.z<0.){ p.xz=-p.xz; m.xz=-m.xz; } }
  bool rail=aA.w<-2.5, car=aA.w<-1.5&&!rail, boat=aA.w<0.&&!car&&!rail; float cx=0.; if(rail){ z=aA.y; e=1.; if(aA.w<-3.5){ z=aA.y*2.+uTrain; p=vec3(p.x,p.y-.134,p.z)*2.+vec3(0.,.134,0.); } } if(car){ z=38.; float u=mod(aA.x+uTime*aA.z+4.2,8.4)-4.2; e=smoothstep(4.2,3.9,abs(u))*smoothstep(.93,.97,uBuild); p=aP; m=aN; if(aA.z<0.){ p.x=-p.x; m.x=-m.x; } p*=max(e,.001); p.y+=deck(u+p.x)+.004; p.z+=aA.y; cx=u; } if(boat){ e*=smoothstep(.30,.55,uBuild); float ph=aA.x*7.+aA.y*3.; p*=max(e,.001); p.y+=sin(uTime*1.1+ph)*.006; p.x+=p.y*sin(uTime*.8+ph)*.03; }
  float t=boat?atan(xc(z+.5)-xc(z-.5)):rail?atan((xc(z+.25)+rx(z+.25)-xc(z-.25)-rx(z-.25))*2.):0.; mat2 R=mat2(cos(t),-sin(t),sin(t),cos(t)); p.xz=R*p.xz; n=m; n.xz=R*n.xz; w=vec3(xc(z)+(car?cx:rail?rx(z):aA.x)+p.x,p.y,z+p.z+uCz); l=aP; c=aC; ord=boat||car||rail?-1.:aA.w; vec3 g=w; g.y*=uFlip; gl_Position=uM*vec4(g,1.); }`,
        COMMON + NOISE + SKY + `in vec3 w,n,l; in vec4 c; in float ord; uniform vec3 uC; uniform float uClip,uBuild,uTime; out vec4 o;
void main(){ if(uClip>.5&&w.y<0.) discard; if(ord>uBuild*1.06) discard; vec3 N=normalize(n), v=w-uC; float dist=length(v); v/=dist; float nt=1.-uDawn; vec3 a=c.rgb*(.86+.22*vn(l.xz*37.+l.y*51.));
  vec3 lum=vec3(.60,.72,1.)*max(dot(N,normalize(vec3(.8,.52,.42))),0.)*.55*nt+vec3(.030,.042,.070)*(1.+.4*N.y)+uDawn*(vec3(.13,.16,.23)+sunCol()*max(dot(N,normalize(vec3(.8,max(uSun.y,.16)+.1,.42)))*.8+.2,0.)*.9);
  lum+=nt*vec3(1.,.80,.56)*(.30*exp(-w.y*1.6)+.10)*(.45+.55*max(N.y,abs(N.x)*.8)); vec3 rf=reflect(v,N); vec3 r=a*lum+haze(vec3(rf.x,abs(rf.y),rf.z))*.10*pow(1.-max(dot(N,-v),0.),3.);
  if(c.a>1.5&&abs(N.y)<.6){ vec2 g=vec2(abs(N.x)>.6?l.z:l.x,l.y)*vec2(46.,34.); vec2 f=fract(g), px=max(fwidth(g),vec2(1e-4)); float m=smoothstep(.18-px.x,.18+px.x,f.x)*(1.-smoothstep(.82-px.x,.82+px.x,f.x))*smoothstep(.3-px.y,.3+px.y,f.y)*(1.-smoothstep(.78-px.y,.78+px.y,f.y)); m=mix(m,.31,smoothstep(.5,1.1,max(px.x,px.y))); r=mix(r,mix(vec3(.02,.03,.045),vec3(1.,.80,.54)*(.35+.5*h21(ivec2(floor(g))+7))*(c.a>2.5?2.6:1.),(c.a>2.5?.9:step(.70,h21(ivec2(floor(g))))*mix(.15,1.,nt))),m*.92); }
  else if(c.a>.5) r=c.rgb*mix(.35,1.,nt);
  if(ord>=0.) r+=mix(uAcc+.2,vec3(.85,.93,1.),.6)*exp(-max(uBuild*1.06-ord,0.)*60.)*.7*step(uBuild,.995);
  vec3 hz=haze(normalize(vec3(v.x,max(v.y,.015),v.z))); r=mix(r,hz*1.1,1.-exp(-pow(dist*.028,1.8))); r=mix(r,hz*1.15,exp(-w.y*1.9)*(1.-exp(-dist*.035))*.45); o=vec4(r,1.); }`),
      box: prog(COMMON + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aI; layout(location=3) in vec4 aJ; layout(location=4) in vec4 aK; layout(location=5) in float aU;
// aI Tal-Abstand, Weg, Versatz · aJ Breite, Tiefe, Unter-, Oberkante · aK Zufall, Art, Reihenfolge, Gesamthöhe
uniform mat4 uM; uniform float uBuild,uFlip,uCz; out vec3 w,n; out vec2 f,sz; flat out vec4 id; flat out float round_; flat out vec2 ext; out float grow;
void main(){ float k=clamp((uBuild*1.55-aK.z)/.55,0.,1.); k=k*k*(3.-2.*k); float g=aK.w*k, y1=min(aJ.w,g); vec2 q=aP.xz*aJ.xy+aI.zw; float t=atan((xc(aI.y+.5)-xc(aI.y-.5))); mat2 m=mat2(cos(t),-sin(t),sin(t),cos(t)); q=m*q;
  w=vec3(xc(aI.y)+aI.x+q.x,mix(aJ.z,y1,aP.y+.5)+.04,aI.y+q.y+uCz); n=aN; n.xz=m*n.xz; bool rd=aU>-2.; f=vec2(rd?aU*3.14159*aJ.x:(abs(aN.x)>.5?aP.z*aJ.y:aP.x*aJ.x),w.y); sz=abs(aN.y)>.5?aJ.xy:vec2(rd?3.14159*aJ.x:(abs(aN.x)>.5?aJ.y:aJ.x),aJ.w-aJ.z); round_=rd?1.:0.; if(abs(aN.y)>.5) f=aP.xz*aJ.xy; id=aK; ext=aJ.zw+.04; grow=k<.999&&aK.w>.2?g+.04:99.;
  vec3 p=w; p.y*=uFlip; gl_Position=g<=aJ.z||k<=0.?vec4(2.,2.,2.,1.):uM*vec4(p,1.); }`,
        COMMON + NOISE + SKY + `in vec3 w,n; in vec2 f,sz; flat in vec4 id; flat in float round_; flat in vec2 ext; in float grow; uniform vec3 uC,uSpark; uniform float uClip,uLive,uSp,uTime; out vec4 o;
// Art: 0 Glasfassade · 1 Stein/Ziegel mit Lochfenstern · 2 Fensterbänder · 3 Dachaufbau · 4 Mast · 5 angestrahlte Krone
void main(){ if(uClip>.5&&w.y<0.) discard; vec3 N=normalize(n), v=w-uC; float dist=length(v); v/=dist; float sd=id.x, nt=1.-uDawn, hh=w.y-.04; int ty=int(id.y+.5); vec3 c;
  float tone=fract(sd*7.31), kind=fract(sd*3.7);
  vec3 stone=kind>.62?mix(vec3(.058,.033,.026),vec3(.100,.060,.045),tone):mix(vec3(.056,.054,.052),vec3(.150,.140,.124),tone); vec3 frame=mix(vec3(.018,.022,.030),vec3(.050,.056,.066),tone);
  vec3 wall=ty==0?frame:ty==2?mix(frame*1.7,stone,.45):stone; wall*=.86+.28*vn(vec2(f.x*23.+sd*40.,w.y*9.));
  vec3 lum=vec3(.62,.74,1.)*max(dot(N,normalize(vec3(.8,.52,.42))),0.)*.52*nt+vec3(.024,.032,.054)*(.7+.3*N.y)+vec3(.070,.052,.036)*nt*exp(-hh*.8)+uDawn*(vec3(.10,.13,.20)+sunCol()*max(dot(N,uSun)*.7+.3,0.)*.7);
  vec3 street=vec3(1.,.70,.42)*exp(-hh*5.5)*.8*nt;
  if(abs(N.y)>.5){ vec2 e=sz*.5-abs(f); float ed=round_>.5?sz.x*.5-length(f):min(e.x,e.y); float par=1.-smoothstep(.006,.010,ed); vec2 rg=f*vec2(30.,34.)+sd*50.; float unit=step(.80,h21(ivec2(floor(rg))))*step(.18,fract(rg.x))*step(.22,fract(rg.y))*step(.02,ed);
    c=mix(vec3(.034,.035,.039),wall,par)*lum*(.6+.7*par+.6*unit)*(.7+.6*vn(f*46.)); }
  else if(ty==5){ float t=clamp((w.y-ext.x)/max(ext.y-ext.x,1e-3),0.,1.); float rb=.66+.34*smoothstep(.16,.26,abs(fract(f.x/sz.x*7.+.5)-.5)); vec3 fc=fract(sd*29.)>.55?vec3(1.,.84,.60):vec3(.80,.90,1.);
    c=stone*lum+stone*fc*(1.5*exp(-t*1.5)+.35)*rb*2.6*nt*(.2+.8*uLive)*(.85+.15*vn(f*90.)); }
  else if(ty>=3){ c=(ty==4?vec3(.045,.048,.055):wall)*lum*.8*(.75+.25*step(.5,fract(f.y*70.))); }
  else {
    float fh=(ty==1?.029:.033)*(1.+.16*fract(sd*5.1)), bw=(ty==0?.018:ty==1?.023:.028)*(1.+.3*fract(sd*11.)); float bays=max(2.,floor(sz.x/bw)); vec2 g=vec2((f.x/sz.x+.5)*bays,hh/fh), ig=floor(g), fg=fract(g), px=max(fwidth(g),vec2(1e-4));
    vec2 lo=ty==0?vec2(.045,.13):ty==1?vec2(.27,.28):vec2(.02,.38), hi=ty==0?vec2(.955,.95):ty==1?vec2(.73,.84):vec2(.98,.88);
    vec2 m2=smoothstep(lo-px,lo+px,fg)*(1.-smoothstep(hi-px,hi+px,fg)); vec2 av=hi-lo; m2=mix(m2,av,smoothstep(.45,1.1,px)); float win=m2.x*m2.y, far=smoothstep(.45,1.1,max(px.x,px.y));
    int face=round_>.5?0:int(dot(N,vec3(1.,0.,2.))*1.4+4.), fy=int(ig.y), bs=int(sd*7919.); float fl=h21(ivec2(bs+face*31,fy));
    // Räume reichen über mehrere Fenster; Büroetagen sind zonenweise hell oder dunkel, Wohnungen einzeln
    int rw=ty==1?1+int(fl*2.99):2+int(fl*5.99); ivec2 rc=ivec2(int(floor(g.x/float(rw)))+bs+face*137,fy+int(sd*5231.)); float r=h21(rc), r2=h21(rc+ivec2(531,77));
    float occ=pow(fract(sd*13.7),1.2)*.60+.14; if(ty!=1){ float zn=h21(ivec2(bs,fy/(3+int(fract(sd*41.)*6.)))); occ*=mix(.12,1.9,smoothstep(.3,.8,zn)); occ=mix(occ,.96,step(.94,fl)); } occ=clamp(occ*(.8+.35*uLive),0.,.97); float on=step(1.-occ,r);
    float tk=fract(sd*17.); vec3 warm=mix(vec3(1.,.60,.30),vec3(1.,.79,.54),fract(r2*5.7)), neut=mix(vec3(1.,.85,.66),vec3(1.,.95,.86),fract(r2*3.9));
    vec3 lc=ty==1?mix(warm,neut,step(.72,r2)):(tk>.45?mix(neut,vec3(.80,.90,1.),step(.5,fract(r2*9.1))):neut); if(ty==1&&fract(r2*31.)>.94) lc=vec3(.40,.56,1.)*.55;
    float bl=ty==1?mix(.20,1.,step(fg.y,lo.y+(hi.y-lo.y)*mix(.45,1.,fract(r2*7.3)))):mix(.50,1.,smoothstep(.45,.9,fg.y)); float room=(.16+.98*r2*r2)*bl*(.84+.16*h21(ivec2(ig)+bs));
    vec3 avg=ty==1?vec3(1.,.74,.48):(tk>.45?vec3(.93,.94,.96):vec3(1.,.88,.72)); vec3 glow=mix(lc*on*room,avg*occ*.40,far);
    float mech=step(.965,h21(ivec2(int(sd*3331.),fy/3))); glow*=1.-mech; win*=1.-mech*.8;
    float cor=ty==1?smoothstep(ext.y-fh*.75,ext.y-fh*.45,w.y):0.; win*=1.-cor;                       // Gesims an jedem Rücksprung
    if(ty==0){ float r4=abs(fract(g.x/5.+.5)-.5)*5.; win*=1.-(1.-smoothstep(.07,.07+px.x*1.5,r4))*(1.-far)*.9; }
    vec3 Ng=normalize(N+vec3(r-.5,(r2-.5)*.6,r2-.5)*.035*(1.-far)); vec3 rf=reflect(v,Ng); rf.y=abs(rf.y); float F=.06+.94*pow(1.-max(dot(Ng,-v),0.),5.);
    vec3 glass=vec3(.005,.008,.013)+haze(rf)*(.22+.78*F)*(ty==0?1.2:.8)+vec3(.8,.9,1.)*pow(max(dot(rf,uMoon),0.),60.)*.25*nt+sunCol()*pow(max(dot(rf,uSun),0.),30.)*.8*uDawn;
    c=mix(wall*lum*(1.+.7*cor)+wall*street*2.2*(1.-.7*uDawn),glass,win); c+=glow*win*(1.05-.6*uDawn);
    float corner=smoothstep(.5,.485,abs(f.x)/sz.x); c*=mix(.70,1.,max(corner,round_)); if(ty==1) c*=1.-.35*smoothstep(.10,.0,fg.y)*(1.-far); c*=.66+.34*smoothstep(0.,.3,hh);
    // Erdgeschoss: Läden und Eingänge in wechselndem Licht
    float sx=f.x*17.+sd*30.; float sh=h21(ivec2(int(floor(sx)),bs)); vec3 shop=mix(vec3(1.,.76,.48),vec3(.86,.93,1.),step(.62,sh))*(.25+.75*sh)*step(.14,fract(sx)); float lobby=step(hh,fh*1.25)*step(.004,hh)*step(ext.x,.05); c=mix(c,shop*.8,lobby*.8*(1.-.5*uDawn));
    c+=street*wall*1.5; if(fract(sd*23.)>.62&&id.w>1.2&&ty!=1) c+=vec3(.85,.92,1.)*smoothstep(ext.y-.014,ext.y-.005,w.y)*step(id.w+.03,ext.y)*.8*nt;
  }
  c+=mix(uAcc+.2,vec3(.85,.93,1.),.6)*exp(-max(grow-w.y,0.)*26.)*(abs(N.y)>.5?.05:.42)*step(grow,90.);   // Baukante leuchtet, solange das Haus wächst
  vec3 hz=haze(normalize(vec3(v.x,max(v.y,.015),v.z))); c=mix(c,hz*1.1,1.-exp(-pow(dist*.034,1.8))); c=mix(c,hz*1.15+vec3(.056,.038,.022)*nt,exp(-hh*1.7)*(1.-exp(-dist*.04))*.6); o=vec4(c,1.); }`),
      // Lichtpunkte der Stadt: Laternen, Autos, Warnlichter
      dots: prog(COMMON + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aQ; layout(location=2) in vec4 aR; uniform mat4 uM; uniform float uFlip,uBuild,uTime,uPx,uDawn,uCz; out vec3 c;
void main(){ float z=aP.z; vec3 P=aP; float ef=1.; if(aR.w>.5){ float u=mod(aP.x+uTime*aR.x+4.2,8.4)-4.2; P.x=u; P.y=deck(u)+aP.y; z=38.+aP.z; ef=smoothstep(4.2,3.9,abs(u)); } else if(aR.x!=0.) z=33.4+mod(aP.z-33.4+uTime*aR.x,15.6); vec4 p=vec4(xc(z)+P.x,P.y*uFlip,z+uCz,1.); gl_Position=uM*p; float on=smoothstep(aR.y,aR.y+.12,uBuild); if(aR.z>0.) on*=.25+.75*smoothstep(.75,1.,sin(uTime*1.3+aR.z*40.));
  float s=aQ.w*uPx/gl_Position.w; gl_PointSize=clamp(s,1.6,46.); c=aQ.rgb*on*ef*(1.-.62*uDawn)*min(1.,s*s/2.6)*exp(-gl_Position.w*.045); }`,
        COMMON + `in vec3 c; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); if(d>1.) discard; o=vec4(c*(pow(1.-d,3.)*.55+smoothstep(.10,.0,d)),1.); }`),
      // Gischt: Tropfen und Nebel als weiche Punkte, je Ereignis ein Wurf
      spray: prog(COMMON + `layout(location=0) in vec4 aS; uniform mat4 uM; uniform vec4 uE,uK; uniform float uPx,uG; out float al;
void main(){ float age=uE.z-aS.w*uK.w*.22, a=aS.x*6.2831853, sp=.3+.7*aS.y; vec3 vel=vec3(cos(a)*uK.x*sp*aS.z,uK.y*sp*(.6+.4*aS.z),sin(a)*uK.x*sp*aS.z);
  vec3 p=vec3(uE.x,0.,uE.y)+vec3(cos(a),0.,sin(a))*.05*uE.w*aS.z+vel*age-vec3(0.,.5*uG*age*age,0.); float life=uK.w*(.55+.45*aS.y);
  al=age<0.||p.y<0.?0.:(1.-smoothstep(.45,1.,age/life))*smoothstep(0.,.06,age); gl_Position=al<=0.?vec4(2.,2.,2.,1.):uM*vec4(p,1.); gl_PointSize=clamp(uK.z*(.45+aS.z)*(1.+age*.8)*uPx/max(gl_Position.w,.01),1.,72.); }`,
        COMMON + `in float al; uniform vec4 uCol; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); if(d>1.) discard; float a=al*(1.-d)*(1.-d)*uCol.a; o=vec4(uCol.rgb*a,a); }`),
      // Funke: leuchtender Kopf mit Schweif – weiche Lichtpunkte zwischen Kopf (uA) und Schweifende (uB), additiv
      comet: prog(COMMON + `layout(location=0) in vec4 aS; uniform mat4 uM; uniform vec3 uA,uB; uniform vec4 uK; uniform float uPx; out float al;
void main(){ float k=aS.x*aS.x; vec3 p=mix(uA,uB,k)+(aS.yzw-.5)*uK.y*(.25+k); al=(1.-k)*(1.-k)*uK.w; gl_Position=uM*vec4(p,1.); gl_PointSize=clamp(uK.x*mix(1.,uK.z,k)*uPx/max(gl_Position.w,.01),1.,220.); }`,
        COMMON + `in float al; uniform vec3 uCol; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); if(d>1.) discard; float a=al*exp(-d*5.)*(1.-d)*(1.-d); o=vec4(uCol*a,a); }`),
      water: prog(COMMON + `layout(location=0) in vec2 aP; uniform mat4 uM; uniform vec3 uC; out vec3 w; void main(){ w=vec3(uC.x+aP.x*60.,0.,uC.z+30.+aP.y*62.); gl_Position=uM*vec4(w,1.); }`,
        COMMON + NOISE + SKY + `in vec3 w; uniform vec3 uC,uSpark; uniform vec2 uRes; uniform float uSp,uTime,uWk; uniform vec4 uBoat[4],uSpl[6]; uniform sampler2D uX; out vec4 o;
void main(){ vec3 v=w-uC; float dist=length(v); v/=dist; vec2 p=w.xz; float t=uTime; float fd=1./(1.+dist*.10);
  vec3 a=nd(p*vec2(1.5,3.4)+vec2(t*.10,t*.34)), b=nd(p*vec2(4.6,9.)+vec2(-t*.22,t*.5)), e=nd(p*vec2(11.,21.)-vec2(t*.3,t*.7)); vec2 g=(a.yz*.05+b.yz*.035+e.yz*.02*fd); float calm=.35+.65*vn(p*.22+t*.02);
  float foam=0.; for(int i=0;i<6;i++){ vec4 S=uSpl[i]; if(S.w<=0.) continue; vec2 dv=p-S.xy; float d=length(dv), ag=S.z, rad=(.08+ag*.40)*sqrt(S.w), fd=exp(-ag*.85);
    float ring=exp(-pow((d-rad)/(.03+.035*ag),2.)); g+=dv/(d+1e-3)*(ring*sin(d*64.-ag*9.)*.12+exp(-d*d/(.05*S.w))*sin(d*90.-ag*14.)*.06)*fd; foam+=(ring*.5+exp(-d*d/(.018*S.w*(1.+ag*1.5)))*1.1*exp(-ag*.5))*fd*(.35+.65*vn(p*56.+ag)); }
  if(uWk>0.) for(int i=0;i<4;i++){ vec4 B=uBoat[i]; vec2 rl=vec2(p.x-B.x,(B.y-p.y)*sign(B.z)); float bk=rl.y+B.w*.5; if(bk>0.&&bk<3.2){ float wd=B.w*.13+bk*.16, ed=abs(abs(rl.x)-wd); float fo=exp(-bk*1.05)*uWk; g+=vec2(sign(rl.x)*.10,.05)*exp(-ed*ed*900.)*fo*sin(bk*42.-uTime*3.); foam+=(exp(-ed*ed*1500.)*.35+exp(-rl.x*rl.x/(B.w*B.w*.010+bk*.0012))*.55*exp(-bk*1.4))*fo*(.35+.65*vn(p*46.)); } }
  vec3 N=normalize(vec3(-g.x*.55*calm,1.,-g.y*.9*calm)); vec2 s=gl_FragCoord.xy/uRes; s+=vec2(N.x*.16,N.z*.30)*(.35+.65*fd)*.55; s=clamp(s,.002,.998);
  vec3 r=texture(uX,s).rgb; r=r*.6+texture(uX,s+vec2(0.,.006)).rgb*.2+texture(uX,s-vec2(0.,.006)).rgb*.2;
  if(uWk>0.){ vec3 st=vec3(0.); float ws=0.; for(int i=1;i<=7;i++){ float k=float(i); vec2 o=vec2((a.x-.5)*.006*k,k*.0135); float ww=exp(-k*.22); vec3 A=texture(uX,clamp(s+o,.002,.998)).rgb, B=texture(uX,clamp(s-o,.002,.998)).rgb; st+=(max(A-.13,0.)+max(B-.13,0.))*ww; ws+=ww; } r+=st/ws*uWk*(.35+.5*b.x); }
  float F=.05+.95*pow(1.-max(dot(N,-v),0.),4.); vec3 deep=mix(vec3(.003,.007,.018)+uAcc*.010,vec3(.012,.050,.070),uDawn); vec3 c=mix(deep,r,clamp(F*.85+.22,0.,1.));
  vec3 R=reflect(v,normalize(vec3(-g.x*2.2,1.,-g.y*2.2))); c+=vec3(.75,.86,1.05)*(pow(max(dot(R,uMoon),0.),260.)*.9+pow(max(dot(R,uMoon),0.),40.)*.05)*(1.-uDawn); c+=sunCol()*(pow(max(dot(R,uSun),0.),220.)*.75+pow(max(dot(R,uSun),0.),24.)*.06)*uDawn; c+=foam*mix(vec3(.20,.25,.34),vec3(.75,.80,.85),uDawn);
  vec3 q=uSpark-w; vec3 lq=normalize(q); c+=mix(uAcc*1.6,vec3(.8,.9,1.),.5)*uSp*(pow(max(dot(R,lq),0.),90.)*1.0+.5/(3.+dot(q,q)));
  vec3 hz=haze(normalize(vec3(v.x,.015,v.z))); float mist=(1.-exp(-dist*.055))*(.25+.75*vn(p*.32+vec2(uT*.05,uT*.03))); c=mix(c,hz*mix(1.2,1.02,uDawn),clamp(mist*mix(.62,.40,uDawn),0.,1.)); c=mix(c,hz*1.05,1.-exp(-pow(dist*.024,1.7))); o=vec4(c,1.); }`),
      post: prog(FULL, COMMON + NOISE + `in vec2 v; out vec4 o; uniform sampler2D uX,uY; uniform float uFade,uTime,uGrade,uSoft,uDim; uniform vec3 uBg; uniform vec2 uRes;
void main(){ vec3 c=texture(uX,v).rgb; vec3 g=textureLod(uY,v,2.5).rgb*.5+textureLod(uY,v,4.5).rgb*.5; c+=max(g-.10,0.)*.55; c=mix(c,textureLod(uY,v,1.6).rgb*.6+textureLod(uY,v,3.).rgb*.4,uSoft); { float l=dot(c,vec3(.24,.66,.10)); c=mix(vec3(l)*vec3(.60,.82,1.27)*.94,c,uGrade); } c=pow(max(c,0.),vec3(.4545)); c=mix(c,c*c*(3.-2.*c),.62); c=max(c-.022,0.)*1.05; { float l=dot(c,vec3(.3,.6,.1)); c*=mix(.40,1.12,smoothstep(.14,.85,l)); }   // Schwarz-Look: Schatten und Mitteltöne sinken ab, die Lichter bleiben stehen
  vec2 q=v-.5; c*=1.-dot(q,q)*1.35; c=mix(uBg,c,uFade); c=mix(uBg,c,mix(smoothstep(0.,.20,v.y),1.,clamp(uDim*6.,0.,1.))); c=mix(c,uBg,uDim); c+=(h21(ivec2(gl_FragCoord.xy)+int(uTime*30.)*7)-.5)/110.; o=vec4(c,1.); }`)
    };
  } catch (e) { console.warn("imakio-Landschaft:", e.message); return; }

  // ---- Geometrie ----
  const vao = (list, index) => { const a = gl.createVertexArray(); gl.bindVertexArray(a);
    list.forEach(([data, size], i) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0); });
    if (index) { const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); } gl.bindVertexArray(null); return a; };
  const quad = vao([[new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2]]);
  // Talnetz: zur Mitte hin feiner, außen gröber; zwei Feinheiten (nah/fern)
  const mesh = (nx, nz) => { const v = new Float32Array((nx + 1) * (nz + 1) * 2), ix = new Uint32Array(nx * nz * 6); let k = 0;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1; v[k++] = Math.sign(u) * (Math.abs(u) * 0.45 + 0.55 * u * u); v[k++] = j / nz; }
    k = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; ix[k++] = a; ix[k++] = b; ix[k++] = a + 1; ix[k++] = a + 1; ix[k++] = b; ix[k++] = b + 1; }
    return { a: vao([[v, 2]], ix), n: ix.length }; };
  const hi = small ? mesh(200, 280) : mesh(340, 480), lo = small ? mesh(110, 130) : mesh(180, 220);
  // Stadt nach dem Vorbild einer echten Skyline: dichtes Straßenraster, Altbauten mit Wassertanks, Stufentürme, Glastürme, Wahrzeichen
  const city = (() => { let s = 41; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), B = [], D = [];
    const part = (x, z, ox, oz, w, d, y0, y1, seed, type, ord, tot) => B.push(x, z, ox, oz, w, d, y0, y1, seed, type, ord, tot);
    const BR = [], partR = (x, z, w, y0, y1, seed, type, ord, tot) => BR.push(x, z, 0, 0, w, w, y0, y1, seed, type, ord, tot);
    const dot = (x, y, z, c, size, speed, ord, blink, br = 0) => D.push(x, y, z, ...c, size, speed, ord, blink, br);
    // Bausteine: Dachaufbauten, Wassertank auf Stelzen, Mast mit Warnlicht, Turm aus Stufen
    const G = (X, z, cx, cz, sx, sz) => Math.exp(-((X - cx) ** 2) / sx - ((z - cz) ** 2) / sz), SX = 0.36, SZ = 0.40;
    const roof = (x, z, w, d, h, seed, ord) => { const n0 = 1 + Math.floor(r() * 3); for (let k = 0; k < n0; k++) { const t = h + 0.012 + r() * 0.035; part(x, z, (r() - 0.5) * w * 0.5, (r() - 0.5) * d * 0.5, w * (0.14 + r() * 0.22), d * (0.14 + r() * 0.2), h, t, seed, 3, ord, t); } };
    const tank = (x, z, w, d, h, seed, ord) => { const ox = (r() - 0.5) * w * 0.5, oz = (r() - 0.5) * d * 0.5; part(x, z, ox, oz, 0.026, 0.026, h, h + 0.03, seed, 3, ord, h + 0.03); BR.push(x, z, ox, oz, 0.04, 0.04, h + 0.03, h + 0.075, seed, 3, ord, h + 0.075); };
    const mast = (x, z, h, len, seed, ord, c = [1, 0.22, 0.18]) => { part(x, z, 0, 0, 0.009, 0.009, h, h + len, seed, 4, ord, h + len); dot(x, h + len + 0.05, z, c, 0.05, 0, 0.95, 0.05 + r()); };
    const tower = (x, z, T, seed, type, ord, tot) => T.forEach(([q, a, b, ty = type]) => part(x, z, 0, 0, q, q, a, b, seed, ty, ord, tot));
    // Wahrzeichen: Glasnadel in Downtown, zwei Art-déco-Türme mit angestrahlter Krone in Midtown, ein überschlanker Wohnturm
    const LM = [], land = (side, X, z, rad, f) => { LM.push([side, X, z, rad]); f(side * X, z, Math.min(1, 0.5 + r() * 0.3)); };
    land(1, 3.92, 39.8, 0.20, (x, z, o) => { for (let k = 0; k < 9; k++) part(x, z, 0, 0, 0.36 - k * 0.018, 0.36 - k * 0.018, k ? 0.3 + (k - 1) * 0.5 : 0, 0.3 + k * 0.5, 0.412, 0, o, 4.3); part(x, z, 0, 0, 0.10, 0.10, 4.3, 4.38, 0.4, 3, o, 4.38); mast(x, z, 4.38, 0.85, 0.4, o, [1, 1, 1]); });
    land(1, 4.72, 44.4, 0.24, (x, z, o) => { tower(x, z, [[0.44, 0, 0.5], [0.36, 0.5, 2.0], [0.30, 2.0, 2.75], [0.24, 2.75, 3.25], [0.17, 3.25, 3.5, 5], [0.11, 3.5, 3.72, 5], [0.06, 3.72, 3.86, 5]], 0.236, 1, o, 3.86); mast(x, z, 3.86, 0.62, 0.2, o); });
    land(1, 5.42, 42.6, 0.18, (x, z, o) => { tower(x, z, [[0.30, 0, 0.45], [0.25, 0.45, 2.3], [0.20, 2.3, 2.9], [0.155, 2.9, 3.12, 5], [0.12, 3.12, 3.28, 5], [0.085, 3.28, 3.42, 5], [0.05, 3.42, 3.54, 5]], 0.871, 1, o, 3.54); mast(x, z, 3.54, 0.5, 0.2, o, [1, 1, 1]); });
    land(1, 5.05, 46.4, 0.12, (x, z, o) => tower(x, z, [[0.15, 0, 3.7]], 0.553, 1, o, 3.7));
    land(1, 4.30, 41.5, 0.18, (x, z, o) => { tower(x, z, [[0.34, 0, 0.14, 2], [0.29, 0.14, 2.5], [0.23, 2.5, 3.05]], 0.667, 0, o, 3.05); part(x, z, 0, 0, 0.12, 0.10, 3.05, 3.11, 0.6, 3, o, 3.11); });
    land(-1, 4.10, 41.0, 0.18, (x, z, o) => { tower(x, z, [[0.33, 0, 0.14, 2], [0.28, 0.14, 2.1], [0.22, 2.1, 2.6]], 0.329, 0, o, 2.6); mast(x, z, 2.6, 0.4, 0.3, o); });
    land(-1, 4.95, 43.4, 0.18, (x, z, o) => { tower(x, z, [[0.32, 0, 1.0], [0.26, 1.0, 1.6], [0.20, 1.6, 1.95], [0.14, 1.95, 2.12, 5], [0.08, 2.12, 2.24, 5]], 0.236, 1, o, 2.24); mast(x, z, 2.24, 0.3, 0.2, o); });
    for (const side of [-1, 1]) for (let i = 0; i < 12; i++) for (let j = 0; j < 39; j++) {
      const X = 3.15 + i * SX + (r() - 0.5) * 0.03, z = 34.0 + j * SZ, x = side * X;
      if (r() < 0.035 || (side > 0 && X < 4.75 && z < 37.5) || (Math.abs(z - 38) < 0.29 && X < 4.6) || LM.some(([s0, a, b, rad]) => s0 === side && Math.abs(X - a) < rad + 0.17 && Math.abs(z - b) < rad + 0.19)) continue;
      const core = side > 0 ? Math.max(G(X, z, 3.95, 40.2, 2.4, 7), 0.95 * G(X, z, 4.8, 44.6, 4.2, 12)) : Math.max(0.78 * G(X, z, 4.2, 41.2, 3.2, 14), 0.5 * G(X, z, 3.9, 35.6, 1.6, 4));
      const seed = 0.02 + r() * 0.96, ord = Math.min(1, 0.1 + r() * 0.5 + core * 0.35), w = 0.21 + r() * 0.10, d = 0.24 + r() * 0.11;
      let h = (0.13 + r() * 0.26 + core * (0.55 + 2.5 * Math.pow(r(), 1.5))) * (X > 6.4 ? 0.6 : 1); if (X < 3.3) h = Math.min(h, 0.5 + r() * 0.4);
      if (h < 0.5) { part(x, z, 0, 0, w, d, 0, h, seed, r() < 0.85 ? 1 : 2, ord, h); roof(x, z, w, d, h, seed, ord); if (h > 0.2 && r() < 0.45) tank(x, z, w, d, h, seed, ord); }   // Altbau mit Wassertank
      else if (h < 1.25) { const ty = r() < 0.55 ? 1 : r() < 0.6 ? 2 : 0;
        if (ty === 1 && r() < 0.7) { const a = h * (0.5 + r() * 0.2), b = h * (0.8 + r() * 0.1); part(x, z, 0, 0, w, d, 0, a, seed, 1, ord, h); part(x, z, 0, 0, w * 0.78, d * 0.8, a, b, seed, 1, ord, h); part(x, z, 0, 0, w * 0.52, d * 0.56, b, h, seed, 1, ord, h); roof(x, z, w * 0.5, d * 0.5, h, seed, ord); if (r() < 0.5) tank(x, z, w * 0.4, d * 0.4, h, seed, ord); }
        else { part(x, z, 0, 0, w, d * (ty === 0 ? 1 : 0.8), 0, h, seed, ty, ord, h); roof(x, z, w, d * 0.8, h, seed, ord); } }
      else { const q = r();
        if (q < 0.45) { const ww = w * 0.92, a = h * (0.82 + r() * 0.1); part(x, z, 0, 0, Math.min(0.33, ww * 1.2), Math.min(0.36, d * 1.15), 0, 0.12, seed, 2, ord, h); part(x, z, 0, 0, ww, d * 0.9, 0.12, a, seed, 0, ord, h); part(x, z, 0, 0, ww * (r() < 0.5 ? 1 : 0.8), d * 0.74, a, h, seed, 0, ord, h); part(x, z, 0, 0, ww * 0.5, d * 0.4, h, h + 0.05, seed, 3, ord, h + 0.05); if (h > 2 && r() < 0.5) mast(x, z, h + 0.05, 0.2 + r() * 0.35, seed, ord); }
        else if (q < 0.8) { const a = h * (0.42 + r() * 0.12), b = h * (0.68 + r() * 0.08), e = h * (0.86 + r() * 0.05), lit = r() < 0.55 ? 5 : 1; part(x, z, 0, 0, w, d, 0, a, seed, 1, ord, h); part(x, z, 0, 0, w * 0.8, d * 0.8, a, b, seed, 1, ord, h); part(x, z, 0, 0, w * 0.6, d * 0.6, b, e, seed, 1, ord, h); part(x, z, 0, 0, w * 0.4, d * 0.4, e, h, seed, lit, ord, h);
          if (r() < 0.5) { part(x, z, 0, 0, w * 0.2, d * 0.2, h, h + 0.08, seed, lit, ord, h + 0.08); mast(x, z, h + 0.08, 0.15 + r() * 0.25, seed, ord); } else roof(x, z, w * 0.3, d * 0.3, h, seed, ord); }
        else if (q < 0.93) { part(x, z, 0, 0, w * 0.8, d, 0, h, seed, 2, ord, h); roof(x, z, w * 0.7, d, h, seed, ord); }
        else { const q2 = Math.min(w, d); part(x, z, 0, 0, q2 * 1.2, q2 * 1.2, 0, 0.1, seed, 1, ord, h); partR(x, z, q2, 0.1, h, seed, 0, ord, h); partR(x, z, q2 * 0.4, h, h + 0.05, seed, 3, ord, h + 0.05); } } }
    // Uferpromenade: helle Kaimauer und Laternen, dahinter Straße mit Verkehr
    for (const side of [-1, 1]) { for (let z = 33.4; z < 49; z += 0.4) { part(side * 2.67, z, 0, 0, 0.38, 0.42, -0.3, 0.035, 0.5, 3, 0, 0.035); if (Math.round(z * 10) % 8 < 4 && (side < 0 || z > 37.4)) dot(side * 2.55, 0.15, z, [1, 0.78, 0.50], 0.085, 0, 0.1 + (z - 33) / 60, 0); }
      for (let i = 0; i < 11; i++) for (let z = 33.8; z < 49.3; z += 0.4) if (r() < 0.55 && !(side > 0 && i < 5 && z < 37.5)) dot(side * (3.33 + i * 0.36), 0.07, z, [1, 0.72, 0.44], 0.045, 0, 0.2 + r() * 0.5, 0);
      for (const i of side > 0 ? [5, 8] : [2, 5, 8]) for (let k = 0; k < 16; k++) { const dir = r() < 0.5 ? 1 : -1; dot(side * (3.33 + i * 0.36 + dir * 0.012), 0.03, 33.4 + r() * 15.6, dir > 0 ? [1, 0.2, 0.14] : [1, 0.95, 0.86], 0.028, dir * (0.2 + r() * 0.1), 0.6 + r() * 0.3, 0); }
      for (let k = 0; k < 26; k++) { const dir = r() < 0.5 ? 1 : -1; dot(side * (2.79 + (dir > 0 ? 0.05 : 0)), 0.075, 33.4 + r() * 15.6, dir > 0 ? [1, 0.22, 0.16] : [1, 0.95, 0.86], 0.038, dir * (0.24 + r() * 0.10), 0.75 + r() * 0.2, 0); } }
    // ---- Körper für Hafen, Brücke und Boote ----
    const V = [], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let col = [0.3, 0.3, 0.3, 0], anc = [0, 38, 0, -1], ordF = null; const vert = (q, nn) => V.push(...q, ...nn, ...col, anc[0], anc[1], anc[2], ordF ? ordF(q) : anc[3]);
    const quadF = (a, b, c, d, out) => { let nn = cross(sub(b, a), sub(d, a)); const l = Math.hypot(...nn) || 1; nn = nn.map((x) => x / l); if (out && nn[0] * out[0] + nn[1] * out[1] + nn[2] * out[2] < 0) nn = nn.map((x) => -x); [a, b, c, a, c, d].forEach((q) => vert(q, nn)); };
    const bx = (x, y, z, w, h, d, tw = 1, td = 1) => { const c = (sx, sy, sz) => [x + sx * w / 2 * (sy ? tw : 1), y + (sy ? h : 0), z + sz * d / 2 * (sy ? td : 1)];   // Kasten, y = Unterkante, oben verjüngbar
      quadF(c(-1, 1, -1), c(1, 1, -1), c(1, 1, 1), c(-1, 1, 1), [0, 1, 0]); quadF(c(-1, 0, -1), c(1, 0, -1), c(1, 0, 1), c(-1, 0, 1), [0, -1, 0]); for (const e of [-1, 1]) { quadF(c(e, 0, -1), c(e, 0, 1), c(e, 1, 1), c(e, 1, -1), [e, 0, 0]); quadF(c(-1, 0, e), c(1, 0, e), c(1, 1, e), c(-1, 1, e), [0, 0, e]); } };
    const rod = (a, b, t) => { const dd = sub(b, a), l = Math.hypot(...dd) || 1, u = dd.map((x) => x / l), s1 = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let e = cross(u, s1); const le = Math.hypot(...e); e = e.map((x) => x / le * t); const f = cross(u, e), P4 = (o, i, j) => [o[0] + e[0] * i + f[0] * j, o[1] + e[1] * i + f[1] * j, o[2] + e[2] * i + f[2] * j];
      [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]].forEach(([i, j, k, m]) => quadF(P4(a, i, j), P4(b, i, j), P4(b, k, m), P4(a, k, m), [e[0] * (i + k) + f[0] * (j + m), e[1] * (i + k) + f[1] * (j + m), e[2] * (i + k) + f[2] * (j + m)])); };
    // Rumpf: Querschnitte vom Heck (−z) zum Bug (+z), Bug läuft spitz zu und steigt leicht an
    const hull = (len, w, h, low, topc, band) => { const S = 14, sec = []; for (let i = 0; i <= S; i++) { const t = i / S, f = t < 0.62 ? 1 - 0.18 * Math.pow(1 - t / 0.62, 3) : Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.62) / 0.38, 2.2))), zz = (t - 0.5) * len, rise = h * (1 + 0.35 * Math.pow(Math.max(0, t - 0.55) / 0.45, 2)); sec.push([zz, w / 2 * f, rise, zz - Math.max(0, t - 0.8) * len * 0.12]); }
      for (let i = 0; i < S; i++) { const [z0, w0, h0, k0] = sec[i], [z1, w1, h1, k1] = sec[i + 1]; for (const e of [-1, 1]) { col = [...low, 0]; quadF([e * w0 * 0.80, -0.03, k0], [e * w1 * 0.80, -0.03, k1], [e * w1 * 0.93, h1 * 0.30, z1 * 0.5 + k1 * 0.5], [e * w0 * 0.93, h0 * 0.30, z0 * 0.5 + k0 * 0.5], [e, 0, 0.1]); col = [...topc, 0]; quadF([e * w0 * 0.93, h0 * 0.30, z0 * 0.5 + k0 * 0.5], [e * w1 * 0.93, h1 * 0.30, z1 * 0.5 + k1 * 0.5], [e * w1, h1, z1], [e * w0, h0, z0], [e, 0, 0.1]); }
        col = [...band, 0]; quadF([-w0 * 0.97, h0 * 0.93, z0], [w0 * 0.97, h0 * 0.93, z0], [w1 * 0.97, h1 * 0.93, z1], [-w1 * 0.97, h1 * 0.93, z1], [0, 1, 0]); }
      col = [...topc, 0]; const [zz, ww, hh, kk] = sec[0]; quadF([-ww * 0.8, -0.03, kk], [ww * 0.8, -0.03, kk], [ww, hh, zz], [-ww, hh, zz], [0, 0, -1]); };
    const CT = [[0.20, 0.070, 0.055], [0.055, 0.095, 0.17], [0.080, 0.135, 0.130], [0.30, 0.30, 0.29], [0.21, 0.135, 0.070], [0.11, 0.125, 0.15], [0.070, 0.115, 0.20]];
    const boatAt = (x, z, sp = 0) => { anc = [x, z, sp, -1]; ordF = null; }, lampB = (lx, y, lz, c, sz) => { const [x, z, sp] = anc, g = sp < 0 ? -1 : 1; dot(x + lx * g, y, z + lz * g, c, sz, sp, 0.42, 0); };
    const WHITE = [0.62, 0.64, 0.68];
    const cargo = () => { hull(2.7, 0.42, 0.20, [0.30, 0.05, 0.04], [0.035, 0.05, 0.085], [0.13, 0.10, 0.09]); for (let k = 0; k < 11; k++) for (let i = 0; i < 5; i++) { const n0 = 2 + Math.floor(r() * 3.4); for (let y = 0; y < n0; y++) { col = [...CT[Math.floor(r() * CT.length)], 0]; bx(-0.152 + i * 0.076, 0.19 + y * 0.066, -0.72 + k * 0.176, 0.072, 0.062, 0.166); } }
      col = [0.30, 0.31, 0.33, 2]; bx(0, 0.19, -1.02, 0.37, 0.34, 0.15); col = [0.26, 0.27, 0.29, 0]; bx(0, 0.53, -1.0, 0.44, 0.045, 0.11); col = [0.10, 0.10, 0.11, 0]; bx(0.0, 0.19, -1.19, 0.10, 0.44, 0.09, 0.8, 0.8); rod([0, 0.575, -1.0], [0, 0.80, -1.0], 0.005); rod([0, 0.2, 1.18], [0, 0.42, 1.18], 0.006); lampB(0, 0.82, -1.0, [1, 1, 1], 0.05); lampB(0, 0.44, 1.18, [1, 0.95, 0.8], 0.05); for (const e of [-1, 1]) lampB(e * 0.2, 0.56, -0.92, e > 0 ? [0.2, 1, 0.4] : [1, 0.2, 0.15], 0.035); };
    const ferry = () => { hull(1.05, 0.26, 0.085, [0.05, 0.09, 0.22], [0.60, 0.62, 0.66], [0.25, 0.27, 0.30]); col = [...WHITE, 2]; bx(0, 0.08, -0.05, 0.23, 0.075, 0.80); bx(0, 0.162, -0.08, 0.19, 0.07, 0.62); col = [...WHITE, 0]; bx(0, 0.155, -0.05, 0.25, 0.008, 0.84); bx(0, 0.232, -0.08, 0.21, 0.008, 0.66); col = [...WHITE, 2]; bx(0, 0.24, 0.13, 0.12, 0.055, 0.12); col = [0.05, 0.12, 0.34, 0]; bx(0, 0.24, -0.22, 0.06, 0.10, 0.09, 0.8, 0.8); col = [...WHITE, 0]; rod([0, 0.29, 0.1], [0, 0.42, 0.08], 0.004); lampB(0, 0.43, 0.08, [1, 1, 1], 0.045); lampB(0, 0.13, 0.5, [1, 0.9, 0.7], 0.05); };
    const sail = (up, sc = 1) => { hull(0.30 * sc, 0.085 * sc, 0.032 * sc, [0.05, 0.08, 0.16], WHITE, [0.34, 0.22, 0.13]); col = [...WHITE, 0]; bx(0, 0.03 * sc, -0.01, 0.045 * sc, 0.02 * sc, 0.11 * sc, 0.8, 0.7); col = [0.5, 0.52, 0.56, 0]; rod([0, 0.03, 0.03 * sc], [0, 0.44 * sc, 0.03 * sc], 0.0032); rod([0, 0.075 * sc, 0.03 * sc], [0, 0.075 * sc, -0.12 * sc], 0.0032);
      if (up) { col = [0.80, 0.82, 0.86, 0]; quadF([0.004, 0.085 * sc, 0.025 * sc], [0.016, 0.085 * sc, -0.12 * sc], [0.010, 0.25 * sc, -0.055 * sc], [0.004, 0.43 * sc, 0.025 * sc], [1, 0, 0]); quadF([0.004, 0.05 * sc, 0.145 * sc], [0.014, 0.07 * sc, 0.04 * sc], [0.008, 0.22 * sc, 0.055 * sc], [0.004, 0.38 * sc, 0.035 * sc], [1, 0, 0]); } if (r() < 0.6) lampB(0, 0.46 * sc, 0.03 * sc, [1, 0.96, 0.85], 0.03); };
    const yacht = (sc = 1) => { hull(0.40 * sc, 0.11 * sc, 0.05 * sc, [0.04, 0.05, 0.09], WHITE, [0.45, 0.46, 0.48]); col = [...WHITE, 2]; bx(0, 0.045 * sc, -0.03 * sc, 0.085 * sc, 0.045 * sc, 0.19 * sc, 0.9, 0.8); col = [0.03, 0.04, 0.06, 0]; bx(0, 0.09 * sc, -0.03 * sc, 0.065 * sc, 0.025 * sc, 0.11 * sc, 0.8, 0.6); lampB(0, 0.13 * sc, -0.03 * sc, [1, 0.95, 0.85], 0.032); };
    // Containerhafen rechts: Frachter, drei Verladebrücken, Lagerfläche
    boatAt(2.20, 35.55); cargo();
    const ST = [0.10, 0.20, 0.42]; [34.75, 35.6, 36.45].forEach((z, i) => { anc = [2.74, z, 0, 0]; ordF = (q) => 0.12 + i * 0.05 + q[1] * 0.28; col = [...ST, 0]; const lx = [-0.17, 0.17]; for (const a of lx) for (const b of [-0.13, 0.13]) bx(a, 0.03, b, 0.026, 0.84, 0.026); for (const b of [-0.13, 0.13]) { rod([-0.17, 0.30, b], [0.17, 0.30, b], 0.012); rod([-0.17, 0.30, b], [0.17, 0.84, b], 0.008); } for (const a of lx) rod([a, 0.84, -0.13], [a, 0.84, 0.13], 0.014);
      for (const b of [-0.035, 0.035]) rod([-0.98, 0.87, b], [0.44, 0.87, b], 0.011); for (let k = 0; k < 10; k++) rod([-0.95 + k * 0.15, 0.87, -0.035], [-0.95 + k * 0.15, 0.87, 0.035], 0.005); rod([-0.17, 0.85, 0], [-0.10, 1.20, 0], 0.013); rod([0.17, 0.85, 0], [-0.10, 1.20, 0], 0.010); rod([-0.10, 1.20, 0], [-0.92, 0.88, 0], 0.005); rod([-0.10, 1.20, 0], [-0.5, 0.88, 0], 0.005); rod([-0.10, 1.20, 0], [0.42, 0.88, 0], 0.005);
      col = [...WHITE, 2]; bx(0.26, 0.885, 0, 0.17, 0.075, 0.10); const tr = -0.42 - i * 0.12; col = [0.45, 0.46, 0.48, 0]; bx(tr, 0.82, 0, 0.06, 0.035, 0.07); rod([tr, 0.82, 0], [tr, 0.62 - i * 0.05, 0], 0.003); col = [...CT[i + 1], 0]; bx(tr, 0.555 - i * 0.05, 0, 0.072, 0.062, 0.166);
      dot(2.64, 1.24, z, [1, 0.25, 0.2], 0.05, 0, 0.6, 0.1 + i * 0.27); dot(2.30, 0.83, z, [1, 0.92, 0.75], 0.09, 0, 0.6, 0); dot(2.90, 0.83, z, [1, 0.92, 0.75], 0.08, 0, 0.6, 0); });
    anc = [0, 34, 0, 0]; for (let i = 0; i < 9; i++) for (let k = 0; k < 14; k++) { if (i % 4 === 3 || k % 5 === 4 || r() < 0.12) continue; const X = 3.12 + i * 0.165, z = 34.0 + k * 0.225, n0 = 1 + Math.floor(r() * 3.6), o0 = 0.15 + r() * 0.35; ordF = () => o0; anc = [X, z, 0, 0]; for (let y = 0; y < n0; y++) { col = [...CT[Math.floor(r() * CT.length)], 0]; bx(0, 0.045 + y * 0.066, 0, 0.146, 0.062, 0.196); } }
    [[3.05, 34.4], [3.05, 36.4], [4.45, 34.4], [4.45, 35.6], [4.45, 36.8]].forEach(([X, z]) => { anc = [X, z, 0, 0]; ordF = () => 0.3; col = [0.3, 0.32, 0.36, 0]; rod([0, 0.03, 0], [0, 0.62, 0], 0.008); dot(X, 0.64, z, [1, 0.93, 0.80], 0.16, 0, 0.4, 0); });
    // Jachthafen links: Stege mit Segelbooten und Jachten
    for (let k = 0; k < 5; k++) { const z = 34.05 + k * 0.72; anc = [-2.06, z, 0, 0]; ordF = () => 0.2 + k * 0.03; col = [0.24, 0.17, 0.11, 0]; bx(0, 0.022, 0, 0.92, 0.014, 0.06); for (let i = 0; i < 5; i++) { col = [0.16, 0.12, 0.09, 0]; bx(-0.4 + i * 0.2, -0.05, 0.034, 0.014, 0.10, 0.014); } dot(-1.62, 0.09, z, [1, 0.80, 0.52], 0.06, 0, 0.35, 0); dot(-2.12, 0.09, z, [1, 0.80, 0.52], 0.05, 0, 0.35, 0);
      for (let i = 0; i < 6; i++) for (const e of [-1, 1]) { if (r() < 0.16) continue; boatAt(-2.40 + i * 0.145, z + e * 0.20); r() < 0.68 ? sail(false, 0.8 + r() * 0.35) : yacht(0.7 + r() * 0.25); } }
    // Fahrende Boote (Werte auch für das Kielwasser)
    const MOVE = [[-0.62, 35.6, 0.17, 1.05, ferry], [0.72, 41.5, -0.15, 0.40, () => yacht(1.15)], [0.30, 35.2, 0.085, 0.36, () => sail(true, 1.25)], [-1.14, 41.4, -0.075, 0.34, () => sail(true, 1.15)]]; MOVE.forEach(([x, z, sp, , f]) => { boatAt(x, z, sp); f(); });
    boatAt(1.12, 46.0, -0.08); sail(true, 1.2); boatAt(-0.15, 44.2, 0.07); sail(true, 1.0); boatAt(-2.25, 40.2); ferry(); boatAt(2.24, 40.4); yacht(1.5);
    // Hängebrücke: zwei Pylone, Tragseile, Hänger, Fahrbahn mit Rampen
    { const Z = 38, TS = 1.62, TH = 2.75, dy = (a) => { a = Math.abs(a); return a < 2.75 ? 1.12 + 0.10 * (1 - (a / 2.75) ** 2) : Math.max(0.05, 1.12 - (a - 2.75) * 0.70); }, cy = (a) => { a = Math.abs(a); return a < TS ? 1.40 + (TH - 1.45) * (a / TS) ** 2 : TH - 0.05 - (a - TS) / (2.95 - TS) * (TH - 0.05 - 1.12); }; anc = [0, Z, 0, 0];
      const T = [0.44, 0.47, 0.54]; ordF = (q) => 0.10 + q[1] * 0.14; col = [...T, 0]; for (const e of [-1, 1]) { for (const b of [-1, 1]) bx(e * TS, -0.05, b * 0.155, 0.10, TH + 0.05, 0.075, 0.62, 0.8); bx(e * TS, -0.1, 0, 0.30, 0.17, 0.50, 0.85, 0.9); for (const y of [0.98, 1.72, 2.28, TH - 0.10]) bx(e * TS, y, 0, 0.058, 0.075, 0.27); }
      ordF = (q) => 0.86 - Math.abs(q[0]) * 0.10; const N0 = 78; for (let i = 0; i < N0; i++) { const a = -4.3 + i * 8.6 / N0, b = a + 8.6 / N0, ya = dy(a), yb = dy(b); col = [0.10, 0.11, 0.13, 0]; quadF([a, ya, -0.15], [b, yb, -0.15], [b, yb, 0.15], [a, ya, 0.15], [0, 1, 0]); col = [0.30, 0.33, 0.39, 0]; for (const e of [-1, 1]) { quadF([a, ya - 0.055, e * 0.15], [b, yb - 0.055, e * 0.15], [b, yb + 0.014, e * 0.15], [a, ya + 0.014, e * 0.15], [0, 0, e]); if (Math.abs(a) < 2.8) rod([a, ya - 0.05, e * 0.14], [b, yb - 0.05, -e * 0.14], 0.005); } quadF([a, ya - 0.055, -0.15], [b, yb - 0.055, -0.15], [b, yb - 0.055, 0.15], [a, ya - 0.055, 0.15], [0, -1, 0]); if (Math.abs(a) > 2.75 && i % 4 === 0) { col = [0.26, 0.28, 0.33, 0]; if (ya > 0.2) bx(a, 0, 0, 0.05, ya - 0.05, 0.22); } }
      ordF = (q) => 0.97 - Math.abs(q[0]) * 0.04; col = [0.50, 0.54, 0.62, 0]; const NC = 72; for (const e of [-1, 1]) { for (let i = 0; i < NC; i++) { const a = -2.95 + i * 5.9 / NC, b = a + 5.9 / NC; rod([a, cy(a), e * 0.145], [b, cy(b), e * 0.145], 0.0095); if (i % 2 === 0 && cy(a) - dy(a) > 0.05) rod([a, dy(a), e * 0.145], [a, cy(a), e * 0.145], 0.0030); if (i % 3 === 0) dot(a, cy(a) + 0.015, Z + e * 0.145, [0.80, 0.90, 1], 0.036, 0, 0.93, 0); } }
      for (let i = 0; i < 24; i++) { const a = -4.1 + i * 8.2 / 23; for (const e of [-1, 1]) dot(a, dy(a) + 0.135, Z + e * 0.14, [0.75, 0.60, 0.40], 0.030, 0, 0.9, 0); } // Verkehr: Autos und Busse in beiden Richtungen, vorn weiße, hinten rote Lichter
      const PAINT = [[0.55, 0.57, 0.60], [0.06, 0.07, 0.08], [0.30, 0.32, 0.35], [0.05, 0.09, 0.20], [0.26, 0.05, 0.04], [0.62, 0.62, 0.60]];
      for (let i = 0; i < 40; i++) { const e = i % 2 ? 1 : -1, bus = i % 13 === 5, x0 = -4.2 + (i + r() * 0.7) * 0.21, sp = e * 0.36, lz = -e * 0.065, len = bus ? 0.17 : 0.085; ordF = null; anc = [x0, lz, sp, -2];
        if (bus) { col = [0.60, 0.62, 0.66, 2]; bx(0, 0.006, 0, len, 0.056, 0.042); } else { col = [...PAINT[Math.floor(r() * 6)], 0]; bx(0, 0.006, 0, len, 0.017, 0.038, 0.97, 0.95); col = [0.03, 0.04, 0.055, 0]; bx(-0.006, 0.023, 0, len * 0.56, 0.015, 0.034, 0.68, 0.88); }
        dot(x0 + e * len * 0.52, 0.020, lz, [1, 0.96, 0.88], 0.085, sp, 0.9, 0, 1); dot(x0 - e * len * 0.52, 0.020, lz, [1, 0.10, 0.06], 0.062, sp, 0.9, 0, 1); }
      ordF = null; for (const e of [-1, 1]) for (const b of [-1, 1]) dot(e * TS, TH + 0.05, Z + b * 0.155, [1, 0.26, 0.2], 0.075, 0, 0.6, 0.2); }
    // Bahn: ein Viadukt am rechten Ufer entlang durchs ganze Tal bis in die Stadt (Kennung −3), darauf ein Zug (Kennung −4), dessen Lage uTrain vorgibt
    const railStart = V.length / 14; ordF = null;
    for (let i = -16; i < 65; i++) { const z = i * 0.5; anc = [0, z + 0.25, 0, -3]; col = [0.15, 0.16, 0.18, 0]; bx(0, 0.112, 0, 0.17, 0.022, 0.5); col = [0.46, 0.49, 0.55, 0]; for (const e of [-1, 1]) bx(e * 0.042, 0.134, 0, 0.007, 0.004, 0.5);
      col = [0.11, 0.12, 0.14, 0]; for (const e of [-1, 1]) bx(e * 0.081, 0.134, 0, 0.004, 0.016, 0.5); if (i % 3 === 0) { col = [0.19, 0.20, 0.23, 0]; bx(0, -0.46, 0, 0.07, 0.572, 0.09, 1.6, 1.5); }
      if (i % 2 === 0) { col = [0.14, 0.15, 0.17, 0]; bx(-0.083, 0.134, 0, 0.004, 0.075, 0.004); col = [2.6, 2.1, 1.4, 1]; bx(-0.078, 0.205, 0, 0.016, 0.006, 0.010); } }   // Laternen am Viadukt
    { anc = [0, 32.55, 0, -3]; col = [0.30, 0.32, 0.36, 0]; bx(0, 0.134, 0, 0.13, 0.05, 0.04); col = [2.4, 0.2, 0.12, 1]; bx(0, 0.186, 0, 0.02, 0.012, 0.02);
      for (let k = 0; k < 3; k++) { anc = [0, 31.25 + k * 0.5, 0, -3]; col = [0.22, 0.23, 0.26, 0]; bx(0.17, 0.100, 0, 0.16, 0.046, 0.5); bx(0.17, 0.33, 0, 0.19, 0.012, 0.5, 0.9, 1);                 // Bahnsteig mit Dach
        col = [0.14, 0.15, 0.17, 0]; bx(0.215, 0.146, 0, 0.008, 0.185, 0.008); col = [2.4, 2.1, 1.6, 1]; bx(0.17, 0.324, 0, 0.11, 0.005, 0.32); } }                                   // Prellbock am Ende der Strecke
    { const LEN = 0.46, GAP = 0.018, CARS = 4; for (let k = 0; k <= CARS; k++) { const off = -k * (LEN + GAP), loco = k === 0; anc = [0, off, 0, -4];
        col = [0.07, 0.075, 0.09, 0]; bx(0, 0.139, 0, 0.040, 0.012, LEN * 0.9); for (const e of [-1, 1]) bx(0, 0.137, e * LEN * 0.33, 0.046, 0.010, 0.07);   // Fahrwerk, Drehgestelle
        col = loco ? [0.10, 0.14, 0.26, 0] : [0.50, 0.53, 0.58, 0]; bx(0, 0.150, 0, 0.058, 0.0265, LEN);                               // Wagenkasten unten
        col = loco ? [0.05, 0.06, 0.09, 0] : [0.10, 0.11, 0.13, 3]; bx(0, 6 / 34, loco ? -LEN * 0.12 : 0, 0.058, 1 / 34, loco ? LEN * 0.76 : LEN * 0.96);   // Fensterband (Muster aus dem Schattierer)
        if (!loco) { col = [0.50, 0.53, 0.58, 0]; for (const e of [-1, 1]) bx(0, 6 / 34, e * LEN * 0.49, 0.058, 1 / 34, LEN * 0.02); }
        col = [0.20, 0.21, 0.24, 0]; bx(0, 7 / 34, 0, 0.056, 0.008, LEN, 0.82, 0.995);                                                // Dach
        if (loco) { col = [0.10, 0.14, 0.26, 0]; bx(0, 0.150, LEN * 0.5 + 0.03, 0.054, 0.046, 0.06, 0.8, 0.35);                       // schräge Nase
          col = [0.55, 0.75, 1.0, 1]; bx(0, 0.183, LEN * 0.5 + 0.012, 0.040, 0.012, 0.004);                                           // Frontscheibe, beleuchtet
          col = [3, 2.8, 2.4, 1]; for (const e of [-1, 1]) bx(e * 0.017, 0.157, LEN * 0.5 + 0.058, 0.009, 0.007, 0.004); bx(0, 0.196, LEN * 0.5 + 0.03, 0.008, 0.006, 0.004);   // Spitzenlicht
          col = [0.16, 0.17, 0.19, 0]; rod([0, 0.214, -0.05], [0, 0.236, 0.0], 0.0016); rod([0, 0.236, 0.0], [0, 0.236, 0.06], 0.0016); }   // Stromabnehmer
        if (k === CARS) { col = [2.6, 0.2, 0.12, 1]; for (const e of [-1, 1]) bx(e * 0.018, 0.158, -LEN * 0.5 - 0.002, 0.008, 0.006, 0.004); } } }
    const railN = V.length / 14 - railStart;
    const pa = gl.createVertexArray(); gl.bindVertexArray(pa); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW); [[3, 0], [3, 12], [4, 24], [4, 40]].forEach(([c, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, 56, o); });
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]], p = [], n = [];
    F.forEach((f) => { const u = f[0] ? [0, 1, 0] : [1, 0, 0], w = f[2] ? [0, 1, 0] : [0, 0, 1]; [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]].forEach(([a, d]) => { for (let i = 0; i < 3; i++) p.push((f[i] + u[i] * a + w[i] * d) * 0.5); n.push(...f); }); });
    const a = vao([[new Float32Array(p), 3], [new Float32Array(n), 3]]); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(B), gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
    // Runde Türme: Zylinder mit umlaufender Fassadenkoordinate
    const cp = [], cn = [], cu = [], CS = 28; for (let i = 0; i < CS; i++) { const a = i / CS * Math.PI * 2, b = (i + 1) / CS * Math.PI * 2, A = [Math.cos(a) / 2, Math.sin(a) / 2], C = [Math.cos(b) / 2, Math.sin(b) / 2], u = i / CS - 0.5, v = (i + 1) / CS - 0.5; [[A, -0.5, u], [A, 0.5, u], [C, -0.5, v], [C, -0.5, v], [A, 0.5, u], [C, 0.5, v]].forEach(([q, y, t]) => { cp.push(q[0], y, q[1]); cn.push(q[0] * 2, 0, q[1] * 2); cu.push(t); }); [[A, 1], [[0, 0], 1], [C, 1]].forEach(([q]) => { cp.push(q[0], 0.5, q[1]); cn.push(0, 1, 0); cu.push(0); }); }
    const ca = vao([[new Float32Array(cp), 3], [new Float32Array(cn), 3]]); gl.bindVertexArray(ca); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cu), gl.STATIC_DRAW); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 1, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(BR), gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
    const da = gl.createVertexArray(); gl.bindVertexArray(da); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(D), gl.STATIC_DRAW); [[3, 0], [4, 12], [4, 28]].forEach(([c, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, 44, o); }); gl.bindVertexArray(null);
    return { a, n: p.length / 3, m: B.length / 12, ca, cn: cp.length / 3, cm: BR.length / 12, da, dn: D.length / 11, pa, pn: railStart, rs: railStart, rn: railN, move: MOVE }; })();
  // Wald: Bäume nach Weg sortiert, damit nur der sichtbare Abschnitt gezeichnet wird
  const wood = (() => { let s = 97; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), N = small ? 11000 : 36000, A = []; for (let i = 0; i < N; i++) { const u = r(); A.push([(r() < 0.5 ? -1 : 1) * (2.2 + 13.5 * Math.pow(u, 1.35)), r() * L, 0.15 + r() * r() * 0.20, r()]); } A.sort((a, b) => a[1] - b[1]);
    const S = small ? 5 : 6, R = small ? [0, 0.24, 0.26, 0.6, 1] : [0, 0.235, 0.25, 0.485, 0.5, 0.735, 0.75, 1], p = []; for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < S; i++) { const a = i / S * Math.PI * 2, b = (i + 1) / S * Math.PI * 2, y0 = R[j], y1 = R[j + 1]; p.push(a, y0, 0, a, y1, 0, b, y0, 0, b, y0, 0, a, y1, 0, b, y1, 0); }
    const a = vao([[new Float32Array(p), 3]]), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(A.flat()), gl.STATIC_DRAW); const start = []; let k = 0; for (let z = 0; z <= L; z++) { while (k < N && A[k][1] < z) k++; start.push(k); }
    return { a, ib, n: p.length / 3, draw(z0, z1) { const i0 = start[Math.floor(clamp(z0, 0, L))], i1 = start[Math.ceil(clamp(z1, 0, L))]; if (i1 <= i0) return; gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, i0 * 16); gl.vertexAttribDivisor(1, 1); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.n, i1 - i0); } }; })();

  // ---- Zufallspunkte für Gischt und Funkenschweif ----
  const fauna = (() => { let sd = 5; const rr = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), S = []; for (let i = 0; i < 900 * 4; i++) S.push(rr());
    return { spray: vao([[new Float32Array(S), 4]]) }; })();
  // Einmalige Sequenz „Der Funke“: ein Lichtpunkt fällt aus dem Himmel in den See (T1), steigt als leuchtender Einfall wieder auf (bis T2)
  // und zieht dann flussabwärts voraus – dorthin, wo später die Stadt entsteht (bis T3). Er stößt an, was danach gebaut wird.
  let sea = null, seaT = 0, seaDone = false; const T1 = 1.3, T2 = 3.3, T3 = 6.9;
  const seaStart = (p) => { const F = window.imakioFilm, az = at(Math.min(4, p + (F && F.play ? F.speed * 2.6 * LEAD : 0)), 2) + drift, zI = az + 5.6,   /* im laufenden Film liegt der Einschlag dort, wo die Kamera gleich ist */ I = [xc(zI) + 0.3, 0, zI], S = [I[0] - 7.5, 9.5, zI + 11], ev = [];
    ev.push({ t: T1, x: 0.3, z: zI, s: 5.5, k: 1 }, { t: T1 + 0.8, x: 0.3, z: zI, s: 3.2, k: 4 }, { t: T1 + 1.7, x: 0.3, z: zI, s: 2.2, k: 4 }, { t: T2 + 0.5, x: 0.2, z: zI + 1.6, s: 1.6, k: 0 }, { t: T2 + 1.1, x: 0.1, z: zI + 5.2, s: 1.4, k: 0 });
    const pos = (t) => { if (t < T1) { const k = Math.pow(clamp(t / T1), 1.7); return [mix(S[0], I[0], k), mix(S[1], I[1], k), mix(S[2], I[2], k)]; }
      if (t < T2) { const u = (t - T1) / (T2 - T1), e = 1 - Math.pow(1 - u, 3); return [I[0], 1.3 * e + 0.05 * Math.sin(t * 3.1), I[2]]; }
      const u = clamp((t - T2) / (T3 - T2)), zz = zI + 48 * Math.pow(u, 2.3); return [xc(zz) + 0.3 * (1 - u), 1.3 + 2.6 * u * u, zz]; };
    sea = { ev, pos }; seaT = 0; };

  // ---- Texturen und Zwischenbilder ----
  const tex = (w, h, mip, wrapT) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT || gl.CLAMP_TO_EDGE); return t; };
  const fbo = (t, w, h, depth) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); let d = null;
    if (depth) { d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); } return { f, d }; };
  const bind = (unit, t, loc) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); };
  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
    const tH = tex(TEX, TEX, false, gl.REPEAT), tB = tex(TEX, TEX, true, gl.REPEAT), tD = tex(512, 512, true, gl.REPEAT);
  { gl.bindVertexArray(quad); gl.viewport(0, 0, TEX, TEX); gl.disable(gl.DEPTH_TEST);
    let f = fbo(tH, TEX, TEX); gl.useProgram(P.height.p); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // Schattenlicht steht seitlicher als der Mond, damit die Hänge Tiefe bekommen
    f = fbo(tB, TEX, TEX); gl.useProgram(P.bake.p); bind(0, tH, P.bake.u.uH); gl.uniform3fv(P.bake.u.uL, norm([0.8, 0.52, 0.42])); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    f = fbo(tD, 512, 512); gl.viewport(0, 0, 512, 512); gl.useProgram(P.detail.p); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindTexture(gl.TEXTURE_2D, tD); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, tB); gl.generateMipmap(gl.TEXTURE_2D);
    const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); }

  document.body.prepend(cv);   // die Leinwand gehört der ganzen Seite, nicht nur dem Hero
  let qs = 1, tick = 0, W = 0, H = 0, q0 = small ? 0.85 : 1, R = null;         // q0: Auflösungsfaktor, passt sich der Grafikleistung an
  function size() { const d = Math.min(small ? 1.6 : 1.5, devicePixelRatio || 1) * q0 * qs, w = Math.max(2, Math.round(cv.clientWidth * d)), h = Math.max(2, Math.round(cv.clientHeight * d)); if (w === W && h === H) return; W = cv.width = w; H = cv.height = h;
    if (R) { [R.t, R.m, R.b].forEach((t) => gl.deleteTexture(t)); [R.ft, R.fm, R.fb].forEach((f) => { gl.deleteFramebuffer(f.f); if (f.d) gl.deleteRenderbuffer(f.d); }); gl.deleteRenderbuffer(R.msC); gl.deleteRenderbuffer(R.msD); gl.deleteFramebuffer(R.ms); }
    const mw = w >> 1, mh = h >> 1, bw = Math.max(1, w >> 2), bh = Math.max(1, h >> 2); R = { mw, mh, bw, bh, t: tex(w, h), m: tex(mw, mh), b: tex(bw, bh, true) }; R.ft = fbo(R.t, w, h); R.fm = fbo(R.m, mw, mh, true); R.fb = fbo(R.b, bw, bh);
    const n = Math.min(small ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES)); R.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, R.ms); // Kantenglättung
    R.msC = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, R.msC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, R.msC);
    R.msD = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, R.msD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, R.msD); }

  // ---- Farbwelt aus dem Thema ----
  const LIGHT = ["morgen", "papier", "weiss"]; let acc = [0.03, 0.15, 1], bg = [0, 0, 0], key = "";
  const hex = (v) => { v = (v || "").trim(); if (v[0] !== "#") return null; if (v.length === 4) v = "#" + [...v.slice(1)].map((x) => x + x).join(""); const n = parseInt(v.slice(1, 7), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const colors = () => { const k = body.dataset.theme; if (k === key) return; key = k; const cs = getComputedStyle(body); acc = (hex(cs.getPropertyValue("--acc")) || [0.18, 0.42, 1]).map((x) => Math.pow(x, 2.2)); bg = hex(cs.getPropertyValue("--bg")) || [0.02, 0.02, 0.02]; };
  const wanted = () => "land3d" in body.dataset && !LIGHT.includes(body.dataset.theme);

  // ---- Kamera: Höhe, Blick und Weg je Kapitel ----
  const KEY = [/* Höhe, Neigung, Weg */ [0.95, 0.045, 0], [0.62, 0.05, 7, 0.13], [1.5, -0.03, 16, 0.15], [1.35, -0.02, 27.0, 0.08], [1.05, 0.03, 31.2],
    // Nach dem Hero bleibt der Blick auf der Stadt: die Kamera steigt über die ganze Seite hinweg nur langsam auf und zieht sich zurück, bis zum Sonnenaufgang am Schluss
    [1.2, 0.028, 31.0], [1.45, 0.02, 30.6], [1.8, 0.01, 30.2], [2.2, -0.005, 29.7], [2.7, -0.025, 29.1], [3.4, -0.045, 28.3], [4.2, -0.07, 27.5]];
  // Kamerafahrt ohne Halt: zwischen den Stützpunkten läuft eine durchgehende Kurve (monotone kubische Spline). Sie bremst nur dort,
  // wo die Richtung wirklich wechselt, und schießt nirgends über die Stützwerte hinaus – vorher hielt die Kamera an jedem Kapitel an.
  const TAN = [0, 1, 2, 3].map((i) => { const v = KEY.map((k) => k[i] || 0), n = v.length; return v.map((x, k) => { if (k === 0 || k === n - 1) return 0; const a = x - v[k - 1], b = v[k + 1] - x; return a * b <= 0 ? 0 : 2 * a * b / (a + b); }); });
  const at = (p, i) => { const k = Math.min(KEY.length - 2, Math.max(0, Math.floor(p))), t = clamp(p - k), t2 = t * t, t3 = t2 * t, a = KEY[k][i] || 0, b = KEY[k + 1][i] || 0;
    return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * TAN[i][k] + (-2 * t3 + 3 * t2) * b + (t3 - t2) * TAN[i][k + 1]; };
  // Jahreslauf: Scrollstand → Schneegrenze, Wiese, Laub, Kahlheit, Blüte, Tag, Abendrot, Sonnenstand (Seite, Höhe)
  const YEAR = [[0, -1.2, [0.10, 0.10, 0.075], [0.10, 0.08, 0.06], 1, 0, 0, 0, 0.40, -0.06], [0.45, 0.2, [0.13, 0.13, 0.06], [0.16, 0.16, 0.08], 0.8, 0.2, 0.38, 1, 0.40, 0.045], [1, 3.1, [0.125, 0.180, 0.055], [0.15, 0.27, 0.06], 0.1, 1, 0.86, 0.30, 0.60, 0.26], [1.45, 5.6, [0.100, 0.150, 0.048], [0.12, 0.25, 0.05], 0, 0.3, 1, 0.05, 0.78, 0.60],
    [2.05, 7.4, [0.092, 0.130, 0.044], [0.065, 0.165, 0.032], 0, 0, 1, 0, 0.85, 0.72], [2.45, 5.8, [0.230, 0.155, 0.045], [0.62, 0.235, 0.035], 0, 0, 0.82, 0.70, 0.46, 0.17], [2.72, 4.6, [0.170, 0.110, 0.040], [0.42, 0.14, 0.035], 0.2, 0, 0.30, 1, 0.46, 0.02], [3.05, 3.4, [0.12, 0.09, 0.045], [0.24, 0.11, 0.04], 0.5, 0, 0, 0.4, 0.46, -0.08], [4, 2.6, [0.10, 0.08, 0.05], [0.15, 0.09, 0.05], 0.7, 0, 0, 0, 0.46, -0.1],
    [10.2, 2.6, [0.10, 0.08, 0.05], [0.15, 0.09, 0.05], 0.7, 0, 0, 0, 0.08, -0.1], [11, 2.6, [0.10, 0.08, 0.05], [0.15, 0.09, 0.05], 0.7, 0, 0.42, 0.95, 0.08, 0.055]];
  const year = (p, i) => { let k = 0; while (k < YEAR.length - 2 && p > YEAR[k + 1][0]) k++; const a = YEAR[k], b = YEAR[k + 1], t = sm(p, a[0], b[0]); return Array.isArray(a[i]) ? a[i].map((x, j) => mix(x, b[i][j], t)) : mix(a[i], b[i], t); };
  let time = 0, drift = 0, mx = 0, my = 0, smx = 0, smy = 0, rise = reduce ? 1 : 0, fade = 0, shown = 0;
  addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  const SECS = ["idee", "bauen", "cliplab", "funke", "fragen", "kontakt"].map((id) => document.getElementById(id)).filter(Boolean), storyEl = document.getElementById("story");
  // 0–4: die Geschichte im Hero. Danach zählt jeder Abschnitt eins weiter; maßgeblich ist, welcher Abschnitt in der Bildmitte steht.
  // Im Hero gibt der Film den Stand vor (app.js). Beim Scrollen in die Seite blendet der Stand weich auf den Seitenverlauf über – wer früh scrollt, spult die Fahrt bis zur Stadt vor.
  const progress = () => { const fp = window.imakioFilm ? window.imakioFilm.p : 0; if (!SECS.length) return fp; const s = storyEl.getBoundingClientRect(), mid = innerHeight / 2;
    let a0 = s.bottom - mid, p0 = 4, pg = 4 + SECS.length; for (let i = 0; i < SECS.length; i++) { const q = SECS[i].getBoundingClientRect(), a = q.top + Math.min(q.height / 2, innerHeight * 0.6); if (a >= mid) { pg = p0 + clamp((mid - a0) / Math.max(1, a - a0)); break; } a0 = a; p0 = 5 + i; }
    pg = 4 + (pg - 4) * 7 / SECS.length;   // die Fahrt hinter der Seite reicht immer bis zum Sonnenaufgang (Stand 11), egal wie viele Abschnitte es gibt
    return mix(fp, pg, sm(pg - 4, 0.12, 0.6)); };
  // Die Fahrt läuft im Film gleichmäßig durch (kein Vorauseilen und Warten mehr): der Film dauert rund 15 Sekunden
  // Zeitreise in rund neun Sekunden: die Kamera fährt in einem Zug von den Bergen durchs Tal in die Stadt (sanft an, sanft aus), dabei laufen
  // Jahreszeiten und Tageszeit durch. Ein Zug überholt die Kamera am Anfang, zieht auf dem Viadukt voraus und fährt in die Stadt ein.
  // Die Texte laufen in ihrem eigenen Tempo weiter. Der Funke entfällt (SPARK).
  const LEAD = 1, CAM = 3.0, SPARK = false, warp = (p) => { if (p >= 4) return p; const u = Math.min(1, p / CAM); return 4 * u * u * u * (u * (u * 6 - 15) + 10); };
  const trainZ = (p) => { const q = Math.min(p, 4); return at(q, 2) - 3.4 + 9.6 * sm(q, 0.05, 0.75) - 5.35 * sm(q, 3.0, 4); }, railX = (z) => 1.75;

  function render(p) {
    size(); colors(); const asp = W / H, C = [0, 0, 0]; const z = at(p, 2) + drift; C[2] = z; C[1] = at(p, 0) - smy * 0.35 + Math.sin(time * 0.31) * 0.035; const CZ = 0; C[0] = xc(z) + smx * 0.7 + Math.sin(time * 0.17) * 0.1 + 0.55 * sm(p, 0.3, 1) * (1 - sm(p, 3, 3.8));   // während der Fahrt rückt die Kamera zum Gleis
    const ahead = xc(z + 9) - xc(z), yaw = Math.atan2(ahead, 9) * 0.85 + smx * 0.07 + at(p, 3), pit = at(p, 1) - smy * 0.04 + (asp < 1 ? 0.02 : 0);
    const F = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)], Rr = [Math.cos(yaw), 0, -Math.sin(yaw)], U = [-Math.sin(yaw) * Math.sin(pit), Math.cos(pit), -Math.cos(yaw) * Math.sin(pit)];
    const ty = asp < 1 ? 0.62 : 0.46, tx = ty * asp, n = 0.08, f = 95, d3 = (a) => -(a[0] * C[0] + a[1] * C[1] + a[2] * C[2]);
    const rx = [Rr[0] / tx, U[0] / ty], fz = (f + n) / (f - n), fw = -2 * f * n / (f - n);
    const M = new Float32Array([Rr[0] / tx, U[0] / ty, F[0] * fz, F[0], Rr[1] / tx, U[1] / ty, F[1] * fz, F[1], Rr[2] / tx, U[2] / ty, F[2] * fz, F[2], d3(Rr) / tx, d3(U) / ty, d3(F) * fz + fw, d3(F)]);
    const day = year(p, 6), warm = year(p, 7), SUN = norm([year(p, 8), year(p, 9), 1 - 0.55 * sm(p, 1, 1.5) + 0.55 * sm(p, 2.1, 2.45)]), mk = sm(p, 1.2, 2.2), MOON = norm([mix(0.44, -0.075, mk), mix(0.40, 0.235, mk), 1]), live = sm(p, 3.3, 3.95), build = clamp((p - 2.35) / 1.15), st = window.imakioStory || {}, glow = st.auto || 0;
    const sp = [C[0] + F[0] * 6.2, C[1] + 1.75, C[2] + F[2] * 6.2]; let spk = (0.16 + 0.34 * glow + Math.max(sm(p, 0.35, 1) * (1 - sm(p, 1.35, 2)), 0) * 0.95) * (1 - day * 0.45) * (1 - sm(p, 2.6, 3.2) * 0.8) * (0.94 + 0.06 * Math.sin(time * 2.3)) * rise;
    if (sea && seaT > T1 * 0.55) { const q = sea.pos(seaT), k = sm(seaT, T1 * 0.55, T1 + 0.2) * (1 - sm(seaT, T3 - 0.9, T3 + 0.3)); sp[0] = mix(sp[0], q[0], k); sp[1] = mix(sp[1], Math.max(q[1], 0.35), k); sp[2] = mix(sp[2], q[2], k); spk = mix(spk, 1.5 + 1.2 * Math.exp(-Math.max(0, seaT - T1) * 2.2), k) * rise; }
    const tz = trainZ(p); { const k = sm(p, 0.15, 0.6) * (1 - sm(p, 3.75, 4.05)), hz = tz + 0.9; sp[0] = mix(sp[0], xc(hz) + railX(hz), k); sp[1] = mix(sp[1], 0.42, k); sp[2] = mix(sp[2], hz, k); spk = mix(spk, 1.15 * rise, k * (1 - day * 0.55)); }   // das Licht im Tal reist mit der Lok
    const SNOW = year(p, 1), GRASS = year(p, 2), LEAF = year(p, 3), BARE = year(p, 4), BLOOM = year(p, 5);
    // gemeinsame Werte
    const set = (g, flip) => { gl.useProgram(g.p); const u = g.u; gl.uniform3fv(u.uAcc, acc); gl.uniform3fv(u.uMoon, MOON); gl.uniform3fv(u.uSun, SUN); gl.uniform1f(u.uDawn, day); gl.uniform1f(u.uCz, CZ); gl.uniform1f(u.uAur, 1 + 1.6 * sm(p, 5.3, 6) * (1 - sm(p, 6.4, 7.3))); gl.uniform1f(u.uWarm, warm); gl.uniform1f(u.uTown, build * (1 - day) * 0.55); gl.uniform1f(u.uMR, mix(0.99955, 0.99925, mk)); gl.uniform1f(u.uSnow, SNOW); gl.uniform3fv(u.uGrass, GRASS); gl.uniform3fv(u.uLeaf, LEAF); gl.uniform1f(u.uBare, BARE); gl.uniform1f(u.uBloom, BLOOM); gl.uniform1f(u.uRise, rise); gl.uniform1f(u.uBuild, build); gl.uniform1f(u.uT, time); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uStars, Math.max(0, 1 - day * 1.8) * (1 + 0.9 * sm(p, 6.3, 7) * (1 - sm(p, 7.4, 8.2))));
      gl.uniformMatrix4fv(u.uM, false, M); gl.uniform3fv(u.uC, C); gl.uniform1f(u.uTrain, tz); gl.uniform3fv(u.uSpark, sp); gl.uniform1f(u.uSp, spk); gl.uniform1f(u.uFlip, flip); gl.uniform1f(u.uClip, flip < 0 ? 1 : 0); };
    const scene = (flip) => {
      set(P.land, flip); bind(0, tH, P.land.u.uH); bind(1, tB, P.land.u.uB); bind(2, tD, P.land.u.uD); gl.uniform1f(P.land.u.uRise, rise); gl.uniform1f(P.land.u.uBuild, build); const k0 = Math.floor(z / L);
      for (let k = k0; k <= k0 + 1; k++) { if (k * L - z > 78) continue; const g = flip > 0 && k === k0 ? hi : lo; gl.uniform1f(P.land.u.uZ, k * L); gl.bindVertexArray(g.a); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); }
      if (rise > 0.98) { set(P.tree, flip); bind(0, tH, P.tree.u.uH); bind(1, tB, P.tree.u.uB); const far = flip < 0 ? 13 : 32; for (let k = k0; k <= k0 + 1; k++) { gl.uniform1f(P.tree.u.uZ, k * L); wood.draw(z - 1 - k * L, z + far - k * L); } }
      if (build > 0 || rise > 0.98) { set(P.prop, flip); gl.bindVertexArray(city.pa); if (build > 0) gl.drawArrays(gl.TRIANGLES, 0, city.pn); if (rise > 0.98) gl.drawArrays(gl.TRIANGLES, city.rs, city.rn); }
      if (build > 0) { set(P.box, flip); gl.uniform1f(P.box.u.uBuild, build); gl.uniform1f(P.box.u.uLive, live); gl.bindVertexArray(city.a); gl.vertexAttrib1f(5, -9); gl.drawArraysInstanced(gl.TRIANGLES, 0, city.n, city.m); gl.bindVertexArray(city.ca); gl.drawArraysInstanced(gl.TRIANGLES, 0, city.cn, city.cm); }
      set(P.sky, flip); gl.uniform3fv(P.sky.u.uR, Rr); gl.uniform3fv(P.sky.u.uU, U); gl.uniform3fv(P.sky.u.uF, F); gl.uniform2f(P.sky.u.uTan, tx, ty); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (build > 0) { set(P.dots, flip); gl.uniform1f(P.dots.u.uBuild, build); gl.uniform1f(P.dots.u.uPx, (flip < 0 ? R.mh : H) / (2 * ty) * 2); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.bindVertexArray(city.da); gl.drawArrays(gl.POINTS, 0, city.dn); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(quad); } };
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.fm.f); gl.viewport(0, 0, R.mw, R.mh); gl.clear(gl.DEPTH_BUFFER_BIT); scene(-1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.ms); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); scene(1);
    set(P.water, 1); bind(0, R.m, P.water.u.uX); gl.uniform2f(P.water.u.uRes, W, H);
    { const sp = new Float32Array(24); if (sea) sea.ev.filter((e) => seaT >= e.t && seaT < e.t + 4.5 && e.k !== 2).slice(-6).forEach((e, i) => sp.set([xc(e.z) + e.x, e.z, seaT - e.t, e.s], i * 4)); gl.uniform4fv(P.water.u["uSpl[0]"], sp); } gl.uniform1f(P.water.u.uWk, sm(build, 0.3, 0.55));
    if (build > 0) { const w4 = []; city.move.forEach(([x, z0, s0, len]) => { const zz = 33.4 + (((z0 - 33.4 + time * s0) % 15.6) + 15.6) % 15.6; w4.push(xc(zz) + x, zz + CZ, s0, len); }); gl.uniform4fv(P.water.u["uBoat[0]"], new Float32Array(w4)); } gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (sea) { const g = P.spray, u = g.u, lt = mix(0.30, 0.66, day); gl.useProgram(g.p); gl.uniformMatrix4fv(u.uM, false, M); gl.uniform1f(u.uPx, H / ty); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(fauna.spray);
            const glowc = [0.62 + 0.38 * acc[0], 0.80 + 0.2 * acc[1], 1.0];
      sea.ev.forEach((e) => { const age = seaT - e.t; if (age < 0 || age > 4) return; const lit = Math.exp(-age * 1.1);
        const c0 = (a) => gl.uniform4f(u.uCol, mix(0.80 * lt, glowc[0], lit), mix(0.87 * lt, glowc[1], lit), mix(0.95 * lt, glowc[2], lit), a);
        const shot = (n, spread, up, size, life, grav, alpha) => { gl.uniform4f(u.uE, xc(e.z) + e.x, e.z, seaT - e.t, e.s); gl.uniform4f(u.uK, spread, up, size, life); gl.uniform1f(u.uG, grav); c0(alpha); gl.drawArrays(gl.POINTS, 0, n); };
        if (e.k === 1) { shot(900, 0.85, 1.7, 0.012, 2.4, 1.25, 0.42); shot(500, 0.35, 2.3, 0.011, 2.6, 1.25, 0.40); shot(260, 0.6, 0.6, 0.10, 2.8, 0.5, 0.035); }   // Einschlag: Krone, Säule, Nebel
        else if (e.k === 0) { shot(160, 0.22, 0.36, 0.008, 1.0, 1.3, 0.34); shot(40, 0.14, 0.2, 0.05, 1.2, 0.5, 0.04); } });                                      // der Funke streift das Wasser
      // der Funke selbst: Kern, Schein und Schweif
      { const c = P.comet, v = c.u, A = sea.pos(seaT), fl = seaT < T1 || seaT > T2, B = fl ? sea.pos(Math.max(0, seaT - (seaT < T1 ? 0.26 : 0.7))) : [A[0], Math.max(0, A[1] - 0.55), A[2]];
        const k = Math.min(1, seaT / 0.35) * (1 - sm(seaT, T3 - 0.7, T3 + 0.25)), hit = Math.exp(-Math.max(0, seaT - T1) * 3.2) * (seaT > T1 ? 1 : 0);
        if (k > 0.002) { gl.useProgram(c.p); gl.uniformMatrix4fv(v.uM, false, M); gl.uniform1f(v.uPx, H / ty); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform3fv(v.uA, A); gl.uniform3f(v.uCol, glowc[0], glowc[1], glowc[2]);
          gl.uniform3fv(v.uB, B); gl.uniform4f(v.uK, 0.16, 0.05, 0.25, 0.20 * k); gl.drawArrays(gl.POINTS, 0, 420);                 // Schweif
          gl.uniform3fv(v.uB, A); gl.uniform4f(v.uK, 1.25 + 1.6 * hit, 0, 1, (0.085 + 0.12 * hit) * k); gl.drawArrays(gl.POINTS, 0, 16);   // Schein
          gl.uniform4f(v.uK, 0.20, 0, 1, 0.30 * k); gl.uniform3f(v.uCol, 1, 1, 1); gl.drawArrays(gl.POINTS, 0, 12); } }               // Kern
      gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(quad); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.ft.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.ft.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.fb.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, R.bw, R.bh, gl.COLOR_BUFFER_BIT, gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D, R.b); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.useProgram(P.post.p); bind(0, R.t, P.post.u.uX); bind(1, R.b, P.post.u.uY); gl.uniform1f(P.post.u.uFade, fade); { const deep = sm(p, 4.02, 4.4), end = sm(p, 10.3, 11); gl.uniform1f(P.post.u.uSoft, deep * mix(0.8, 0.3, end)); gl.uniform1f(P.post.u.uDim, deep * mix(0.5, 0.2, end)); } gl.uniform1f(P.post.u.uGrade, mix(1 - 0.22 * build, mix(0.07, 0.5, sm(p, 10.2, 11)), sm(year(p, 6), 0, 0.5))); gl.uniform1f(P.post.u.uTime, time); gl.uniform3fv(P.post.u.uBg, bg); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // Schnittstelle für Tests: einzelnes Bild an fester Stelle rendern
  if (force) window.imakioScape = { prog: progress, shot(p, t = 12, st) { qs = p > 4.5 ? 0.62 : 1; this.hold = true; time = t; rise = fade = 1; drift = 0; if (st === undefined) sea = null; else { seaStart(this.at === undefined ? p : this.at); seaT = st; } body.classList.add("scape"); render(p); }, hold: false };

  // ---- Abschnittsübergänge: feine Bergsilhouette statt Trennlinie (jede Linie ist anders, aber fest) ----
  SECS.forEach((sec, n) => { let sd = 31 + n * 977; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); let pts = [[0, 30], [1200, 30]];
    for (let it = 0, amp = 22; it < 6; it++, amp *= 0.55) { const nx = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; nx.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - Math.abs(rnd() - 0.3) * amp * (it < 2 ? 1 : rnd() * 1.4)], b); } pts = nx; }
    const d = pts.map((q, i) => (i ? "L" : "M") + q[0].toFixed(1) + " " + clamp(q[1], 2, 38).toFixed(1)).join(" "), el = document.createElement("div"); el.className = "ridge"; el.setAttribute("aria-hidden", "true");
    el.innerHTML = `<svg viewBox="0 0 1200 40" preserveAspectRatio="none"><path class="rf" d="${d} L1200 40 L0 40 Z"/><path class="rl" d="${d}"/></svg>`; sec.prepend(el); });

  // ---- Lauf: nur solange der Hero zu sehen ist; Auflösung folgt der gemessenen Rechenzeit ----
  let vis = true, last = 0, frames = 0, still = -1, lost = false;
  new IntersectionObserver((es) => { vis = es[0].isIntersecting; }).observe(stage);
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; body.classList.remove("scape"); });
  const px = new Uint8Array(4);
  function loop(now) {
    if (lost) return; requestAnimationFrame(loop); if (window.imakioScape && window.imakioScape.hold) return;
    const on = wanted(); body.classList.toggle("scape", on); if (!on || document.hidden) { last = 0; return; }
    const deep = shown > 4.5; qs = deep ? 0.62 : 1; if (deep && ++tick % (small ? 3 : 2)) return;   // hinter Inhalten: geringere Schärfe, jedes zweite (Handy: dritte) Bild
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
    if (reduce) { const p = Math.round(progress() * 40) / 40, k = p + "|" + key + "|" + cv.clientWidth + "x" + cv.clientHeight + "|" + body.dataset.theme; if (k === still) return; still = k; fade = rise = 1; time = 12; render(warp(p)); return; }
    time += dt * 0.62; { const pr = progress(); shown += (pr - shown) * Math.min(1, dt * (pr > 4 || shown > 4.02 ? 0.7 : 3.2)); }   // hinter den Inhalten folgt der Hintergrund dem Scrollen nur träge smx += (mx - smx) * Math.min(1, dt * 1.6); smy += (my - smy) * Math.min(1, dt * 1.6);
    fade = Math.min(1, fade + dt / 1.1); const r0 = Math.min(1, time / 2.9); rise = 1 - Math.pow(1 - r0, 3);
    drift = 7 * (1 - Math.exp(-time * 0.009)) * (1 - sm(shown, 1.0, 2.6));   // langsames Gleiten, das vor der Stadt ausläuft
    if (!sea && shown < 0.08) seaDone = false;                                                                   // zurück am Anfang: die Szene ist wieder scharf
    if (SPARK && !sea && !seaDone && warp(shown) > 0.45 && shown < 1.6 && rise > 0.98) { seaDone = true; seaStart(warp(shown)); }   // einmal je Durchlauf, sobald der See im Frühling erreicht ist: der Funke fällt
    if (sea && (seaT += dt * 1.25) > T3 + 1.2) sea = null; body.classList.toggle("sea", !!sea && seaT < T3 - 0.6);
    const probe = ++frames === 12 || frames === 24 || frames % 240 === 0, t0 = probe ? performance.now() : 0;
    if (probe) gl.finish();
    render(warp(shown)); if (!probe) return;
    // Echte Rechenzeit eines Bildes messen (nicht die Bildrate: verborgene oder gedrosselte Fenster sähen sonst wie schwache Grafik aus)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const ms = performance.now() - t0; if (frames === 12) return;
    if (ms > 10 && q0 > 0.45) { q0 = Math.max(0.45, q0 * (ms > 24 ? 0.65 : 0.82)); frames = 12; }   // Ziel: unter 10 ms je Bild, damit die Fahrt auch auf schwächerer Grafik flüssig bleibt
    else if (ms > 60 && !force) { lost = true; body.classList.remove("scape"); }     // selbst klein gerechnet zu langsam: Landschaft aus
  }
  requestAnimationFrame(loop);
})();
