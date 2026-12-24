// imakio – 3D-Landschaft im Hero (WebGL2, ohne Bibliothek). Eine Kamerafahrt von der Nacht in den Morgen, gesteuert vom Scrollen:
// 0 Traum: Bergsee im Mondlicht → 1 Funke: ein Licht über dem Wasser erhellt das Tal → 2 Welt: Aufstieg über die Gipfel
// → 3 Bauen: Bausteine stapeln sich im See zur Stadt → 4 Live: Sonnenaufgang, die Fenster leuchten.
// Gelände, Normalen, Schatten: einmalig auf der Grafikkarte berechnet. Die Lichtpunkte (app.js) liegen als eigene Leinwand darüber.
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
uniform vec3 uAcc,uMoon,uSun; uniform float uDawn,uT,uStars;
vec3 haze(vec3 d){ float y=max(d.y,0.0);
  vec3 n=mix(vec3(.016,.024,.044)+uAcc*.022, vec3(.0016,.0026,.0065), 1.0-exp(-y*4.6));
  n+=(uAcc*.034+vec3(.010,.016,.028))*exp(-y*10.0)*(.35+.65*max(d.z,0.0));
  float m=max(dot(d,uMoon),0.0); n+=vec3(.30,.40,.62)*(pow(m,30.0)*.13+pow(m,6.0)*.028);
  float s=max(dot(d,uSun),0.0);
  vec3 g=mix(vec3(.105,.155,.285), vec3(.010,.026,.080), 1.0-exp(-y*4.6));
  g+=vec3(.92,.90,.90)*(pow(s,14.0)*.15+pow(s,90.0)*.30); g*=.55+.45*max(d.z,0.0);
  return mix(n,g,uDawn); }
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
float H(float s,float z){ float x=s+xc(z), d=abs(s); float e=mount(vec2(x,z)); float bay=vn(vec2(s*.5+40.,z*.33))*1.5;
  float k=smoothstep(2.4+bay,17.+bay,d); float big=vn(vec2(x*.085+3.,z*.085+8.)); float hh=e*(1.0+k*(4.6+7.*big))*smoothstep(1.7+bay,6.4+bay,d); hh+=k*k*1.0; return min(hh,13.5)-.42*(1.-smoothstep(1.7+bay,3.6+bay,d)); }
void main(){ float s=(v.x*2.-1.)*HALF, z=v.y*L; float w=smoothstep(.7,1.,v.y); float h=H(s,z); if(w>0.) h=mix(h,H(s,z-L),w);
  float q=floor(clamp((h+2.)/(MAXH+2.),0.,1.)*65535.+.5); float hi=floor(q/256.); o=vec4(hi/255.,(q-hi*256.)/255.,0.,1.); }`),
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
        COMMON + NOISE + SKY + `in vec3 d; uniform float uFlip,uTime; out vec4 o;
