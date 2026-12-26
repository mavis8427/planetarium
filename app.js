{
const A=Astronomy,$=i=>document.getElementById(i),R=Math.PI/180,D=1/R,MIN=6e4,HR=36e5;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,k)=>a+(b-a)*k,esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const PLACES=[['Calgary',51.05,-114.07,'America/Edmonton'],['Edmonton',53.55,-113.49,'America/Edmonton'],['Banff',51.18,-115.57,'America/Edmonton'],['Vancouver',49.28,-123.12,'America/Vancouver'],['Whitehorse',60.72,-135.06,'America/Whitehorse'],['Winnipeg',49.9,-97.14,'America/Winnipeg'],['Toronto',43.65,-79.38,'America/Toronto'],['Montréal',45.5,-73.57,'America/Toronto'],['Halifax',44.65,-63.57,'America/Halifax'],['New York',40.71,-74.01,'America/New_York'],['Los Angeles',34.05,-118.24,'America/Los_Angeles'],['Honolulu',21.31,-157.86,'Pacific/Honolulu'],['Mexico City',19.43,-99.13,'America/Mexico_City'],['London',51.51,-.13,'Europe/London'],['Paris',48.86,2.35,'Europe/Paris'],['Reykjavík',64.15,-21.94,'Atlantic/Reykjavik'],['Nairobi',-1.29,36.82,'Africa/Nairobi'],['Cape Town',-33.92,18.42,'Africa/Johannesburg'],['Mumbai',19.08,72.88,'Asia/Kolkata'],['Beijing',39.9,116.4,'Asia/Shanghai'],['Hong Kong',22.32,114.17,'Asia/Hong_Kong'],['Tokyo',35.68,139.69,'Asia/Tokyo'],['Sydney',-33.87,151.21,'Australia/Sydney'],['Santiago',-33.45,-70.67,'America/Santiago']];
const TOOLS=[['lines','Figures'],['names','Names'],['mw','Milky Way'],['grid','Grid'],['city','City glow'],['red','Red light']];
/* ---------- language: Z is the Chinese pack in use, or null for English ---------- */
const LANG=[['en','English'],['zh-Hans','简体'],['zh-Hant','繁體']];let Z=null;
const star=o=>o.i!=null&&(Z.over[o.name]||Z.stars[o.i]),nm=o=>{if(!Z)return o.name||o.des;
 return (o.body?Z.bodies[o.body]:o.id&&o.kind==='Constellation'?Z.cons[o.id]:o.i!=null?star(o):Z.dso[o.des])||o.name||o.des};
const place=()=>Z?Z.places[P.name]||P.name:P.name,sName=s=>!Z?s.name:s.body?Z.bodies[s.body]:Z.tour[s.id].name,sPack=s=>!Z?s:s.body?Z.planets[s.body]:Z.tour[s.id];
/* kids mode: K is the kids wording in the current language, or null for the full version */
let K1=null,talk=0;
let S={kids:true,found:{},lang:/^zh/i.test(navigator.language)?(/hant|tw|hk|mo/i.test(navigator.language)?'zh-Hant':'zh-Hans'):'en',place:'Calgary',lat:51.05,lon:-114.07,lines:true,names:true,mw:true,grid:false,city:false,red:false};
try{S={...S,...JSON.parse(localStorage.getItem('planetarium')||'{}')}}catch{}
const save=()=>{try{localStorage.setItem('planetarium',JSON.stringify(S))}catch{}};