void main(){ vec3 r=normalize(d); r.y*=uFlip; vec3 c=haze(r); float y=r.y;
  vec3 a=abs(r); vec2 g=(a.z>a.x&&a.z>a.y)?r.xy/a.z:(a.x>a.y?r.zy/a.x+7.:r.xz/a.y+13.); g*=95.; ivec2 ip=ivec2(floor(g)); float n=h21(ip);
  if(n>.93){ vec2 q=fract(g)-.5-(vec2(h21(ip+91),h21(ip+37))-.5)*.6; float b=(n-.93)/.07; c+=vec3(.80,.88,1.)*smoothstep(.16+b*.1,0.,length(q))*b*b*(.65+.35*sin(uTime*(1.+b*2.)+n*90.))*uStars*smoothstep(.0,.25,y)*1.1; }
  float az=atan(r.x,r.z); 
  float w1=vn(vec2(az*2.2+uTime*.02,uTime*.05)), band=.30+.20*w1; float ray=.45+.55*vn(vec2(az*26.+w1*7.,uTime*.22)); float cur=smoothstep(band-.09,band+.05,y)*exp(-max(y-band,0.)*7.);
  float w2=vn(vec2(az*3.1+9.-uTime*.016,uTime*.04+5.)), b2=.20+.24*w2; float cu2=smoothstep(b2-.07,b2+.05,y)*exp(-max(y-b2,0.)*8.)*(.4+.6*vn(vec2(az*34.+w2*5.,uTime*.18+3.)));
  float env=smoothstep(.25,.7,vn(vec2(az*1.5+uTime*.012,3.)));
  c+=(mix(uAcc,vec3(.55,.75,1.),.35)*cur*ray*.16*env+uAcc*cu2*.10)*(1.-uDawn);
  float cl=vn(vec2(az*3.,y*16.)+vec2(uTime*.008,0.))*.6+vn(vec2(az*7.,y*34.)-vec2(uTime*.012,0.))*.4; c+=mix(vec3(.05,.08,.15),vec3(.30,.32,.38),uDawn)*smoothstep(.52,.85,cl)*exp(-pow((y-.13)*8.,2.))*(.35+.35*uDawn);
  float m=dot(r,uMoon); float disc=smoothstep(.99955,.99968,m); vec2 mp=(r-uMoon).xy*60.; c+=vec3(.86,.92,1.)*(disc*(.78-.30*vn(mp*2.2+3.)-.12*vn(mp*6.))+pow(max(m,0.),900.)*.22)*(1.-uDawn);
  float s=dot(r,uSun); c+=vec3(1.,.95,.88)*(smoothstep(.99955,.9998,s)*1.0+pow(max(s,0.),700.)*.45)*uDawn;
  o=vec4(c,1.); }`),
      land: prog(COMMON + `layout(location=0) in vec2 aP; uniform sampler2D uH; uniform mat4 uM; uniform float uZ,uRise,uFlip; out vec3 w; out vec2 uv;
float hs(vec2 p){ ivec2 t=textureSize(uH,0); p=p*vec2(t)-.5; vec2 i=floor(p),f=p-i; ivec2 q=ivec2(i);
  #define T(a,b) unpackH(texelFetch(uH,ivec2(clamp(q.x+a,0,t.x-1),(q.y+b+t.y)%t.y),0))
  return mix(mix(T(0,0),T(1,0),f.x),mix(T(0,1),T(1,1),f.x),f.y); }
void main(){ uv=vec2(aP.x*.5+.5,aP.y); float z=aP.y*L, h=hs(uv); float r=clamp(uRise*1.6-abs(aP.x)*.6,0.,1.); r=r*r*(3.-2.*r); h=h>0.?h*r-(1.-r)*.3:h; w=vec3(aP.x*HALF+xc(z),h*uFlip,z+uZ); gl_Position=uM*vec4(w,1.); }`,
        COMMON + NOISE + SKY + `in vec3 w; in vec2 uv; uniform sampler2D uB; uniform vec3 uC,uSpark; uniform float uSp,uFlip,uClip; out vec4 o;
void main(){ vec3 p=vec3(w.x,w.y*uFlip,w.z); if(uClip>.5&&p.y<-.02) discard; vec4 b=texture(uB,uv); vec2 xz=b.xy*2.-1.; vec3 n=normalize(vec3(xz.x,sqrt(max(.02,1.-dot(xz,xz))),xz.y));
  vec3 cam=vec3(uC.x,uC.y,uC.z); vec3 v=vec3(p.x,p.y,p.z)-cam; float dist=length(v); v/=dist;
  float fine=vn(p.xz*9.)*.6+vn(p.xz*23.+p.y*9.)*.4; float near=smoothstep(30.,4.,dist); vec3 t1=nd(vec2(p.x+p.y*.7,p.z-p.y*.7)*7.), t2=nd(vec2(p.z+p.y*1.1,p.x+p.y*.9)*19.); n=normalize(n+vec3(t1.y*.30+t2.y*.20*near,0.,t1.z*.30+t2.z*.20*near)*near*.85);
  float snow=smoothstep(.50,.74,n.y+(fine-.5)*.22)*smoothstep(.7,2.6,p.y+fine*1.1);
  vec3 rock=mix(vec3(.050,.056,.072),vec3(.125,.135,.165),fine)*(.75+.25*vn(vec2(p.y*7.+p.x*.4,p.z*.35))); vec3 alb=mix(rock,vec3(.74,.80,.92),snow);
  float shore=smoothstep(.16,.0,p.y); alb*=1.-.55*shore;
  float ml=max(dot(n,uMoon),0.)*b.z; vec3 amb=mix(vec3(.020,.028,.050)+uAcc*.012,vec3(.075,.10,.17),uDawn)*(.35+.65*n.y)*b.w;
  vec3 c=alb*(amb*1.5+vec3(.72,.82,1.0)*ml*1.55*(1.-uDawn));
  float sl=max(dot(n,uSun)*.8+.2,0.); c+=alb*vec3(.85,.80,.76)*sl*smoothstep(.0,4.5,p.y)*uDawn*.62*(.5+.5*b.w);
  float rim=pow(1.-max(dot(n,-v),0.),4.); c+=mix(uAcc*.10+vec3(.03,.05,.09),vec3(.26,.27,.31),uDawn)*rim*b.w*(.25+.75*snow);
  vec3 q=uSpark-p; float dq=dot(q,q); c+=(alb+.015)*mix(uAcc*1.7,vec3(.75,.86,1.),.45)*max(dot(n,normalize(q))*.8+.2,0.)*uSp*9./(1.8+dq)*b.w;
  vec3 hz=haze(normalize(vec3(v.x,max(v.y,.015),v.z))); float f=1.-exp(-pow(dist*.024,1.7)); float mist=exp(-max(p.y,0.)*1.25)*(1.-exp(-dist*.075))*(.35+.65*vn(p.xz*.32+vec2(uT*.05,uT*.03)));
  c=mix(c,hz*1.05,clamp(f,0.,1.)); c=mix(c,hz*1.35+uAcc*.006,clamp(mist*.62,0.,1.)); o=vec4(c,1.); }`),
      box: prog(COMMON + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aQ; layout(location=2) in vec4 aR; uniform mat4 uM; uniform float uBuild,uFlip,uZ,uTime; out vec3 w,l,n; out float id,on;
// aP Ecke, aQ Mitte(x relativ zum Tal, y, z)+Größe, aR Normale + Reihenfolge
void main(){ float k=clamp(uBuild*1.55-aR.w*.55,0.,1.); k=clamp((uBuild*1.35-aR.w)/.35,0.,1.); float e=1.-pow(1.-k,3.); float z=aQ.z+uZ; vec3 c=vec3(aQ.x+xc(z),aQ.y+(1.-e)*3.6,z); float a=(1.-e)*2.2; float s=aQ.w*smoothstep(0.,.25,k);
  mat2 r=mat2(cos(a),-sin(a),sin(a),cos(a)); vec3 q=aP; q.xz=r*q.xz; vec3 m=aR.xyz; m.xz=r*m.xz; l=aP; n=m; id=fract(aR.w*91.7+aQ.y*3.1); on=smoothstep(.75,1.,k); w=c+q*s; vec3 g=w; g.y*=uFlip; if(k<=0.) g=vec3(0.,-99.,0.); gl_Position=uM*vec4(g,1.); }`,
        COMMON + NOISE + SKY + `in vec3 w,l,n; in float id,on; uniform vec3 uC,uSpark; uniform float uClip,uLive,uSp,uTime; out vec4 o;
void main(){ if(uClip>.5&&w.y<0.) discard; vec3 N=normalize(n), v=w-uC; float dist=length(v); v/=dist; vec3 A=abs(l); 
  vec2 f=A.x>.499?l.zy:(A.y>.499?l.xz:l.xy); vec2 af=abs(f); float ed=max(af.x,af.y); float px=fwidth(ed)+.001; float edge=smoothstep(.478-px,.478+px,ed);
  vec3 c=vec3(.020,.026,.042)*(1.+max(dot(N,uMoon),0.)*3.)+haze(reflect(v,N))*mix(.35,.55,uDawn)*(.25+.75*pow(1.-max(dot(N,-v),0.),2.));
  c+=vec3(.9,.8,.7)*max(dot(N,uSun),0.)*.10*uDawn;
  c+=edge*mix(vec3(.26,.32,.44),uAcc+.12,.35)*(.45+.35*on);
  if(A.y<.499){ vec2 g=(f+.5)*vec2(4.,3.); vec2 ig=floor(g), fg=abs(fract(g)-.5); float win=smoothstep(.34,.28,max(fg.x*1.1,fg.y*.95)); float r=h21(ivec2(ig)+ivec2(int(id*9000.),int(l.x*4.+l.z*7.+9.)*13));
    float lit=step(1.-.12-.42*uLive,r)*on; vec3 wc=r>.9?vec3(1.,.93,.82):mix(uAcc*1.3+.12,vec3(.82,.90,1.),fract(r*7.3)); c=mix(c,vec3(.012,.018,.032)+haze(reflect(v,N))*.4,win*.8*(1.-edge)); c+=wc*win*lit*(.42+.34*uLive)*(.8+.2*sin(uTime*.7+r*60.)); }
  vec3 q=uSpark-w; c+=uAcc*uSp*max(dot(N,normalize(q)),0.)*2./(1.+dot(q,q));
  vec3 hz=haze(normalize(vec3(v.x,max(v.y,.015),v.z))); c=mix(c,hz,1.-exp(-pow(dist*.024,1.7))); c=mix(c,hz*1.15,exp(-w.y*2.2)*(1.-exp(-dist*.06))*.5); o=vec4(c,1.); }`),
      water: prog(COMMON + `layout(location=0) in vec2 aP; uniform mat4 uM; uniform vec3 uC; out vec3 w; void main(){ w=vec3(uC.x+aP.x*60.,0.,uC.z+30.+aP.y*62.); gl_Position=uM*vec4(w,1.); }`,
        COMMON + NOISE + SKY + `in vec3 w; uniform vec3 uC,uSpark; uniform vec2 uRes; uniform float uSp,uTime; uniform sampler2D uX; out vec4 o;
void main(){ vec3 v=w-uC; float dist=length(v); v/=dist; vec2 p=w.xz; float t=uTime; float fd=1./(1.+dist*.10);
  vec3 a=nd(p*vec2(1.5,3.4)+vec2(t*.10,t*.34)), b=nd(p*vec2(4.6,9.)+vec2(-t*.22,t*.5)), e=nd(p*vec2(11.,21.)-vec2(t*.3,t*.7)); vec2 g=(a.yz*.05+b.yz*.035+e.yz*.02*fd); float calm=.35+.65*vn(p*.22+t*.02);
  vec3 N=normalize(vec3(-g.x*.55*calm,1.,-g.y*.9*calm)); vec2 s=gl_FragCoord.xy/uRes; s+=vec2(N.x*.16,N.z*.30)*(.35+.65*fd)*.55; s=clamp(s,.002,.998);
  vec3 r=texture(uX,s).rgb; r=r*.6+texture(uX,s+vec2(0.,.006)).rgb*.2+texture(uX,s-vec2(0.,.006)).rgb*.2;
  float F=.05+.95*pow(1.-max(dot(N,-v),0.),4.); vec3 deep=mix(vec3(.003,.007,.018)+uAcc*.010,vec3(.03,.06,.12),uDawn); vec3 c=mix(deep,r,clamp(F*.85+.22,0.,1.));
  vec3 R=reflect(v,normalize(vec3(-g.x*2.2,1.,-g.y*2.2))); c+=vec3(.75,.86,1.05)*(pow(max(dot(R,uMoon),0.),260.)*.9+pow(max(dot(R,uMoon),0.),40.)*.05)*(1.-uDawn); c+=vec3(1.,.90,.78)*(pow(max(dot(R,uSun),0.),220.)*.55+pow(max(dot(R,uSun),0.),24.)*.05)*uDawn;
  vec3 q=uSpark-w; vec3 lq=normalize(q); c+=mix(uAcc*1.6,vec3(.8,.9,1.),.5)*uSp*(pow(max(dot(R,lq),0.),90.)*1.0+.5/(3.+dot(q,q)));
  vec3 hz=haze(normalize(vec3(v.x,.015,v.z))); float mist=(1.-exp(-dist*.055))*(.25+.75*vn(p*.32+vec2(uT*.05,uT*.03))); c=mix(c,hz*1.2,clamp(mist*.62,0.,1.)); c=mix(c,hz*1.05,1.-exp(-pow(dist*.024,1.7))); o=vec4(c,1.); }`),
      post: prog(FULL, COMMON + NOISE + `in vec2 v; out vec4 o; uniform sampler2D uX,uY; uniform float uFade,uTime; uniform vec3 uBg; uniform vec2 uRes;
void main(){ vec3 c=texture(uX,v).rgb; vec3 g=textureLod(uY,v,2.5).rgb*.5+textureLod(uY,v,4.5).rgb*.5; c+=max(g-.10,0.)*.55; c=pow(max(c,0.),vec3(.4545)); c=mix(c,c*c*(3.-2.*c),.62); c=max(c-.022,0.)*1.05; 
  vec2 q=v-.5; c*=1.-dot(q,q)*.75; c=mix(uBg,c,uFade); c=mix(uBg,c,smoothstep(0.,.20,v.y)); c+=(h21(ivec2(gl_FragCoord.xy)+int(uTime*30.)*7)-.5)/110.; o=vec4(c,1.); }`)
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
  // Stadt aus Bausteinen: Türme links und rechts der Wasserstraße, die Mitte bleibt frei für die Überschrift
  const city = (() => { let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), B = [], S = 0.46;
    const used = new Set(); for (let t = 0; t < 400 && used.size < 64; t++) { const side = r() < 0.5 ? -1 : 1, gz = Math.round((4.4 + r() * 11) / S), gx = Math.round((Math.max(1.9, gz * S * 0.31) + Math.pow(r(), 1.4) * 2.0) / S), key = side + "," + gx + "," + gz; if (used.has(key)) continue; used.add(key);
      const far = (gz * S - 4.6) / 11, hgt = 1 + Math.floor(r() * (2.2 + far * 6.5)), start = r() * 0.5; for (let y = 0; y < hgt; y++) B.push([side * gx * S, (y + 0.42) * S, gz * S, Math.min(1, start + y * 0.09 + far * 0.08)]); }
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], p = [], c = [], n = [];
    B.forEach((b) => F.forEach((f) => { const u = f[0] ? [0, 1, 0] : [1, 0, 0], w = f[2] ? [0, 1, 0] : [0, 0, 1]; [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]].forEach(([a, d]) => { for (let i = 0; i < 3; i++) p.push((f[i] + u[i] * a + w[i] * d) * 0.5); c.push(b[0], b[1], b[2], S * 0.985); n.push(f[0], f[1], f[2], b[3]); }); }));
    return { a: vao([[new Float32Array(p), 3], [new Float32Array(c), 4], [new Float32Array(n), 4]]), n: p.length / 3 }; })();

  // ---- Texturen und Zwischenbilder ----
  const tex = (w, h, mip, wrapT) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT || gl.CLAMP_TO_EDGE); return t; };
  const fbo = (t, w, h, depth) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); let d = null;
    if (depth) { d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); } return { f, d }; };
  const bind = (unit, t, loc) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); };
  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const MOON = norm([0.44, 0.40, 0.95]), SUN = norm([-0.05, 0.075, 1]);
  const tH = tex(TEX, TEX, false, gl.REPEAT), tB = tex(TEX, TEX, true, gl.REPEAT);
  { gl.bindVertexArray(quad); gl.viewport(0, 0, TEX, TEX); gl.disable(gl.DEPTH_TEST);
    let f = fbo(tH, TEX, TEX); gl.useProgram(P.height.p); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // Schattenlicht steht seitlicher als der Mond, damit die Hänge Tiefe bekommen
    f = fbo(tB, TEX, TEX); gl.useProgram(P.bake.p); bind(0, tH, P.bake.u.uH); gl.uniform3fv(P.bake.u.uL, norm([0.8, 0.52, 0.42])); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindTexture(gl.TEXTURE_2D, tB); gl.generateMipmap(gl.TEXTURE_2D);
    const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); }

  let W = 0, H = 0, q0 = small ? 0.85 : 1, R = null;         // q0: Auflösungsfaktor, passt sich der Grafikleistung an
  function size() { const d = Math.min(small ? 1.6 : 1.5, devicePixelRatio || 1) * q0, w = Math.max(2, Math.round(cv.clientWidth * d)), h = Math.max(2, Math.round(cv.clientHeight * d)); if (w === W && h === H) return; W = cv.width = w; H = cv.height = h;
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
  const KEY = [/* Höhe, Neigung, Weg */ [0.95, 0.045, 0], [0.62, 0.07, 7], [8.4, -0.13, 17], [1.7, 0.03, 27], [2.7, 0.03, 30.0]];
  const at = (p, i) => { const k = Math.min(3, Math.floor(p)), t = p - k, e = t * t * (3 - 2 * t); return mix(KEY[k][i], KEY[k + 1][i], e); };
  let time = 0, drift = 0, cityZ = 33, mx = 0, my = 0, smx = 0, smy = 0, rise = reduce ? 1 : 0, fade = 0, shown = 0;
  addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  const progress = () => { const s = document.getElementById("story").getBoundingClientRect(); return clamp(-s.top / Math.max(1, s.height - innerHeight)) * 4; };

  function render(p) {
    size(); colors(); const asp = W / H, C = [0, 0, 0]; const z = at(p, 2) + drift; C[2] = z; C[1] = at(p, 0) - smy * 0.35 + Math.sin(time * 0.31) * 0.035; C[0] = xc(z) + smx * 0.7 + Math.sin(time * 0.17) * 0.1;
    const ahead = xc(z + 9) - xc(z), yaw = Math.atan2(ahead, 9) * 0.85 + smx * 0.07, pit = at(p, 1) - smy * 0.04 + (asp < 1 ? 0.02 : 0);
    const F = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)], Rr = [Math.cos(yaw), 0, -Math.sin(yaw)], U = [-Math.sin(yaw) * Math.sin(pit), Math.cos(pit), -Math.cos(yaw) * Math.sin(pit)];
    const ty = asp < 1 ? 0.62 : 0.46, tx = ty * asp, n = 0.08, f = 95, d3 = (a) => -(a[0] * C[0] + a[1] * C[1] + a[2] * C[2]);
    const rx = [Rr[0] / tx, U[0] / ty], fz = (f + n) / (f - n), fw = -2 * f * n / (f - n);
    const M = new Float32Array([Rr[0] / tx, U[0] / ty, F[0] * fz, F[0], Rr[1] / tx, U[1] / ty, F[1] * fz, F[1], Rr[2] / tx, U[2] / ty, F[2] * fz, F[2], d3(Rr) / tx, d3(U) / ty, d3(F) * fz + fw, d3(F)]);
    const dawn = sm(p, 3.1, 4), live = sm(p, 3.25, 3.95), build = clamp((p - 2.3) / 1.05), st = window.imakioStory || {}, glow = st.auto || 0;
    const sp = [C[0] + F[0] * 6.2, C[1] + 1.75, C[2] + F[2] * 6.2], spk = (0.16 + 0.34 * glow + Math.max(sm(p, 0.35, 1) * (1 - sm(p, 1.35, 2)), 0) * 0.95) * (1 - dawn * 0.85) * (0.94 + 0.06 * Math.sin(time * 2.3)) * rise;
    // gemeinsame Werte
    const set = (g, flip) => { gl.useProgram(g.p); const u = g.u; gl.uniform3fv(u.uAcc, acc); gl.uniform3fv(u.uMoon, MOON); gl.uniform3fv(u.uSun, SUN); gl.uniform1f(u.uDawn, dawn); gl.uniform1f(u.uT, time); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uStars, 1 - dawn);
      gl.uniformMatrix4fv(u.uM, false, M); gl.uniform3fv(u.uC, C); gl.uniform3fv(u.uSpark, sp); gl.uniform1f(u.uSp, spk); gl.uniform1f(u.uFlip, flip); gl.uniform1f(u.uClip, flip < 0 ? 1 : 0); };
    const scene = (flip) => {
      set(P.land, flip); bind(0, tH, P.land.u.uH); bind(1, tB, P.land.u.uB); gl.uniform1f(P.land.u.uRise, rise); const k0 = Math.floor(z / L);
      for (let k = k0; k <= k0 + 1; k++) { if (k * L - z > 78) continue; const g = flip > 0 && k === k0 ? hi : lo; gl.uniform1f(P.land.u.uZ, k * L); gl.bindVertexArray(g.a); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); }
      if (build > 0) { set(P.box, flip); gl.uniform1f(P.box.u.uBuild, build); gl.uniform1f(P.box.u.uLive, live); gl.uniform1f(P.box.u.uZ, cityZ); gl.bindVertexArray(city.a); gl.drawArrays(gl.TRIANGLES, 0, city.n); }
      set(P.sky, flip); gl.uniform3fv(P.sky.u.uR, Rr); gl.uniform3fv(P.sky.u.uU, U); gl.uniform3fv(P.sky.u.uF, F); gl.uniform2f(P.sky.u.uTan, tx, ty); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.fm.f); gl.viewport(0, 0, R.mw, R.mh); gl.clear(gl.DEPTH_BUFFER_BIT); scene(-1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.ms); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); scene(1);
    set(P.water, 1); bind(0, R.m, P.water.u.uX); gl.uniform2f(P.water.u.uRes, W, H); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.ft.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.ft.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.fb.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, R.bw, R.bh, gl.COLOR_BUFFER_BIT, gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D, R.b); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.useProgram(P.post.p); bind(0, R.t, P.post.u.uX); bind(1, R.b, P.post.u.uY); gl.uniform1f(P.post.u.uFade, fade); gl.uniform1f(P.post.u.uTime, time); gl.uniform3fv(P.post.u.uBg, bg); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // Schnittstelle für Tests: einzelnes Bild an fester Stelle rendern
  if (force) window.imakioScape = { shot(p, t = 12) { this.hold = true; time = t; rise = fade = 1; drift = 0.13 * t * 0; cityZ = KEY[3][2] + 1; body.classList.add("scape"); render(p); }, hold: false };

  // ---- Lauf: nur solange der Hero zu sehen ist; Auflösung folgt der gemessenen Rechenzeit ----
  let vis = true, last = 0, frames = 0, still = -1, lost = false;
  new IntersectionObserver((es) => { vis = es[0].isIntersecting; }).observe(stage);
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; body.classList.remove("scape"); });
  const px = new Uint8Array(4);
  function loop(now) {
    if (lost) return; requestAnimationFrame(loop); if (window.imakioScape && window.imakioScape.hold) return;
    const on = wanted(); body.classList.toggle("scape", on); if (!vis || !on) { last = 0; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
    if (reduce) { const p = Math.round(progress() * 40) / 40, k = p + "|" + key + "|" + cv.clientWidth + "x" + cv.clientHeight + "|" + body.dataset.theme; if (k === still) return; still = k; fade = rise = 1; time = 12; cityZ = KEY[3][2] + 1; render(p); return; }
    time += dt; shown += (progress() - shown) * Math.min(1, dt * 4.2); smx += (mx - smx) * Math.min(1, dt * 2.6); smy += (my - smy) * Math.min(1, dt * 2.6);
    fade = Math.min(1, fade + dt / 1.1); const r0 = Math.min(1, time / 3.4); rise = 1 - Math.pow(1 - r0, 3);
    drift += dt * 0.17 * (1 - sm(shown, 1.9, 2.3)); if (shown < 2.28) cityZ = KEY[3][2] + drift + 1;
    const probe = ++frames === 12 || frames === 24 || frames % 240 === 0, t0 = probe ? performance.now() : 0;
    if (probe) gl.finish();
    render(shown); if (!probe) return;
    // Echte Rechenzeit eines Bildes messen (nicht die Bildrate: verborgene oder gedrosselte Fenster sähen sonst wie schwache Grafik aus)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const ms = performance.now() - t0; if (frames === 12) return;
    if (ms > 15 && q0 > 0.45) { q0 = Math.max(0.45, q0 * (ms > 32 ? 0.65 : 0.82)); frames = 12; }
    else if (ms > 60 && !force) { lost = true; body.classList.remove("scape"); }     // selbst klein gerechnet zu langsam: Landschaft aus
  }
  requestAnimationFrame(loop);
})();