/* ---------- time and place ---------- */
let P,obs,night,t=Date.now(),stops=[],mode='home',cur=-1,obj=null,playing=false,running=false,playT=0,track=null,anim=null,dirty=true;
const fmt=(ms,o)=>new Intl.DateTimeFormat(Z?Z.locale:'en-CA',{timeZone:P.tz,...o,...(Z&&o.hour?{hourCycle:'h23'}:{})}).format(ms);
const hm=ms=>fmt(ms,{hour:'numeric',minute:'2-digit'}).replace(/\./g,'').replace(/\s/g,'\u00a0');
const ymd=ms=>{const p={};for(const x of new Intl.DateTimeFormat('en-US',{timeZone:P.tz,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(ms))p[x.type]=x.value;return `${p.year}-${p.month}-${p.day}`};
const offset=ms=>{const p={};for(const x of new Intl.DateTimeFormat('en-US',{timeZone:P.tz,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'}).formatToParts(ms))p[x.type]=+x.value;return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)-Math.floor(ms/1000)*1000};
const noonOf=s=>{const [y,m,d]=s.split('-').map(Number),u=Date.UTC(y,m-1,d,12);return u-offset(u-offset(u))};
/* Alberta, BC and the NWT stopped changing their clocks in 2026; older browsers do not know that yet */
const FIXED={'America/Edmonton':'Etc/GMT+6','America/Vancouver':'Etc/GMT+7'};
const zone=d=>{P.tz=d>='2026-11-01'&&FIXED[P.tz0]||P.tz0};
function setPlace(){
 const p=PLACES.find(x=>x[0]===S.place);
 P=p?{name:p[0],lat:p[1],lon:p[2],tz:p[3]}:{name:'your coordinates',lat:+S.lat,lon:+S.lon,tz:Intl.DateTimeFormat().resolvedOptions().timeZone};
 P.tz0=P.tz;zone(new Date().toISOString());
 obs=new A.Observer(P.lat,P.lon,0);makeHorizon();
}
/* matrix taking J2000 equatorial vectors to [north, east, up] */
function matrix(ms){const r=A.Rotation_EQJ_HOR(A.MakeTime(new Date(ms)),obs).rot;return [r[0][0],r[1][0],r[2][0],-r[0][1],-r[1][1],-r[2][1],r[0][2],r[1][2],r[2][2]]}
const mul=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];
const vec=(ra,dec)=>[Math.cos(dec*R)*Math.cos(ra*R),Math.cos(dec*R)*Math.sin(ra*R),Math.sin(dec*R)];
const altaz=v=>[Math.asin(clamp(v[2],-1,1))*D,(Math.atan2(v[1],v[0])*D+360)%360];
const BODIES=['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune'];
const bodyEq=(b,ms)=>{const e=A.Equator(b,A.MakeTime(new Date(ms)),obs,false,true),d=e.dist;return {v:[e.vec.x/d,e.vec.y/d,e.vec.z/d],ra:e.ra*15,dec:e.dec,dist:d}};
const eqOf=(o,ms)=>o.body?bodyEq(o.body,ms).v:vec(o.ra,o.dec);
const where=(o,ms)=>altaz(mul(matrix(ms),eqOf(o,ms)));
const DIR=['north','north-northeast','northeast','east-northeast','east','east-southeast','southeast','south-southeast','south','south-southwest','southwest','west-southwest','west','west-northwest','northwest','north-northwest'];
const dir=az=>(Z?Z.dirs:DIR)[Math.round(az/22.5)%16],dir8=az=>(Z?Z.dir8:['N','NE','E','SE','S','SW','W','NW'])[Math.round(az/45)%8];

function setNight(date){
 zone(date);
 const noon=noonOf(date),n=289,sm=[];
 for(let i=0;i<n;i++){const ms=noon+i*5*MIN;sm.push([ms,altaz(mul(matrix(ms),bodyEq('Sun',ms).v))[0]])}
 const lo=sm.reduce((a,b)=>b[1]<a[1]?b:a),span=lim=>{const i=sm.findIndex(x=>x[1]<lim);if(i<0)return null;let j=n-1;while(sm[j][1]>=lim)j--;const at=(a,b)=>lerp(a[0],b[0],(lim-a[1])/(b[1]-a[1]));return [i?at(sm[i-1],sm[i]):sm[0][0],j<n-1?at(sm[j],sm[j+1]):sm[j][0]]};
 const sun=span(-.83),dark=span(-18);
 let win=span(-10)||span(-6);const bright=!win;if(!win)win=[lo[0]-90*MIN,lo[0]+90*MIN];
 const always=sun&&sun[0]===sm[0][0]&&sun[1]===sm[n-1][0];
 const from=sun&&!always?sun[0]-40*MIN:noon,to=sun&&!always?sun[1]+40*MIN:noon+24*HR;
 night={date,noon,sm,sun,dark,win,bright,always,from,to};
}
const tonight=()=>{const now=Date.now(),d=ymd(now),noon=noonOf(d);if(now>=noon)return d;
 const a=altaz(mul(matrix(now),bodyEq('Sun',now).v))[0];return a<-.83?ymd(noon-24*HR):d};
const isTonight=()=>night.date===tonight();
function buildTour(){
 let [a,b]=night.win;const now=Date.now();
 if(isTonight()&&now>a&&now<b-HR)a=now;
 const T=[];for(let x=a;x<=b;x+=10*MIN)T.push([x,matrix(x)]);
 const pick=(eq,soft)=>{let max=-99;const al=T.map(([x,m])=>{const h=altaz(mul(m,eq(x)))[0];if(h>max)max=h;return h});
  const need=Math.min(soft,max>0?max*.85:max),i=al.findIndex(h=>h>=need);return {max,ms:T[i][0],alt:al[i]}};
 const pl=[],fx=[];
 for(const b of Object.keys(PLANETS)){const p=pick(x=>bodyEq(b,x).v,26);if(p.max>7)pl.push({id:b,name:b==='Moon'?'The Moon':b,body:b,cons:[],ring:[],fov:PLANETS[b].fov,see:PLANETS[b].see,say:PLANETS[b].say,ms:p.ms,alt:p.alt})}
 for(const s of TOUR){if(P.lat<(s.minLat??-90)||P.lat>(s.maxLat??90))continue;
  const v=vec(s.ra,s.dec),p=pick(()=>v,34);if(p.max<14)continue;
  fx.push({...s,ms:p.ms,alt:p.alt,score:s.w+clamp(p.alt,0,40)/20-(p.ms-a)/HR*.45})}
 fx.sort((x,y)=>!!y.first-!!x.first||y.score-x.score);
 stops=[...pl,...fx.slice(0,Math.max(5,11-pl.length))];
 stops.forEach(s=>{[s.alt,s.az]=where(s,s.ms)});
 const t0=Math.min(...stops.map(s=>s.ms));for(const s of stops)if(s.first){if(where(s,t0)[0]>14)s.ms=t0;else s.first=0}
 /* earliest first; when several share a time, sweep around the compass from the opener */
 const z=(stops.find(s=>s.first)||stops[0]).az;
 stops.sort((x,y)=>!!y.first-!!x.first||x.ms-y.ms||((x.az-z+360)%360)-((y.az-z+360)%360));
 let last=0;for(const s of stops){if(s.ms<last+4*MIN&&last)s.ms=Math.min(last+4*MIN,b);last=s.ms;[s.alt,s.az]=where(s,s.ms)}
}

/* ---------- horizon ---------- */
const HN=2048;let hz=new Float32Array(HN),hz2=new Float32Array(HN);
function makeHorizon(){
 const h=(n)=>{const x=Math.sin(n*127.1+Math.abs(P.lat)*3.7)*43758.5453;return x-Math.floor(x)};
 const noise=(x,per,s)=>{x*=per;const i=Math.floor(x),f=x-i,k=f*f*(3-2*f);return lerp(h(i%per+s*991),h((i+1)%per+s*991),k)};
 const rock=(x,per,s)=>{x*=per;const i=Math.floor(x),f=x-i;return lerp(h(i%per+s*991),h((i+1)%per+s*991),f)};
 const mt={Calgary:[258,48,4.2],Banff:[180,400,13]}[P.name];
 for(let i=0;i<HN;i++){const x=i/HN,az=x*360;
  let far=.7+1.1*noise(x,18,1)+.4*noise(x,60,2);
  if(mt){const d=Math.abs((az-mt[0]+540)%360-180),e=Math.exp(-((d/mt[1])**2));far=lerp(.5+.3*noise(x,20,1),mt[2]*(.35+.45*rock(x,44,3)+.28*rock(x,130,4)+.1*rock(x,400,5)),e)}
  hz2[i]=far;
  const c=noise(x,26,6),tree=c>.52?(.35+.9*h(Math.floor(i/5)+5000))*(1-Math.abs((i%5)/2-1)*.75)*(c-.4)*2.2:0;
  hz[i]=.15+.75*noise(x,14,7)+tree}
 if(gl)hzTex();
}
const skyline=az=>{const i=Math.floor((az%360+360)%360/360*HN)%HN;return Math.max(hz[i],hz2[i])};

/* ---------- camera ---------- */
const cam={az:200,alt:30,fov:85};let W=1,H=1,dpr=1,F,Rt,U,K;
function basis(){const a=cam.alt*R,z=cam.az*R,ca=Math.cos(a),sa=Math.sin(a),cz=Math.cos(z),sz=Math.sin(z);
 F=[ca*cz,ca*sz,sa];Rt=[-sz,cz,0];U=[-sa*cz,-sa*sz,ca];K=Math.max(H,Math.min(W,H*1.35))/2/(2*Math.tan(cam.fov*R/4))}
const proj=v=>{const f=v[0]*F[0]+v[1]*F[1]+v[2]*F[2];if(f<-.6)return null;const k=2/(1+f);
 return [W/2+K*k*(v[0]*Rt[0]+v[1]*Rt[1]),H/2-K*k*(v[0]*U[0]+v[1]*U[1]+v[2]*U[2])]};
const hv=(alt,az)=>[Math.cos(alt*R)*Math.cos(az*R),Math.cos(alt*R)*Math.sin(az*R),Math.sin(alt*R)];

/* ---------- WebGL sky: air, twilight, Milky Way, ground ---------- */
const gc=$('gl');let gl=gc.getContext('webgl',{antialias:false}),pr,un={},tHz,tMw;
const VS='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS=`precision highp float;
uniform vec2 C;uniform float K,tw,day,ml,mwA,snow,city,sa;uniform vec3 F,R,U,sun,moon;uniform mat3 E;uniform sampler2D mw,hz;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
vec2 hh(float x){x*=2048.;float i=floor(x);vec4 a=texture2D(hz,vec2((i+.5)/2048.,.5)),b=texture2D(hz,vec2((mod(i+1.,2048.)+.5)/2048.,.5));
 vec2 p=(a.xz*65280.+a.yw*255.)/65535.*20.,q=(b.xz*65280.+b.yw*255.)/65535.*20.;return mix(p,q,x-i);}
void main(){vec2 p=(gl_FragCoord.xy-C)/K;float r=dot(p,p),z=(4.-r)/(4.+r);vec3 v=normalize(F*z+(R*p.x+U*p.y)*(1.+z)*.5);
 float alt=degrees(asin(clamp(v.z,-1.,1.))),az=atan(v.y,v.x)/6.2831853;az=fract(az);float h=max(v.z,0.);
 vec3 c=mix(vec3(.105,.270,.290),vec3(.014,.062,.110),pow(h,.42));
 vec3 dusk=mix(vec3(.50,.36,.36),vec3(.07,.19,.30),pow(h,.38)),dy=mix(vec3(.70,.82,.86),vec3(.20,.46,.70),pow(h,.5));
 float s=dot(normalize(v.xy+1e-5),normalize(sun.xy+1e-5))*.5+.5;
 c=mix(c,dusk*(.35+.65*(dot(v,sun)*.5+.5)),tw*.8);c+=tw*(1.-day)*pow(s,4.)*exp(-h*7.)*vec3(.62,.24,.13);c=mix(c,dy,day);
 vec3 e=normalize(E*v);float m=texture2D(mw,vec2(.5+atan(e.y,e.x)/6.2831853,.5-asin(clamp(e.z,-1.,1.))/3.14159265)).r;
 float g=.62+.5*ns(e.xy*22.+e.z*9.)*1.+.28*ns(e.yz*60.);
 c+=m*g*mwA*smoothstep(0.,.35,h)*(1.-tw)*mix(vec3(.30,.42,.46),vec3(.62,.56,.52),m);
 float d=dot(v,moon);c+=ml*vec3(.42,.52,.54)*(.32*exp((d-1.)*160.)+.10*exp((d-1.)*7.)+.05);
 c+=city*vec3(.34,.25,.17)*exp(-h*3.2)*(1.-day)+city*vec3(.05,.045,.04)*(1.-day);
 vec2 q=hh(az);float lum=.05+.30*ml+.75*day+.22*tw*(1.-day)+.10*city;
 float aa=degrees(1.2/K)*1.2;
 vec2 w=vec2(az*360.,alt);float cr=.5*ns(vec2(w.x*.9+w.y*.7,w.y*1.3-w.x*.25))+.32*ns(vec2(w.x*2.3-w.y*1.6,w.y*2.4+w.x*.5))+.18*ns(vec2(w.x*6.+w.y*4.,w.y*5.));
 vec3 rock=mix(vec3(.10,.17,.20),vec3(.62,.74,.78),snow*smoothstep(.36,.62,cr)*smoothstep(.2,2.,alt))*(lum+.10)+vec3(.02,.05,.06);
 c=mix(c,rock,smoothstep(aa,-aa,alt-q.y));
 vec3 near=mix(vec3(.07,.12,.12),vec3(.48,.60,.64),snow*smoothstep(-.2,-3.5,alt))*(lum*.85+.03)+vec3(.012,.034,.042);
 near*=mix(1.,.55,smoothstep(-4.,-40.,alt))*(.93+.14*ns(vec2(az*160.,alt*.9)));
 c=mix(c,near,smoothstep(aa,-aa,alt-q.x));
 c+=(h1(gl_FragCoord.xy)-.5)/200.;gl_FragColor=vec4(c,1.);}`;
function hzTex(){const d=new Uint8Array(HN*4);for(let i=0;i<HN;i++){const a=Math.round(clamp(hz[i]/20,0,1)*65535),b=Math.round(clamp(hz2[i]/20,0,1)*65535);d.set([a>>8,a&255,b>>8,b&255],i*4)}
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tHz);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,HN,1,0,gl.RGBA,gl.UNSIGNED_BYTE,d);
 for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)}
function initGL(){
 pr=gl.createProgram();for(const [k,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const o=gl.createShader(k);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));gl.attachShader(pr,o)}
 gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS)){gl=null;return}
 gl.useProgram(pr);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const l=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
 for(const n of 'C K tw day ml mwA snow city sa F R U sun moon E mw hz'.split(' '))un[n]=gl.getUniformLocation(pr,n);
 gl.uniform1i(un.mw,0);gl.uniform1i(un.hz,1);tHz=gl.createTexture();tMw=gl.createTexture();
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tMw);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
 const im=new Image();im.onload=()=>{if(!gl)return;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tMw);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);dirty=true};im.src=MWJPG;
}
if(gl)initGL();
gc.addEventListener('webglcontextlost',e=>{e.preventDefault()});
gc.addEventListener('webglcontextrestored',()=>{initGL();makeHorizon();dirty=true});

/* ---------- catalogue ---------- */
const TINT=['#a9c8ff','#cfe0ff','#f6f7ff','#fff3da','#ffd9a6','#ffb583'],tint=b=>b<-.05?0:b<.2?1:b<.45?2:b<.85?3:b<1.3?4:5;
const STAR=STARS.map((s,i)=>({i,kind:'Star',ra:s[0],dec:s[1],mag:s[2],tint:tint(s[3]),name:s[4],des:s[5],v:vec(s[0],s[1]),tw:Math.random()*6.3}));
const byName=Object.fromEntries(STAR.filter(s=>s.name).map(s=>[s.name,s]));
const GR={α:'Alpha',β:'Beta',γ:'Gamma',δ:'Delta',ε:'Epsilon',ζ:'Zeta',η:'Eta',θ:'Theta',ι:'Iota',κ:'Kappa',λ:'Lambda',μ:'Mu',ν:'Nu',ξ:'Xi',ο:'Omicron',π:'Pi',ρ:'Rho',σ:'Sigma',τ:'Tau',υ:'Upsilon',φ:'Phi',χ:'Chi',ψ:'Psi',ω:'Omega'};
const DSO=[...MESSIER,...EXTRA].map(m=>({kind:m[2],name:{M31:'Andromeda Galaxy',M44:'Beehive Cluster'}[m[0]]||m[1]||m[0],des:m[0],mag:m[3],ra:m[4],dec:m[5],v:vec(m[4],m[5])}));
const PLAIN={Pup:"Ship's Stern",Vir:'Maiden',UMa:'Great Bear',UMi:'Little Bear',Lib:'Scales',Cap:'Sea Goat',Aqr:'Water Carrier',Oph:'Serpent Bearer',Car:"Ship's Keel",Eri:'River',CrA:'Southern Crown'};
const CON=CONS.map(c=>({kind:'Constellation',id:c[0],name:c[1],mean:PLAIN[c[0]]||c[2],ra:c[3],dec:c[4],rank:c[5],v:vec(c[3],c[4])}));
const conName=Object.fromEntries(CON.map(c=>[c.id,c.name]));
const PCOL={Sun:'#fff6d8',Moon:'#f3efe2',Mercury:'#d9cfc2',Venus:'#fffbe8',Mars:'#ff9a70',Jupiter:'#ffeccb',Saturn:'#f5dda0',Uranus:'#a9e6e6',Neptune:'#8fb4ff'};
const BOD=BODIES.map(b=>({kind:b==='Sun'?'Star':b==='Moon'?'Moon':'Planet',body:b,name:b==='Moon'||b==='Sun'?'The '+b:b}));
const SEG=LINES.map(([id,ls])=>[id,ls.map(l=>{const o=[];for(let i=0;i<l.length-1;i++){const a=vec(...l[i]),b=vec(...l[i+1]);const n=Math.max(1,Math.ceil(Math.acos(clamp(a[0]*b[0]+a[1]*b[1]+a[2]*b[2],-1,1))*D/3));
 for(let k=0;k<n;k++){const v=[0,1,2].map(j=>lerp(a[j],b[j],k/n)),m=Math.hypot(...v);o.push(v.map(x=>x/m))}}o.push(vec(...l[l.length-1]));return o})]);
const glow=TINT.map(c=>{const s=document.createElement('canvas');s.width=s.height=64;const x=s.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.17,c);g.addColorStop(.26,c+'70');g.addColorStop(.5,c+'1c');g.addColorStop(1,c+'00');x.fillStyle=g;x.fillRect(0,0,64,64);return s});

/* ---------- drawing ---------- */
const ov=$('ov'),X=ov.getContext('2d');let hits=[],eph={},ephT=0;
function ephem(){if(ephT===t&&eph.o===obs)return eph;ephT=t;eph={o:obs,M:matrix(t),b:{}};const T=A.MakeTime(new Date(t));
 for(const b of BODIES){const e=bodyEq(b,t);e.h=mul(eph.M,e.v);const i=b==='Sun'?{mag:-26.7,phase_fraction:1}:A.Illumination(b,T);e.mag=i.mag;e.lit=i.phase_fraction;eph.b[b]=e}return eph}
function phaseDisc(c,x,y,r,k,ang,lit,dark){c.save();c.translate(x,y);c.rotate(ang);c.fillStyle=dark;c.beginPath();c.arc(0,0,r,0,7);c.fill();c.fillStyle=lit;c.beginPath();c.arc(0,0,r,-Math.PI/2,Math.PI/2);const e=r*Math.abs(1-2*k);k>.5?c.ellipse(0,0,e,r,0,Math.PI/2,Math.PI*1.5):c.ellipse(0,0,e,r,0,Math.PI/2,-Math.PI/2,true);c.fill();c.restore()}
const MARIA=[[-.32,-.42,.26,.2],[.15,-.4,.18,.15],[.36,-.18,.2,.16],[.6,-.32,.1,.12],[.55,.1,.13,.17],[-.6,-.05,.2,.42],[-.2,.35,.2,.14],[-.52,.42,.12,.1]];
function moonFace(c,x,y,r,k,ang,rot){phaseDisc(c,x,y,r,k,ang,'#f3efe2','#1b3138');c.save();c.beginPath();c.arc(x,y,r,0,7);c.clip();c.translate(x,y);c.rotate(rot);c.fillStyle='rgba(70,92,100,.34)';for(const [a,b,w,h] of MARIA){c.beginPath();c.ellipse(a*r,b*r,w*r,h*r,0,0,7);c.fill()}c.fillStyle='rgba(255,255,250,.55)';c.beginPath();c.arc(-.13*r,.68*r,.055*r,0,7);c.fill();c.restore()}
let boxes=[];
function label(s,x,y,font,col,must,al='left'){X.font=font;const w=X.measureText(s).width,h=16,x0=al==='center'?x-w/2:x;
 if(x0<2||x0+w>W-2||y<12||y>H-4)return;if(!must)for(const b of boxes)if(x0<b[2]&&x0+w>b[0]&&y-h<b[3]&&y+3>b[1])return;boxes.push([x0-3,y-h,x0+w+3,y+3]);
 X.textAlign='left';X.lineWidth=3;X.strokeStyle='rgba(6,24,32,.75)';X.strokeText(s,x0,y);X.fillStyle=col;X.fillText(s,x0,y)}
const CJK='"PingFang SC","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",sans-serif',BODYF='"Alegreya Sans","Gill Sans",'+CJK,HEADF='"Josefin Sans",Futura,'+CJK;
const inView=(p,m=40)=>p&&p[0]>-m&&p[0]<W+m&&p[1]>-m&&p[1]<H+m;
const up=h=>{const [a,z]=altaz(h);return a>skyline(z)};
function path(vs,close){let on=false;for(const v of vs){const p=proj(v);if(!p||Math.abs(p[0]-W/2)>W*2||Math.abs(p[1]-H/2)>H*2){on=false;continue}on?X.lineTo(p[0],p[1]):X.moveTo(p[0],p[1]);on=true}}
function draw(now,full){
 basis();const E=ephem(),M=E.M,sun=E.b.Sun.h,sa=Math.asin(sun[2])*D,moon=E.b.Moon.h;
 const ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},tw=ss(-18,-3,sa),day=ss(-7,4,sa),ml=E.b.Moon.lit**2*ss(-.02,.25,moon[2]);
 if(full){if(gl){gl.viewport(0,0,gc.width,gc.height);const q=gc.width/W;gl.uniform2f(un.C,gc.width/2,gc.height/2);gl.uniform1f(un.K,K*q);
   for(const [n,v] of [['tw',tw],['day',day],['ml',ml*(1-day)],['mwA',S.mw?.85*(1-.5*ml)*(S.city?.12:1):0],['city',S.city?1:0],['snow',snowy()]])gl.uniform1f(un[n],v);
   gl.uniform3fv(un.F,F);gl.uniform3fv(un.R,Rt);gl.uniform3fv(un.U,U);gl.uniform3fv(un.sun,sun);gl.uniform3fv(un.moon,moon);gl.uniformMatrix3fv(un.E,false,M);gl.drawArrays(gl.TRIANGLES,0,3)}
  else gc.style.background=`linear-gradient(#081c26,#1c3e48)`}
 X.setTransform(dpr,0,0,dpr,0,0);X.clearRect(0,0,W,H);hits=[];boxes=[];
 const zoom=clamp(80/cam.fov,.8,6),lim=(S.city?3.7:6.1)-tw*4.5-day*9-ml*.7+Math.log2(zoom)*.6;
 const st=mode==='stop'?stops[cur]:null,hot=new Set(st?st.cons:obj?.id?[obj.id]:[]);
 if(S.grid){X.lineWidth=1;X.strokeStyle='rgba(150,200,200,.2)';X.beginPath();for(let a=0;a<90;a+=15){const l=[];for(let z=0;z<=360;z+=4)l.push(hv(a,z));path(l)}for(let z=0;z<360;z+=30){const l=[];for(let a=0;a<=90;a+=4)l.push(hv(Math.min(a,90),z));path(l)}X.stroke();
  X.setLineDash([2,6]);X.strokeStyle='rgba(255,143,115,.75)';X.beginPath();const l=[];for(let i=0;i<=360;i+=3){const L=i*R,o=23.4393*R;l.push(mul(M,[Math.cos(L),Math.sin(L)*Math.cos(o),Math.sin(L)*Math.sin(o)]))}let g=[];for(const v of l){if(v[2]>0)g.push(v);else{path(g);g=[]}}path(g);X.stroke();X.setLineDash([]);
  for(let a=15;a<90;a+=15){const p=proj(hv(a,cam.az));if(inView(p,0))label(a+'°',p[0]+4,p[1]-3,`13px ${BODYF}`,'#a9c6c4')}}
 if(day<.6)for(const [id,ls] of SEG){const h=hot.has(id);if(!S.lines&&!h)continue;X.lineWidth=h?2:1;X.strokeStyle=h?'rgba(255,170,148,.95)':`rgba(130,190,196,${.42*(1-tw*.5)})`;X.beginPath();
  for(const l of ls){let g=[];for(const v of l){const q=mul(M,v);if(up(q))g.push(q);else{path(g);g=[]}}path(g)}X.stroke()}
 const tSec=now/1000;
 for(const s of STAR){if(s.mag>lim+.4)break;const h=mul(M,s.v);if(h[2]<0||!up(h))continue;const p=proj(h);if(!inView(p,8))continue;
  const ext=clamp((h[2]+.02)*6,.35,1),d=lim-s.mag;let a=clamp(.36+d*.24,0,1)*ext,r=clamp(.62*Math.pow(1.36,6-s.mag)*Math.sqrt(zoom)*1.02,.8,15);
  if(!still&&s.mag<3.2)a*=1-(.10+.35*(1-Math.min(1,h[2]*2)))*(.5+.5*Math.sin(tSec*(5+s.tw)+s.tw*9));
  X.globalAlpha=a;const g=r*4;X.drawImage(glow[s.tint],p[0]-g,p[1]-g,g*2,g*2);
  s.x=p[0];s.y=p[1];hits.push([p[0],p[1],s,s.mag,r])}
 X.globalAlpha=1;
 const dl=S.city?4:6.6;for(const o of DSO){const f=st?.mark&&Math.abs(o.ra-st.ra)<1&&Math.abs(o.dec-st.dec)<1||o===obj;if(!f&&(o.mag>dl+Math.log2(zoom)*1.5||tw>.6))continue;const h=mul(M,o.v);if(!up(h))continue;const p=proj(h);if(!inView(p))continue;
  const big=o.des==='LMC'?5.4:o.des==='SMC'?2.7:0,r=Math.max(big*R*K/1.4,7+zoom*(o.mag<5?3:1.6));X.save();X.translate(p[0],p[1]);if(/galaxy/i.test(o.kind)&&!big){X.rotate(-.7);X.scale(1.5,.55)}
  const g=X.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,`rgba(196,226,222,${o.mag<5?.6:.34})`);g.addColorStop(1,'rgba(150,200,205,0)');X.fillStyle=g;X.beginPath();X.arc(0,0,r,0,7);X.fill();X.restore();
  hits.push([p[0],p[1],o,3.5,8]);if(f||S.names&&(o.mag<4.6||zoom>2.2))label(nm(o),p[0]+(f?32:r*.7+5),p[1]+5,`${Z?'':'italic '}14px ${BODYF}`,'#b9dcd6',f)}
 for(const o of BOD){const e=E.b[o.body],h=e.h;if(h[2]<-.02||!up(h)&&o.body!=='Sun')continue;const p=proj(h);if(!inView(p,60))continue;
  let r;if(o.body==='Moon'||o.body==='Sun'){r=Math.max(.26*R*K*1.0,o.body==='Moon'?11:14);if(o.body==='Sun'){if(!up(h))continue;const g=X.createRadialGradient(p[0],p[1],r*.6,p[0],p[1],r*5);g.addColorStop(0,'#fff6d8');g.addColorStop(.2,'#ffe9a870');g.addColorStop(1,'#ffe9a800');X.fillStyle=g;X.beginPath();X.arc(p[0],p[1],r*5,0,7);X.fill()}
   else{const n=v=>{const m=Math.hypot(...v);return v.map(x=>x/m)},step=q=>proj(n([0,1,2].map(j=>h[j]+.01*q[j]))),a=step(sun),b=step(mul(M,[0,0,1]));moonFace(X,p[0],p[1],r,e.lit,Math.atan2(a[1]-p[1],a[0]-p[0]),Math.atan2(b[1]-p[1],b[0]-p[0])+Math.PI/2)}}
  else{if(e.mag>lim+.3&&!(st?.body===o.body||obj===o))continue;r=clamp(.62*Math.pow(1.36,6-e.mag)*Math.sqrt(zoom)*.8,2,11);const g=X.createRadialGradient(p[0],p[1],0,p[0],p[1],r*3.4);const c=PCOL[o.body];g.addColorStop(0,'#fff');g.addColorStop(.24,c);g.addColorStop(.3,c+'60');g.addColorStop(1,c+'00');X.fillStyle=g;X.beginPath();X.arc(p[0],p[1],r*3.4,0,7);X.fill()}
  hits.push([p[0],p[1],o,-9,r]);if(S.names)label(Z?nm(o):o.body,p[0]+(st?.body===o.body||obj===o?Math.max(r+14,34):r+7),p[1]+5,`700 16px ${BODYF}`,PCOL[o.body],true)}
 const ringAt=(p,r)=>{X.strokeStyle='#ff8f73';X.lineWidth=2;X.beginPath();X.arc(p[0],p[1],r,0,7);X.stroke()};
 if(st){for(const n of st.ring){const s=byName[n];if(!s)continue;const h=mul(M,s.v);if(!up(h))continue;const p=proj(h);if(!inView(p,0))continue;ringAt(p,15);label(nm(s),p[0]+20,p[1]+5,`700 16px ${BODYF}`,'#ffd9cd',true)}
  if(st.mark||st.body){const p=proj(mul(M,eqOf(st,t)));if(inView(p,0))ringAt(p,st.body==='Moon'?.27*R*K+20:26)}}
 else if(obj&&obj.kind!=='Constellation'){const h=mul(M,eqOf(obj,t)),p=proj(h);if(inView(p,0)&&up(h)){ringAt(p,18);if(!obj.body&&!DSO.includes(obj))label(nm(obj),p[0]+23,p[1]+5,`700 16px ${BODYF}`,'#ffd9cd',true)}}
 if(S.names&&day<.6){for(const c of CON){if(!hot.has(c.id)&&(c.rank>(zoom>1.6?3:2)))continue;const h=mul(M,c.v);if(!up(h))continue;const p=proj(h);if(inView(p,0)){label(K1&&!Z?c.mean:nm(c),p[0],p[1],`${hot.has(c.id)?600:400} 15px ${HEADF}`,hot.has(c.id)?'#ffc1b0':'rgba(160,208,208,.85)',false,'center');hits.push([p[0],p[1]-5,c,8,14])}}
  for(const s of STAR){if(s.mag>1.7+Math.log2(zoom)*1.1)break;if(!s.name||hits.length<1)continue;const h=mul(M,s.v);if(!up(h)||s.mag>lim)continue;const p=proj(h);if(inView(p,0))label(nm(s),p[0]+9,p[1]+5,`14px ${BODYF}`,'#d3e2dc')}}
 for(let i=0;i<16;i++){const p=proj(hv(i%2?-1.6:-2.2,i*22.5));if(!inView(p,0))continue;if(i%2){X.fillStyle='rgba(237,243,234,.4)';X.fillRect(p[0]-1,p[1]-4,2,7);continue}const n=['North','Northeast','East','Southeast','South','Southwest','West','Northwest'][i/2];label(Z?Z.dir8[i/2]:n,p[0],p[1]+10,`600 ${i%4?14:19}px ${HEADF}`,i%4?'#bcd4d0':'#fff',true,'center')}
}
const snowy=()=>{const m=+night.date.slice(5,7);return P.lat>43&&(m>=11||m<=3)||P.lat<-50&&m>4&&m<10?1:0};

/* ---------- movement ---------- */
function fly(o,ms,fov,dur=still?0:3600){
 track=o;const a={az:cam.az,alt:cam.alt,fov:cam.fov,t},[alt,az]=where(o,ms);let dz=(az-a.az+540)%360-180;
 anim={s:performance.now(),dur,a,dz,alt:clamp(alt,8,86),fov,ms};if(!dur){cam.az=az;cam.alt=anim.alt;cam.fov=fov;t=ms;anim=null}dirty=true;timeUI()}
function stepAnim(n){const q=anim,k=clamp((n-q.s)/q.dur,0,1),e=k<.5?4*k*k*k:1-(-2*k+2)**3/2;
 cam.az=(q.a.az+q.dz*e+360)%360;cam.alt=lerp(q.a.alt,q.alt,e);cam.fov=lerp(q.a.fov,q.fov,e)+Math.sin(Math.PI*e)*Math.min(26,Math.abs(q.dz)*.18);t=lerp(q.a.t,q.ms,e);if(k===1){anim=null;t=q.ms}timeUI();dirty=true}
let prev=0,lastDraw=0;
function frame(n){const dt=Math.min(100,n-prev);prev=n;
 if(anim)stepAnim(n);
 else if(running){t+=dt*600*(still?.5:1);if(t>=night.to){t=night.to;setRun(false)}if(track)follow();timeUI();dirty=true}
 if(playing&&!anim){playT+=dt;const s=stops[cur],need=readTime(s);const b=document.querySelector('.bar i');if(b)b.style.width=Math.min(100,playT/need*100)+'%';if(playT>=need){cur<stops.length-1?goStop(cur+1):(playing=false,home(true))}}
 if(dirty||(!still&&n-lastDraw>50)){draw(n,dirty);dirty=false;lastDraw=n}
 requestAnimationFrame(frame)}
const follow=()=>{const [a,z]=where(track,t);if(a>2){cam.az=z;cam.alt=clamp(a,8,86)}};
const readTime=s=>(6000+s.words*(Z?210:330))*(K1?1.4:1);

/* ---------- panel ---------- */
const B=$('body');
function facts(){const n=night,m=A.Illumination('Moon',A.MakeTime(new Date(n.noon+12*HR))),wax=A.MoonPhase(A.MakeTime(new Date(n.noon+12*HR)))<180,l=Math.round(m.phase_fraction*100);
 $('title').textContent=Z?Z.title(isTonight(),place()):(isTonight()?"Tonight's sky":'The sky')+' over '+P.name;
 if(K1)return $('facts').textContent=K1.facts({sun:n.sun&&!n.always?n.sun.map(hm):null,dark:n.dark?.map(hm),lit:l});
 if(Z)return $('facts').textContent=Z.facts({date:fmt(n.noon,{year:'numeric',month:'long',day:'numeric',weekday:'long'}),always:n.always,sun:n.sun?.map(hm),dark:n.dark?.map(hm),bright:n.bright,lit:l,wax});
 $('facts').textContent=fmt(n.noon,{weekday:'long',month:'long',day:'numeric',year:'numeric'})+'. '+(n.always?'The Sun stays down all day.':n.sun?`Sunset ${hm(n.sun[0])}, sunrise ${hm(n.sun[1])}.`:'The Sun does not set.')+(n.dark?` Fully dark from ${hm(n.dark[0])} to ${hm(n.dark[1])}.`:n.bright?' It never gets dark enough for most stars.':' Twilight lasts all night.')+` Moon ${l}% lit${l>98||l<2?'':wax?', waxing':', waning'}.`}
function showSetup(v){for(const i of ['setup','head','facts','start'])$(i).hidden=!v;$('how').hidden=!v||!K1}
function home(done){hush();mode='home';cur=-1;obj=null;playing=false;track=null;showSetup(true);$('find').value='';dirty=true;
 const from=isTonight()&&Date.now()>night.win[0]&&Date.now()<night.win[1]-HR;
 const g=stops.filter(s=>S.found[s.id]).length;
 B.innerHTML=`<p class="note" style="margin:0">${K1?(done===true?K1.done+' ':'')+K1.note(stops.length,g):Z?Z.homeNote(stops.length,from,hm(stops[stops.length-1].ms)):`${stops.length} stops, ${from?'from now':'from dusk'} until ${hm(stops[stops.length-1].ms)}. Each is set to a time when it stands well clear of the horizon.`}</p><ol>${stops.map((s,i)=>`<li><button data-stop="${i}"><span>${hm(s.ms)}</span><b>${esc(sName(s))}</b><span>${K1&&S.found[s.id]?'<i class="st">★</i> ':''}${dir8(s.az)}</span></button></li>`).join('')}</ol>${K1?`<h3>${K1.wordsT}</h3><dl class="words">${Object.values(K1.kinds).map(k=>`<dt>${k[0]}</dt><dd>${k[1]}</dd>`).join('')}</dl><p class="note">${K1.safe}</p>`:''}`;$('panel').scrollTop=0}
function info(b,ms){const T=A.MakeTime(new Date(ms)),e=bodyEq(b,ms),i=b==='Sun'?null:A.Illumination(b,T);return {e,i,lit:i?Math.round(i.phase_fraction*100):100,au:Math.round(e.dist*149.5978707),km:e.dist*149597870.7,tilt:i?.ring_tilt!=null?Math.round(Math.abs(i.ring_tilt)):0}}
function phaseName(ms){const a=A.MoonPhase(A.MakeTime(new Date(ms)));return a<6||a>354?'New Moon':a<84?'A waxing crescent':a<96?'First quarter':a<174?'Waxing gibbous':a<=186?'Full Moon':a<264?'Waning gibbous':a<276?'Last quarter':'A waning crescent'}
const fists=a=>{const f=Math.round(a/5)/2;if(Z)return Z.fists(a,f);return a<8?'less than one fist at arm\'s length above the horizon':a>75?'almost overhead':`about ${f===Math.floor(f)?f:Math.floor(f)+'½'} ${f<=1?'fist':'fists'} at arm's length above the horizon`};
/* a child pointing at the star, one dot for each fist of height */
function pointing(a){const q=Math.min(a,86)*R,x=54,y=76,L=Math.min(236/Math.cos(q),66/Math.sin(q)),X1=x+L*Math.cos(q),Y1=y-L*Math.sin(q),n=Math.max(1,Math.round(a/10));let f='';for(let i=0;i<n;i++){const g=(5+i*10)*R;f+=`<circle cx="${x+62*Math.cos(g)}" cy="${y-62*Math.sin(g)}" r="4.6" fill="#ff8f73"/>`}
 return `<svg class="point" viewBox="0 0 320 118" aria-hidden="true"><rect y="100" width="320" height="18" fill="#24505a"/><path d="M${x} ${y}L${X1} ${Y1}M${x} ${y}H300" stroke="#a9c6c4" stroke-width="1.5" stroke-dasharray="4 5" fill="none"/>${f}<path d="M54 100V76M54 84L${54+22*Math.cos(q)} ${80-22*Math.sin(q)}" stroke="#edf3ea" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="63" r="9" fill="#edf3ea"/><path transform="translate(${X1} ${Y1})" d="M0-10 2.8-3.2 10-3 4.4 1.8 6.4 9 0 5-6.4 9-4.4 1.8-10-3-2.8-3.2Z" fill="#fff"/></svg>`}
const near=az=>(Z?Z.dir8:['north','northeast','east','southeast','south','southwest','west','northwest'])[Math.round(az/45)%8],nf=a=>Math.max(1,Math.round(a/10));
const canTalk=()=>'speechSynthesis' in window&&typeof SpeechSynthesisUtterance==='function';
function hush(){talk++;if(canTalk())speechSynthesis.cancel();if($('aloud')&&K1)$('aloud').textContent=K1.aloud}
function speak(){const b=$('aloud');if(b.textContent===K1.hush)return hush();hush();const id=talk,u=new SpeechSynthesisUtterance([...B.querySelectorAll('h2,.where,[data-say]')].map(e=>e.textContent).join(' '));let ok=false;u.lang=Z?Z.locale:'en-CA';u.rate=.88;
 const fail=()=>{if(id===talk&&!ok&&$('mute'))$('mute').hidden=false};u.onstart=()=>ok=true;u.onend=()=>{if(id===talk)b.textContent=K1.aloud};u.onerror=()=>{if(id===talk){b.textContent=K1.aloud;fail()}};
 $('mute').hidden=true;b.textContent=K1.hush;speechSynthesis.speak(u);setTimeout(()=>{if(id===talk&&!ok){hush();$('mute').hidden=false}},5000)}
const talkBtn=()=>canTalk()?`<button id="aloud">${K1.aloud}</button>`:'',talkNo=()=>`<p class="note" id="mute" hidden>${K1.mute}</p>`;
function kidStop(s,i,c,ttl,tgt,extra,eye){const k=s.body?K1.planets[s.body]:K1.tour[s.id],txt=k[0](c).split('|');s.words=Z?txt.join('').length+70:txt.join(' ').split(' ').length+45;
 const hid=extra&&s.faint?`<p class="note">${K1.washed}</p>`:'';
 return `<div class="row" style="align-items:center;margin-bottom:14px"><button id="all">${Z?Z.all:'All stops'}</button><span class="note">${Z?Z.stopOf(i+1,stops.length):`Stop ${i+1} of ${stops.length}`}</span></div><h2>${ttl}</h2><p class="where">${K1.where(hm(s.ms),near(tgt[1]))} ${K1.fists(tgt[0],nf(tgt[0]))}</p>${pointing(tgt[0])}${eye?`<canvas id="eye" role="img" aria-label="${Z?Z.scope(ttl):ttl+' through a small telescope'}"></canvas>`:''}${txt.map(p=>`<p data-say>${esc(p)}</p>`).join('')}<div class="try"><b data-say>${K1.tryT}</b><p data-say>${esc(k[1])}</p></div>${hid}<div class="row"><button id="got" aria-pressed="${!!S.found[s.id]}">${S.found[s.id]?K1.got:K1.found}</button>${talkBtn()}</div>${talkNo()}`}
const kidKind=o=>o.body==='Sun'?'sun':o.kind==='Moon'?'moon':o.kind==='Planet'?'planet':o.kind==='Star'?'star':o.kind==='Constellation'?'constellation':/galaxy/i.test(o.kind)?'galaxy':/cluster|group/i.test(o.kind)?'cluster':'nebula';
function goStop(i,stay){
 hush(); cur=i;mode='stop';obj=null;if(!stay){playT=0;setRun(false)}const s=stops[i],c={lat:Math.abs(P.lat),alt:s.alt,az:s.az};
 if(s.body){Object.assign(c,info(s.body,s.ms));if(s.body==='Moon')c.phaseName=phaseName(s.ms);if(Z){c.phase=Z.phases[c.phaseName];c.dist=Z.mkm(c.au)}}
 const pk=sPack(s),ttl=esc(sName(s)),txt=pk.say(c).split('|');s.words=Z?txt.join('').length+40:txt.join(' ').split(' ').length+20;
 const mn=info('Moon',s.ms),mv=mul(matrix(s.ms),mn.e.v);let extra='';
 if(s.body!=='Moon'&&mv[2]>0){const v=eqOf(s,s.ms),sep=Math.acos(clamp(v[0]*mn.e.v[0]+v[1]*mn.e.v[1]+v[2]*mn.e.v[2],-1,1))*D;
  if(s.body&&sep<12)extra=Z?Z.nearMoon(Math.max(1,Math.round(sep))):`The Moon is only ${Math.max(1,Math.round(sep))}° away.`;else if(s.faint&&mn.lit>50)extra=Z?Z.washed(mn.lit):`The Moon is up and ${mn.lit}% lit, so this will be hard to see tonight without binoculars.`}
 showSetup(false);const eye=['Moon','Jupiter','Saturn','Venus','Mars'].includes(s.body);
 const tgt=s.at?altaz(mul(matrix(s.ms),byName[s.at[0]].v)):[s.alt,s.az];
 B.innerHTML=(K1?kidStop(s,i,c,ttl,tgt,extra,eye):`<div class="row" style="align-items:center;margin-bottom:14px"><button id="all">${Z?Z.all:'All stops'}</button><span class="note">${Z?Z.stopOf(i+1,stops.length):`Stop ${i+1} of ${stops.length}`}</span></div><h2>${ttl}</h2><p class="where">${Z?Z.where(hm(s.ms),dir(tgt[1]),fists(tgt[0]),Math.round(tgt[0])):`${hm(s.ms)}, look ${dir(tgt[1])}, ${fists(tgt[0])} (${Math.round(tgt[0])}°).`}</p>${eye?`<canvas id="eye" role="img" aria-label="${Z?Z.scope(ttl):ttl+' through a small telescope'}"></canvas><p class="note">${(Z?Z.eye:EYE)[s.body]}</p>`:''}${txt.map(p=>`<p>${esc(p)}</p>`).join('')}${extra?`<p>${extra}</p>`:''}<p class="note">${esc(pk.see)}${Z?'。':'.'}</p>`)+`<div class="bar" ${playing?'':'style="visibility:hidden"'}><i></i></div><div class="row"><button id="prev" ${i?'':'disabled'}>${Z?Z.back:'Back'}</button><button id="auto">${autoT()}</button><button class="go" id="next">${i<stops.length-1?(Z?Z.next:'Next stop'):Z?Z.finish:'Finish'}</button></div>`;
 $('panel').scrollTop=0;if(eye)eyepiece(s.body,s.ms);if(!stay)fly(s,s.ms,s.fov)}
const autoT=()=>playing?(Z?Z.pause:'Pause'):Z?Z.auto:'Auto-play';
const EYE={Moon:'In binoculars, north up.',Jupiter:'In a small telescope at this time, north up, east to the left.',Saturn:'In a small telescope, with tonight\'s ring tilt.',Venus:'Its phase in a small telescope.',Mars:'In a telescope, much enlarged.'};
function eyepiece(b,ms){const c=$('eye'),w=c.clientWidth,h=c.clientHeight,q=devicePixelRatio||1;c.width=w*q;c.height=h*q;const x=c.getContext('2d');x.scale(q,q);const cx=w/2,cy=h/2,T=A.MakeTime(new Date(ms)),i=A.Illumination(b,T);
 const limb=()=>{/* position angle of the bright limb, north up and east left */const m=bodyEq(b,ms),s=bodyEq('Sun',ms),da=(s.ra-m.ra)*R,ds=s.dec*R,dm=m.dec*R;const pa=Math.atan2(Math.cos(ds)*Math.sin(da),Math.sin(ds)*Math.cos(dm)-Math.cos(ds)*Math.sin(dm)*Math.cos(da));return Math.atan2(-Math.cos(pa),-Math.sin(pa))};
 if(b==='Moon')moonFace(x,cx,cy,60,i.phase_fraction,limb(),0);
 if(b==='Venus')phaseDisc(x,cx,cy,36,i.phase_fraction,limb(),'#fffbe8','#0d1c22');
 if(b==='Mars'){phaseDisc(x,cx,cy,36,i.phase_fraction,limb(),'#e58a5e','#1c1512');}
 if(b==='Saturn'){const r=30,k=Math.abs(Math.sin(i.ring_tilt*R)),half=(a,z)=>{x.lineWidth=11;x.strokeStyle='#d9c08a';x.beginPath();x.save();x.scale(1,1);x.ellipse(0,0,r*1.98,Math.max(.4,r*1.98*k),0,a,z);x.restore();x.lineWidth=Math.max(1.6,14*k);x.stroke()};x.translate(cx,cy);x.rotate(-.12);half(Math.PI,2*Math.PI);x.fillStyle='#f1d99c';x.beginPath();x.ellipse(0,0,r,r*.9,0,0,7);x.fill();x.fillStyle='rgba(170,130,70,.28)';x.fillRect(-r*.95,-9,r*1.9,5);x.fillRect(-r*.9,8,r*1.8,4);half(0,Math.PI)}
 if(b==='Jupiter'){const e=bodyEq(b,ms),d=e.v,E=[-Math.sin(e.ra*R),Math.cos(e.ra*R),0],N=[-Math.sin(e.dec*R)*Math.cos(e.ra*R),-Math.sin(e.dec*R)*Math.sin(e.ra*R),Math.cos(e.dec*R)],j=A.JupiterMoons(A.MakeTime(new Date(ms-e.dist*499005))),RJ=71492/149597870.7,k=(w/2-16)/27.5,dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],r=Math.max(k,6);
  x.fillStyle='#ffeccb';x.beginPath();x.arc(cx,cy,r,0,7);x.fill();x.fillStyle='#b98a5e';x.fillRect(cx-r*.9,cy-r*.42,r*1.8,1.6);x.fillRect(cx-r*.9,cy+r*.2,r*1.8,1.6);let last=[-99,-99];
  for(const [n,m] of [['Io',j.io],['Europa',j.europa],['Ganymede',j.ganymede],['Callisto',j.callisto]].map(([n,m])=>{const v=[m.x/RJ,m.y/RJ,m.z/RJ];return [Z?Z.moons[n]:n,{x:-dot(v,E),y:-dot(v,N),z:dot(v,d)}]}).sort((a,b)=>a[1].x-b[1].x)){if(Math.hypot(m.x,m.y)<1)continue;const px=cx+m.x*k,py=cy+m.y*k;x.fillStyle='#fff';x.beginPath();x.arc(px,py,2,0,7);x.fill();x.font=`13px ${BODYF}`;x.fillStyle='#a9c6c4';const tw=x.measureText(n).width,lx=clamp(px-tw/2,22,w-22-tw);let ly=py+22;if(lx<last[0]+6&&last[1]>0)ly=py-14;x.fillText(n,lx,ly);last=ly>py?[lx+tw,1]:last}}
}
function showObj(o){hush();playing=false;mode='obj';obj=o;cur=-1;showSetup(false);track=o;const [alt,az]=where(o,t),q=o.body?bodyEq(o.body,t):o;
 let rows=[['Direction',Z?`${dir(az)}，${alt>0?Z.up(Math.round(alt)):Z.below}`:`${dir(az)}, ${alt>0?Math.round(alt)+'° up':'below the horizon'}`]];
 let body=o.body;if(!body){A.DefineStar('Star1',o.ra/15,o.dec,1000);body='Star1'}
 const T=A.MakeTime(new Date(t)),ri=A.SearchRiseSet(body,obs,1,T,1.1),se=A.SearchRiseSet(body,obs,-1,T,1.1),tr=A.SearchHourAngle(body,obs,0,T,1);
 if(o.kind!=='Constellation'){rows.push(ri?['Next rises',hm(+ri.time?+ri.time:+ri.date)]:['Rises',se?'':alt>0?(Z?Z.alwaysUp:'Always up here'):Z?Z.neverUp:'Never rises here']);if(se)rows.push(['Next sets',hm(+se.date)])}
 rows.push(['Highest',Z?`${hm(+tr.time.date)}，${tr.hor.altitude>0?Z.up(Math.round(tr.hor.altitude)):Z.below}`:`${hm(+tr.time.date)}, ${tr.hor.altitude>0?Math.round(tr.hor.altitude)+'° up':'still below the horizon'}`]);
 if(o.kind!=='Constellation')rows.push(['In',(c=>Z?Z.cons[c.symbol]:c.name)(A.Constellation(q.ra/15,q.dec))]);
 const mag=o.body?ephem().b[o.body].mag:o.mag;if(mag!=null)rows.push(['Magnitude',mag.toFixed(1)+(mag>6?(Z?Z.tooFaint:' (too faint for the naked eye)'):'')]);
 let kind=o.kind,line='';if(o.body){const i=info(o.body,t);rows.push(['Distance',Z?(o.body==='Moon'?Z.km(i.km):Z.mkm(i.au)):o.body==='Moon'?`${Math.round(i.km).toLocaleString('en-CA')} km`:`${i.au.toLocaleString('en-CA')} million km`]);if(o.body!=='Sun')rows.push(['Sunlit',i.lit+'%'])}
 else if(o.kind==='Star'){const f=STARFACTS[o.name],[g,c]=o.des.split(' '),k=g[0];if(o.name)kind=GR[k]?`Star, ${GR[k]}${g.slice(1)} in ${conName[c]||c}`:'Star';if(f){rows.push(['Distance',Z?Z.ly(f[0]):`about ${f[0].toLocaleString('en-CA')} light-years`]);line=Z?Z.starfacts[o.name]:f[1]}}
 else if(o.mean){kind='Constellation';line=o.mean!==o.name?`The name means ${o.mean}.`:''}else if(o.des!==o.name)kind+=', '+o.des;
 if(Z){kind=Z.kinds[o.kind]||o.kind;if(o.kind==='Constellation')line='';if(o.des&&!/^HIP/.test(o.des)){const [g,c]=o.des.split(' ');kind+='，'+(o.i!=null?`${Z.cons[c]||c} ${g}`:o.des)}if(o.name&&o.name!==nm(o))rows.push(['Other name',o.name])}
 else{const z=PACKS['zh-Hans'],w=o.body?z.bodies[o.body]:o.i!=null?z.over[o.name]||z.stars[o.i]:o.kind==='Constellation'?z.cons[o.id]:z.dso[o.des];if(w)rows.push(['Chinese name',w])}
 const i=stops.findIndex(s=>o.body?s.body===o.body:s.mark&&Math.abs(s.ra-o.ra)<1.2&&Math.abs(s.dec-o.dec)<1||o.kind==='Constellation'&&s.cons[0]===o.id||s.ring.includes(o.name));
 const kk=K1&&K1.kinds[kidKind(o)],rise=ri?hm(+ri.date):'';
 B.innerHTML=K1?`<div class="row" style="margin-bottom:14px"><button id="all">${Z?Z.all:'All stops'}</button></div><h2>${esc(nm(o))}</h2><p class="where">${kk[0]}</p><p data-say>${kk[1]}</p>${!Z&&o.mean&&o.mean!==o.name?`<p data-say>Its name means ${esc(o.mean)}.</p>`:''}${o.body==='Sun'?'':alt>3?`<p data-say>${K1.upNow(near(az),nf(alt))}</p>${pointing(alt)}`:`<p data-say>${K1.low} ${rise?K1.rises(rise):''}</p>`}<div class="row">${i>=0?`<button class="go" data-stop="${i}">${Z?Z.see:'See the tour stop'}</button>`:''}${talkBtn()}</div>${talkNo()}`:`<div class="row" style="margin-bottom:14px"><button id="all">${Z?Z.all:'All stops'}</button></div><h2>${esc(nm(o))}</h2><p class="where">${esc(kind)}</p>${line?`<p>${esc(line)}</p>`:''}<dl>${rows.filter(r=>r[1]).map(r=>`<dt>${Z?Z.rows[r[0]]:r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl><div class="row"><button class="go" id="centre">${Z?Z.centre:'Centre it'}</button>${i>=0?`<button data-stop="${i}">${Z?Z.see:'See the tour stop'}</button>`:''}</div>`;$('panel').scrollTop=0;dirty=true}
function look(o){showObj(o);const [alt]=where(o,t);let ms=t;
 if(alt<4){/* move to a time tonight when it is up */for(let x=night.from;x<=night.to;x+=10*MIN)if(where(o,x)[0]>12){ms=x;break}}
 if(where(o,ms)[0]>0){fly(o,ms,o.kind==='Constellation'?52:44);t=ms;showObj(o);if(anim)t=anim.a.t}else{track=null;B.querySelector('.where').insertAdjacentHTML('afterend',`<p>${Z?Z.noShow:'It does not come into view from here on this night.'}</p>`)}}
B.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.stop)return goStop(+b.dataset.stop);if(b.dataset.find)return look(found[+b.dataset.find]);
 ({all:home,prev:()=>goStop(cur-1),next:()=>cur<stops.length-1?goStop(cur+1):home(true),got:()=>{const s=stops[cur],v=!S.found[s.id];v?S.found[s.id]=1:delete S.found[s.id];save();$('got').setAttribute('aria-pressed',v);$('got').textContent=v?K1.got:K1.found},aloud:speak,centre:()=>look(obj),auto:()=>{playing=!playing;playT=0;$('auto').textContent=autoT();document.querySelector('.bar').style.visibility=playing?'visible':'hidden'}})[b.id]?.()});
$('start').onclick=()=>goStop(0);
let found=[];
const ALL=[...BOD,...STAR.filter(s=>s.name||PACKS['zh-Hans'].stars[s.i]),...CON,...DSO],norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/^the /,'');
$('find').addEventListener('input',e=>{const q=norm(e.target.value.trim());if(!q)return home();
 const zs=Object.values(PACKS),z=o=>[o.name,o.des,o.mean,...(o.alias??=zs.flatMap(k=>o.body?[k.bodies[o.body]]:o.kind==='Constellation'?[k.cons[o.id]]:o.i!=null?[k.over[o.name],k.stars[o.i]]:[k.dso[o.des]]))].filter(Boolean).map(norm);found=ALL.map(o=>{const n=z(o),k=n.some(x=>x===q)?0:n.some(x=>x.startsWith(q))?1:n.some(x=>x.includes(q))?2:9;return [k,o]}).filter(x=>x[0]<9).sort((a,b)=>a[0]-b[0]||(a[1].kind==='Star')-(b[1].kind==='Star')).slice(0,12).map(x=>x[1]);
 B.innerHTML=found.length?`<ul>${found.map((o,i)=>`<li><button data-find="${i}" style="grid-template-columns:1fr auto"><b>${esc(nm(o))}</b><span>${esc(Z?Z.kinds[o.kind]||o.kind:o.kind)}</span></button></li>`).join('')}</ul>`:Z?`<p>${Z.noFind}</p>`:`<p>Nothing by that name. Try a bright star, a planet, a constellation or a Messier number such as M42.</p>`});
$('find').addEventListener('keydown',e=>{if(e.key==='Enter'&&found[0]&&e.target.value.trim())look(found[0])});

/* ---------- timeline ---------- */
function timeUI(){$('clock').textContent=hm(t);const s=$('slide');if(document.activeElement!==s||anim||running)s.value=t;s.setAttribute('aria-valuetext',hm(t));
 const a=Math.asin(ephem().b.Sun.h[2])*D;$('phase').textContent=(Z?Z.light:['Daylight','Bright twilight','Twilight, brightest stars out','Last of the twilight','Fully dark'])[a>-.83?0:a>-6?1:a>-12?2:a>-18?3:4]}
function band(){const c=$('band'),w=c.clientWidth;c.width=w;c.height=18;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,w,0),n=night,f=ms=>(ms-n.from)/(n.to-n.from);
 const col=a=>a>-.8?'#9fc7cf':a>-6?'#b98078':a>-12?'#5b5a72':a>-18?'#28485a':'#14323c';for(const [ms,a] of n.sm){const k=f(ms);if(k>=0&&k<=1)g.addColorStop(k,col(a))}x.fillStyle=g;x.fillRect(0,0,w,18);
 $('slide').min=n.from;$('slide').max=n.to;$('slide').value=t;
 $('ticks').innerHTML=stops.map(s=>`<i style="left:calc(7px + (100% - 14px)*${f(s.ms).toFixed(4)})"></i>`).join('');
 const hrs=[],every=(n.to-n.from)/HR>w/75?(w<420?4:3):w<700?2:1;for(let i=0;i<=24;i++){const ms=n.noon+i*HR;if(f(ms)>.03&&f(ms)<.97&&i%every===0)hrs.push(ms)}
 $('marks').innerHTML=hrs.map(ms=>`<span style="left:calc(7px + (100% - 14px)*${f(ms).toFixed(4)})">${fmt(ms,{hour:'numeric'}).replace(/\./g,'')}</span>`).join('')}
function setRun(v){running=v;$('run').setAttribute('aria-pressed',v);$('run').textContent=Z?Z.run(v):v?'Stop':'Run the night'}
$('slide').addEventListener('input',e=>{playing=false;anim=null;setRun(false);t=+e.target.value;if(track)follow();timeUI();dirty=true});
$('run').onclick=()=>{playing=false;if(!running&&t>=night.to-MIN)t=night.from;anim=null;setRun(!running)};
$('now').onclick=()=>{setRun(false);anim=null;if(!isTonight()){$('date').value=tonight();pickNight()}t=Date.now();home();timeUI()};
function pickNight(first){setNight($('date').value||tonight());buildTour();facts();const n=Date.now();t=isTonight()&&n>night.win[0]&&n<night.win[1]?n:Math.min(night.win[0]+20*MIN,night.win[1]);home();band();timeUI();
 const s=stops.find(x=>x.body)||stops[1]||stops[0];const [,z]=where(s,t);cam.az=z;cam.alt=27;cam.fov=88;dirty=true}

/* ---------- controls ---------- */
/* Fixed wording: English lives in the HTML and is remembered here so the switch can go back to it */
const fixed=[...document.querySelectorAll('[data-t]')].map(e=>[e,e.dataset.t,e.dataset.a||'',e.dataset.a?e.getAttribute(e.dataset.a):e.textContent]);
const ICON=['<path d="M20 6v28M6 20h28M20 6l-4 4M20 6l4 4M20 34l-4-4M20 34l4-4M6 20l4-4M6 20l4 4M34 20l-4-4M34 20l-4 4"/>','<path d="M20 5l4 10 11 .6-8.600 7 3 10.600L20 27l-9.400 6.200 3-10.600L5 15.600 16 15z"/>','<path d="M4 20h32"/><rect x="21" y="10" width="7" height="20" rx="3.500" fill="#ff8f73" stroke="none"/>','<rect x="3" y="10" width="34" height="20" rx="5" fill="#ff8f73" stroke="none"/><path d="M17 15l7 5-7 5z" fill="#2a0f08" stroke="none"/>'];
function words(){
 Z=PACKS[S.lang]||null;K1=S.kids?(Z?Z.kid:KIDS):null;document.body.classList.toggle('kid',!!K1);$('kids').textContent=(Z?Z.kid:KIDS).on;$('kids').setAttribute('aria-pressed',!!K1);
 $('how').innerHTML=K1?`<h3>${K1.howT}</h3>${[3,0,1,2].map(i=>`<p><svg viewBox="0 0 40 40" aria-hidden="true">${ICON[i]}</svg>${K1.how[i]}</p>`).join('')}`:'';document.documentElement.lang=S.lang;document.title=Z?Z.title(true,''):"Tonight's sky planetarium";
 for(const [e,k,a,en] of fixed){const v=Z?Z.ui[k]:en;a?e.setAttribute(a,v):e.textContent=v}
 for(const b of $('lang').children)b.setAttribute('aria-pressed',b.dataset.l===S.lang);
 $('place').innerHTML=PLACES.map(p=>`<option value="${p[0]}">${Z?Z.places[p[0]]:p[0]}</option>`).join('')+`<option value="custom">${Z?Z.ui.custom:'My own coordinates'}</option>`;
 for(const [k,n] of TOOLS){$('t-'+k).textContent=K1?.tools[k]||(Z?Z.ui[k]:n);$('t-'+k).hidden=!!K1&&!K1.tools[k]}if(K1)$('start').textContent=K1.start;setRun(running)}
$('lang').innerHTML=LANG.map(([l,n])=>`<button data-l="${l}" lang="${l}">${n}</button>`).join('');
$('kids').onclick=()=>{S.kids=!S.kids;save();relabel()};
$('lang').onclick=e=>{const l=e.target.dataset.l;if(!l||l===S.lang)return;S.lang=l;save();relabel()};
function relabel(){words();placeUI();facts();band();timeUI();const y=$('panel').scrollTop;
 if(mode==='stop')goStop(cur,true);else if(mode==='obj'){const k=track;showObj(obj);track=k}else if($('find').value.trim())$('find').dispatchEvent(new Event('input'));else home();$('panel').scrollTop=y;dirty=true}
function placeUI(){$('place').value=S.place;$('custom').hidden=S.place!=='custom';$('lat').value=S.lat;$('lon').value=S.lon}
$('place').onchange=e=>{S.place=e.target.value;save();const was=isTonight();placeUI();setPlace();if(was)$('date').value=tonight();pickNight()};
for(const i of ['lat','lon'])$(i).onchange=e=>{const v=+e.target.value;if(e.target.value===''||!isFinite(v))return placeUI();S[i]=clamp(v,i==='lat'?-89:-180,i==='lat'?89:180);save();placeUI();setPlace();pickNight()};
$('date').onchange=()=>{if(/^(1[89]|2[01])\d\d-/.test($('date').value))pickNight()};
$('tools').innerHTML=TOOLS.map(([k,n])=>`<button id="t-${k}" aria-pressed="${S[k]}">${n}</button>`).join('');
$('tools').onclick=e=>{const b=e.target.closest('button');if(!b)return;const k=b.id.slice(2);S[k]=!S[k];b.setAttribute('aria-pressed',S[k]);$('red').hidden=!S.red;save();dirty=true};
$('red').hidden=!S.red;
const zoomBy=k=>{if(anim)return;cam.fov=clamp(cam.fov*k,6,130);dirty=true};
$('zin').onclick=()=>zoomBy(.75);$('zout').onclick=()=>zoomBy(1.33);
const pts=new Map;let moved=0,pinch=0;
ov.addEventListener('pointerdown',e=>{ov.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.offsetX,e.offsetY]);if(pts.size===1)moved=0;else moved=99;pinch=0;ov.classList.add('drag')});
ov.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p){const h=hit(e.offsetX,e.offsetY,16);ov.style.cursor=h?'pointer':'';return}
 const dx=e.offsetX-p[0],dy=e.offsetY-p[1];pts.set(e.pointerId,[e.offsetX,e.offsetY]);moved+=Math.abs(dx)+Math.abs(dy);if(moved<5)return;
 if(anim){t=anim.ms;anim=null;timeUI()}track=null;playing&&(playing=false,$('auto')&&($('auto').textContent=autoT()));
 if(pts.size===2){const [a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)zoomBy(pinch/d);pinch=d;return}
 cam.az=(cam.az-dx/K*D/Math.max(.25,Math.cos(cam.alt*R))+360)%360;cam.alt=clamp(cam.alt+dy/K*D,-4,89);dirty=true});
const end=e=>{const p=pts.get(e.pointerId);pts.delete(e.pointerId);if(!pts.size)ov.classList.remove('drag');if(e.type==='pointerup'&&p&&moved<5){const h=hit(p[0],p[1],e.pointerType==='mouse'?16:26);if(h)showObj(h)}};
ov.addEventListener('pointerup',end);ov.addEventListener('pointercancel',end);
function hit(x,y,m){let best=null,s=1e9;for(const [a,b,o,mag,r] of hits){const d=Math.hypot(a-x,b-y);if(d>m+r*.5)continue;const v=d+mag*2.2;if(v<s){s=v;best=o}}return best}
ov.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(clamp(e.deltaY,-120,120)*.0015))},{passive:false});
ov.addEventListener('keydown',e=>{const s=cam.fov/12,m={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,s],ArrowDown:[0,-s]}[e.key];if(m){e.preventDefault();track=null;anim=null;cam.az=(cam.az+m[0]+360)%360;cam.alt=clamp(cam.alt+m[1],-4,89);dirty=true}else if(e.key==='+'||e.key==='=')zoomBy(.8);else if(e.key==='-')zoomBy(1.25)});
const size=new ResizeObserver(()=>{W=$('sky').clientWidth||1;H=$('sky').clientHeight||1;dpr=Math.min(devicePixelRatio||1,2);ov.width=W*dpr;ov.height=H*dpr;const g=Math.min(dpr,1.5);gc.width=W*g;gc.height=H*g;if(night)band();dirty=true});

/* ---------- start, and carry on after a new version ---------- */
const boot=d=>{words();setPlace();placeUI();$('date').value=d.date||tonight();pickNight();if(d.t){t=d.t;Object.assign(cam,d.cam);if(d.stop>=0&&stops[d.stop])goStop(d.stop);timeUI()}size.observe($('sky'));document.fonts?.ready.then(()=>dirty=true);requestAnimationFrame(frame)};
window.claude?.hot?.snapshot(()=>({date:night.date,t,cam:{...cam},stop:cur}));
window.claude?.hot?.ready?window.claude.hot.ready(d=>boot(d||{})):boot({});
}
