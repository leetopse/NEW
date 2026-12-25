import * as THREE from 'three';
import {EffectComposer} from './lib/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from './lib/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from './lib/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from './lib/jsm/postprocessing/OutputPass.js';
import {RoundedBoxGeometry} from './lib/jsm/geometries/RoundedBoxGeometry.js';
import * as W from './world.js';
import * as A from './actors.js';
import {CHAPTERS,ENDINGS} from './story.js';
import {sfx,audio,ambience} from './sound.js';

const $=i=>document.getElementById(i),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),cl=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0];
let touch=matchMedia('(pointer:coarse)').matches;
/* ---------- 설정과 저장 ---------- */
let S={ch:0,load:null,diff:1,q:touch?1:2,sens:1,mute:false,ends:[]};
try{S=Object.assign(S,JSON.parse(localStorage.getItem('last-flight-icn')||'{}'));}catch(e){}
const keep=()=>{try{localStorage.setItem('last-flight-icn',JSON.stringify(S));}catch(e){}};
const DIFF=[{n:'쉬움',dmg:.55,hp:.8,run:.10,hun:.75},{n:'보통',dmg:1,hp:1,run:.2,hun:1},{n:'어려움',dmg:1.45,hp:1.2,run:.34,hun:1.3}];
const dif=()=>DIFF[S.diff];

/* ---------- 화면 준비 ---------- */
const R=new THREE.WebGLRenderer({canvas:$('c'),antialias:S.q<2,powerPreference:'high-performance'});
R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.18;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;R.autoClear=false;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(72,1,.06,170);cam.rotation.order='YXZ';scene.add(cam);
const vs=new THREE.Scene(),vc=new THREE.PerspectiveCamera(52,1,.01,6);
const hemi=new THREE.HemisphereLight(0xffffff,0x333333,.4);scene.add(hemi);
const moon=new THREE.DirectionalLight(0x9db8e0,0);moon.position.set(-20,40,18);scene.add(moon);
const torch=new THREE.SpotLight(0xfff3dc,0,42,.50,.62,1.7);torch.castShadow=true;torch.shadow.mapSize.set(1024,1024);torch.shadow.camera.near=.35;torch.shadow.camera.far=40;torch.shadow.bias=-.0012;torch.shadow.normalBias=.03;scene.add(torch,torch.target);
const flash=new THREE.PointLight(0xffc27a,0,16,2);scene.add(flash);
const vh=new THREE.HemisphereLight(0xdfe8f5,0x4a4640,.7),vl=new THREE.DirectionalLight(0xfff0d8,1.2);vl.position.set(-.6,1.4,.8);vs.add(vh,vl);
let pool=[],comp=null,bloom,mir=null,small=false;
function env(){const s=new THREE.Scene();s.background=new THREE.Color(.05,.06,.08);const b=(x,y,z,w,h,d,v)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color:new THREE.Color(v,v*.97,v*.92)}));m.position.set(x,y,z);s.add(m);};for(let i=-3;i<=3;i++){b(i*3,6,-3,1.6,.1,.4,7);b(i*3,6,3,1.6,.1,.4,7);}b(0,-3,0,40,.1,40,.10);b(-12,1,0,.1,6,18,.28);b(12,1,0,.1,6,18,.18);const p=new THREE.PMREMGenerator(R),t=p.fromScene(s,.03).texture;scene.environment=vs.environment=t;vs.environmentIntensity=.55;}
function quality(q){
  S.q=q;small=q<2;for(const l of pool)scene.remove(l);pool=[];const n=[2,3,6][q];for(let i=0;i<n;i++){const l=new THREE.PointLight(0xffffff,0,13,2);l.u=null;l.k=0;scene.add(l);pool.push(l);}
  torch.shadow.mapSize.setScalar([512,768,1536][q]);if(torch.shadow.map){torch.shadow.map.dispose();torch.shadow.map=null;}torch.castShadow=q>0;
  if(comp){comp.dispose();comp=null;}if(q===2){const rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:4});comp=new EffectComposer(R,rt);comp.addPass(new RenderPass(scene,cam));const g=new RenderPass(vs,vc);g.clear=false;g.clearDepth=true;comp.addPass(g);bloom=new UnrealBloomPass(new THREE.Vector2(4,4),.20,.5,1.2);comp.addPass(bloom);comp.addPass(new OutputPass());}
  if(!mir&&q===2){mir=new THREE.WebGLRenderTarget(512,512,{type:THREE.HalfFloatType});}
  U.on.value=q===2?1:0;size();
}
function size(){const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio||1,[1,1.3,1.75][S.q]);R.setPixelRatio(d);R.setSize(w,h,false);const p=w<h;cam.aspect=vc.aspect=w/h;cam.userData.fov=p?84:70;vc.fov=p?66:50;vc.updateProjectionMatrix();if(comp){comp.setPixelRatio(d);comp.setSize(w,h);}if(mir)mir.setSize(Math.round(w*d*.5),Math.round(h*d*.5));}
addEventListener('resize',size);
/* 바닥에 비치는 모습: 거울 카메라로 한 번 더 그려 바닥 재질에 섞는다 */
const U={tRef:{value:null},mRef:{value:new THREE.Matrix4()},on:{value:0}},mc=new THREE.PerspectiveCamera();
function glossy(m){m.onBeforeCompile=s=>{Object.assign(s.uniforms,{tRef:U.tRef,mRef:U.mRef,uOn:U.on});s.vertexShader='uniform mat4 mRef;varying vec4 vRef;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvRef=mRef*modelMatrix*vec4(transformed,1.);');
  s.fragmentShader='uniform sampler2D tRef;uniform float uOn;varying vec4 vRef;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  if(uOn>.5){vec2 q=vRef.xy/vRef.w;float rg=clamp(roughnessFactor*1.25-.12,0.,1.);float sp=mix(.0012,.014,rg);vec3 c=vec3(0.);float w=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){float k=1.-.16*float(i*i+j*j)*.5;k=max(k,.12);c+=min(texture2D(tRef,q+vec2(float(i)*sp*.6,float(j)*sp*1.7)).rgb,vec3(3.))*k;w+=k;}c/=w;float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);totalEmissiveRadiance+=c*mix(.10,.62,fr)*(1.-rg*.62);}`);};m.needsUpdate=true;}
function mirror(){if(!mir||S.q<2||!G||!G.k.floorMat)return;mc.fov=cam.fov;mc.aspect=cam.aspect;mc.near=.1;mc.far=90;mc.updateProjectionMatrix();const p=cam.getWorldPosition(V()),d=cam.getWorldDirection(V());mc.position.set(p.x,-p.y,p.z);mc.up.set(0,-1,0);mc.lookAt(p.x+d.x,-p.y-d.y,p.z+d.z);mc.updateMatrixWorld();
  U.mRef.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
  const hid=G.under;for(const o of hid)o.visible=false;const s=R.shadowMap.autoUpdate;R.shadowMap.autoUpdate=false;U.on.value=0;const old=R.getRenderTarget();R.setRenderTarget(mir);R.clear();R.render(scene,mc);R.setRenderTarget(old);R.shadowMap.autoUpdate=s;for(const o of hid)o.visible=true;U.on.value=1;U.tRef.value=mir.texture;}

/* ---------- 무기 모양 ---------- */
const GM={};let hands={};
function guns(){
  const S3=THREE.MeshStandardMaterial,m={met:new S3({color:0x23262b,roughness:.36,metalness:.85}),pol:new S3({color:0x15171a,roughness:.7,metalness:.1}),st:new S3({color:0x8d959c,roughness:.28,metalness:1}),wd:W.M.wood,gl:new S3({color:0x4a4d52,roughness:.9}),sl:new S3({color:0x3f5474,roughness:.95}),rf:new S3({color:0xcfd6da,roughness:.35,metalness:.4}),br:new S3({color:0xb08a3c,roughness:.3,metalness:.9})};
  const rb=(g,mt,x,y,z,w,h,d,r=.004,rx=0,ry=0,rz=0)=>{const q=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2.1,h/2.1,d/2.1)),mt);q.position.set(x,y,z);q.rotation.set(rx,ry,rz);g.add(q);return q;},cy=(g,mt,x,y,z,r,l,r2=r)=>{const q=new THREE.Mesh(new THREE.CylinderGeometry(r2,r,l,18),mt);q.position.set(x,y,z);q.rotation.x=-Math.PI/2;g.add(q);return q;};
  const cap=(g,mt,x,y,z,r,l,rx,ry,rz)=>{const q=new THREE.Mesh(new THREE.CapsuleGeometry(r,l,5,10),mt);q.position.set(x,y,z);q.rotation.set(rx,ry,rz);g.add(q);return q;};
  /* 손: 손잡이를 감싸 쥔 손(fore=false)과 총열을 받친 손(fore=true) */
  const hand=(g,x,y,z,s,rot,fore)=>{const h=new THREE.Group();
    for(let i=0;i<4;i++){const t=new THREE.TorusGeometry(fore?.0265:.0205,.0098-.0006*i,10,20,Math.PI*(fore?.98:1.12)),q=new THREE.Mesh(t,m.gl),tip=new THREE.Mesh(new THREE.SphereGeometry(.0098-.0006*i,10,8),m.gl);const e=Math.PI*(fore?.98:1.12),r=fore?.0265:.0205;tip.position.set(Math.cos(e)*r,Math.sin(e)*r,0);q.add(tip);if(fore){q.rotation.z=-Math.PI*.80;q.position.set(0,.004,-.036+i*.0205);}else{q.rotation.x=-Math.PI/2;q.scale.set(s,1.3,1);q.position.set(0,.026-i*.0195,-.004);}h.add(q);}
    if(fore){rb(h,m.gl,-.006,-.026,-.004,.046,.026,.088,.012);cap(h,m.gl,-.029,.004,-.020,.0105,.040,Math.PI/2,0,0);}else{rb(h,m.gl,s*.016,-.004,.016,.026,.082,.052,.012);cap(h,m.gl,-s*.016,.040,-.012,.0105,.036,Math.PI/2,0,0);}
    const a=new THREE.Group(),c=new THREE.Mesh(new THREE.CylinderGeometry(.030,.043,.36,22),m.sl);c.position.z=.235;c.rotation.x=Math.PI/2;a.add(c);const c2=new THREE.Mesh(new THREE.CylinderGeometry(.0345,.0365,.026,22),m.rf);c2.position.z=.15;c2.rotation.x=Math.PI/2;a.add(c2);const c3=new THREE.Mesh(new THREE.CylinderGeometry(.027,.032,.05,20),m.gl);c3.position.z=.045;c3.rotation.x=Math.PI/2;a.add(c3);a.rotation.set(rot[0],rot[1],0,'YXZ');a.position.set(fore?-.008:s*.014,fore?-.030:-.022,fore?.024:.020);h.add(a);h.position.set(x,y,z);g.add(h);return h;};
  { const g=new THREE.Group(),sl=new THREE.Group();rb(sl,m.met,0,.012,-.075,.027,.031,.19,.005);for(let i=0;i<6;i++)rb(sl,m.pol,0,.012,-.002-i*.0065,.0282,.026,.0022,.001);rb(sl,m.pol,0,.0305,.010,.018,.007,.008,.001);rb(sl,m.st,0,.031,-.160,.004,.007,.007,.001);rb(sl,m.st,.0136,.018,-.075,.001,.012,.03,.0004);cy(sl,m.st,0,.013,-.172,.0068,.012);g.add(sl);rb(g,m.pol,0,-.016,-.075,.025,.025,.17,.005);rb(g,m.pol,0,-.066,.004,.027,.095,.044,.009,.20);const t=new THREE.Mesh(new THREE.TorusGeometry(.019,.0035,8,18,Math.PI),m.pol);t.position.set(0,-.029,-.045);t.rotation.set(0,Math.PI/2,Math.PI);g.add(t);rb(g,m.st,0,-.036,-.040,.005,.018,.005,.002,.3);const mg=rb(g,m.met,0,-.116,.013,.024,.012,.046,.003,.20);hand(g,.002,-.060,.006,1,[.42,.16]);{const l=hand(g,-.006,-.074,-.006,-1,[.52,-.62]);l.scale.setScalar(1.12);}g.userData={sl,mg,muz:V(0,.013,-.19),hip:V(.105,-.115,-.44),ads:V(0,-.0365,-.36),kick:1};GM.pistol=g;}
  { const g=new THREE.Group();cy(g,m.met,0,.018,-.40,.0118,.56);cy(g,m.met,0,-.010,-.36,.0112,.46);rb(g,m.met,0,.004,-.04,.034,.062,.20,.008);rb(g,m.pol,.0172,.008,-.05,.001,.024,.07,.0004);const pm=new THREE.Group();rb(pm,m.wd,0,-.010,-.30,.040,.040,.15,.012);for(let i=0;i<6;i++)rb(pm,m.pol,0,-.010,-.25-i*.02,.0408,.0408,.002,.012);g.add(pm);rb(g,m.wd,0,-.052,.16,.034,.074,.24,.012,.20);rb(g,m.wd,0,-.034,.055,.032,.045,.075,.012,.42);rb(g,m.pol,0,-.078,.283,.036,.095,.012,.004,.06);const t=new THREE.Mesh(new THREE.TorusGeometry(.021,.0035,8,18,Math.PI),m.met);t.position.set(0,-.028,-.008);t.rotation.set(0,Math.PI/2,Math.PI);g.add(t);rb(g,m.st,0,.033,-.67,.004,.008,.006,.001);hand(g,.002,-.052,.062,1,[.55,.20]);hand(pm,0,-.010,-.30,-1,[.62,-.50],true);g.userData={pm,muz:V(0,.018,-.69),hip:V(.120,-.128,-.42),ads:V(0,-.0415,-.30),kick:2.6};GM.shotgun=g;}
  { const g=new THREE.Group();rb(g,m.met,0,.004,-.06,.036,.056,.26,.006);rb(g,m.pol,0,.002,-.30,.040,.044,.23,.010);for(let i=0;i<7;i++)rb(g,m.met,0,.026,-.20-i*.030,.020,.006,.014,.001);cy(g,m.met,0,.004,-.50,.0085,.18);cy(g,m.met,0,.004,-.605,.0125,.05);const mg=new THREE.Group();rb(mg,m.met,0,-.080,-.108,.022,.12,.052,.005,-.16);g.add(mg);rb(g,m.pol,0,-.056,.022,.028,.085,.036,.010,.32);rb(g,m.pol,0,-.010,.15,.030,.040,.20,.008);rb(g,m.pol,0,-.026,.235,.032,.105,.035,.008);rb(g,m.met,0,.052,-.055,.030,.030,.055,.005);const rd=new THREE.Mesh(new THREE.CircleGeometry(.0012,12),new THREE.MeshBasicMaterial({color:0xff3a2a}));rd.position.set(0,.0545,-.0815);const gl=new THREE.Mesh(new THREE.PlaneGeometry(.022,.022),new THREE.MeshBasicMaterial({color:0x86b4c8,transparent:true,opacity:.09}));gl.position.set(0,.0545,-.082);g.add(gl,rd);for(const q of [-.0135,.0135])rb(g,m.met,q,.0545,-.07,.003,.032,.034,.001);rb(g,m.met,0,.071,-.07,.030,.003,.034,.001);g.children.filter(c=>c.position.y===.052).forEach(c=>c.visible=false);rb(g,m.met,0,.037,-.062,.024,.008,.05,.002);rb(g,m.st,.0185,.012,-.05,.001,.014,.05,.0004);hand(g,.002,-.054,.022,1,[.55,.20]);hand(g,0,.002,-.29,-1,[.62,-.50],true);g.userData={mg,muz:V(0,.004,-.64),hip:V(.112,-.122,-.42),ads:V(0,-.0545,-.30),kick:.75};GM.rifle=g;}
  const fg=new THREE.Group();hand(fg,-.012,-.05,0,-1,[.55,-.35]);hands.food=fg;fg.visible=false;vs.add(fg);
  const c=W.canvas(128,128,g=>{g.translate(64,64);const q=g.createRadialGradient(0,0,0,0,0,60);q.addColorStop(0,'rgba(255,250,220,1)');q.addColorStop(.25,'rgba(255,200,90,.9)');q.addColorStop(1,'rgba(255,110,20,0)');g.fillStyle=q;for(let i=0;i<7;i++){g.rotate(Math.PI*2/7);g.beginPath();g.moveTo(-9,0);g.lineTo(0,-60);g.lineTo(9,0);g.fill();}g.beginPath();g.arc(0,0,26,0,7);g.fill();});
  const ft=new THREE.CanvasTexture(c);ft.colorSpace=THREE.SRGBColorSpace;hands.mz=new THREE.Mesh(new THREE.PlaneGeometry(.2,.2),new THREE.MeshBasicMaterial({map:ft,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,color:new THREE.Color(3,2.6,2)}));hands.mz.visible=false;
  for(const k in GM){GM[k].visible=false;vs.add(GM[k]);}vs.add(hands.mz);
}
const WP={pistol:{n:'권총',mag:12,dmg:38,rate:.16,auto:.23,sp:.017,ads:.0025,rel:1.45,ammo:'ammo1',noise:26,rec:.017,far:45},shotgun:{n:'산탄총',mag:6,dmg:17,pel:9,rate:.82,auto:.86,sp:.052,ads:.036,rel:.52,shell:true,ammo:'ammo2',noise:36,rec:.055,far:22},rifle:{n:'소총',mag:30,dmg:31,rate:.095,auto:.095,sp:.024,ads:.0045,rel:2.0,ammo:'ammo3',noise:34,rec:.0115,far:60}};
const FOOD={tri:['삼각김밥',30,1.3],ramen:['컵라면',44,2.2],bar:['에너지바',20,.9],coffee:['캔커피',10,.8],meal:['기내식',58,2.3]};
const AMMO={ammo1:['권총 탄약',14],ammo2:['산탄',8],ammo3:['소총 탄약',30]};

/* ---------- 줍는 물건 ---------- */
let pmat;
function itemMesh(k){const g=new THREE.Group(),S3=THREE.MeshStandardMaterial;pmat=pmat||{r:new S3({color:0x171b1a,roughness:.6}),w:new S3({color:0xe6e3da,roughness:.6}),red:new S3({color:0xb5261e,roughness:.45}),y:new S3({color:0xd9a11a,roughness:.4}),b:new S3({color:0x5b3a22,roughness:.4}),al:new S3({color:0xb8bec4,roughness:.25,metalness:.9}),gr:new S3({color:0x2f8a52,roughness:.5}),ol:new S3({color:0x3d4530,roughness:.7}),glow:new THREE.MeshBasicMaterial({color:0xffd21f,transparent:true,opacity:.30,depthWrite:false,blending:THREE.AdditiveBlending,map:new THREE.CanvasTexture(W.canvas(64,64,c=>{const q=c.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'#fff');q.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=q;c.fillRect(0,0,64,64);}))})};
  const add=(ge,m,x=0,y=0,z=0,rx=0)=>{const q=new THREE.Mesh(ge,m);q.position.set(x,y,z);q.rotation.x=rx;q.castShadow=true;g.add(q);return q;};
  if(k==='tri'){add(new THREE.CylinderGeometry(.062,.062,.045,3),pmat.w,0,.05,0,Math.PI/2).rotation.set(Math.PI/2,Math.PI,0);add(new THREE.BoxGeometry(.05,.05,.047),pmat.r,0,.035,0);}
  if(k==='ramen'){add(new THREE.CylinderGeometry(.055,.042,.10,20),pmat.red,0,.05);add(new THREE.CylinderGeometry(.057,.057,.006,20),pmat.w,0,.102);add(new THREE.CylinderGeometry(.0525,.049,.03,20,1,true),pmat.y,0,.055);}
  if(k==='bar')add(new RoundedBoxGeometry(.15,.022,.045,2,.008),pmat.y,0,.012);
  if(k==='coffee'){add(new THREE.CylinderGeometry(.027,.027,.10,18),pmat.b,0,.05);add(new THREE.CylinderGeometry(.024,.027,.008,18),pmat.al,0,.104);}
  if(k==='meal'){add(new RoundedBoxGeometry(.24,.035,.17,2,.01),pmat.al,0,.018);add(new RoundedBoxGeometry(.225,.012,.155,2,.004),pmat.w,0,.038);add(new THREE.BoxGeometry(.226,.013,.04),pmat.red,0,.0385);}
  if(k==='med'){add(new RoundedBoxGeometry(.24,.15,.10,2,.02),pmat.w,0,.075);for(const s of [1,-1]){add(new THREE.BoxGeometry(.03,.085,.002),pmat.gr,0,.075,s*.051);add(new THREE.BoxGeometry(.085,.03,.002),pmat.gr,0,.075,s*.051);}}
  if(k.startsWith('ammo')){add(new RoundedBoxGeometry(.15,.075,.095,2,.006),k==='ammo2'?pmat.red:pmat.ol,0,.038);add(new THREE.BoxGeometry(.151,.022,.096),pmat.y,0,.045);}
  if(k==='note'){const q=add(new THREE.PlaneGeometry(.21,.29),pmat.w,0,.004);q.rotation.x=-Math.PI/2;q.castShadow=false;}
  const gl=new THREE.Sprite(new THREE.SpriteMaterial({map:pmat.glow.map,color:k==='note'?0x9fd0ff:k in FOOD?0xffc24a:k==='med'?0x7dffb0:0xffe9a0,transparent:true,opacity:.34,depthWrite:false,blending:THREE.AdditiveBlending}));gl.scale.setScalar(.62);gl.position.y=.07;g.add(gl);g.gl=gl;return g;}

/* ---------- 게임 ---------- */
let G=null,mode='load',P=null;
const key={},inp={mx:0,mz:0,fire:false,ads:false,use:false,run:false};
function fresh(){return{hp:100,en:85,st:100,wp:[],cur:null,clip:{pistol:0,shotgun:0,rifle:0},am:{ammo1:0,ammo2:0,ammo3:0},food:['tri'],med:0,kills:0,ate:0,time:0,notes:0};}
function begin(i,first){
  if(G){scene.remove(G.k.group);for(const z of G.z)scene.remove(z.a.g);G.k.group.traverse(o=>{if(o.isMesh&&o.geometry)o.geometry.dispose();});for(const o of G.temp)scene.remove(o);}
  const C=CHAPTERS[i],k=C.build();scene.add(k.group);
  const L=i===0?fresh():JSON.parse(JSON.stringify(S.load||fresh()));
  if(i>0&&!L.wp.includes('pistol')){L.wp.push('pistol');L.cur='pistol';L.clip.pistol=12;}if(i>1&&!L.wp.includes('shotgun')){L.wp.push('shotgun');L.clip.shotgun=6;}
  if(i>0){L.hp=Math.max(L.hp,70);L.en=Math.max(L.en,60);L.am.ammo1=Math.max(L.am.ammo1,24);if(i>1)L.am.ammo2=Math.max(L.am.ammo2,10);if(!L.food.length)L.food=['tri'];}
  P={...L,x:k.start[0],z:k.start[1],yaw:k.start[2],pitch:0,vx:0,vz:0,bob:0,cd:0,rel:0,eat:0,heal:0,hurtT:9,shake:0,rx:0,ry:0,sway:0,aim:0,sw:0,torch:true,inv:2,growl:20,step:0,dead:false,low:0};
  G={i,C,k,t:0,z:[],items:[],use:[],temp:[],step:-1,obj:null,queue:0,spT:0,noise:0,boss:null,talk:[],talkT:0,hold:0,trick:55,under:[],nav:null,navT:0,lit:!C.dark,puffs:[],barrels:k.barrels,end:0};
  scene.fog=new THREE.FogExp2(k.fog[0],k.fog[1]);scene.background=new THREE.Color(k.sky);hemi.color.set(k.hemi[0]);hemi.groundColor.set(k.hemi[1]);hemi.intensity=k.hemi[2]*2.1;moon.intensity=k.out?.55:0;scene.environmentIntensity=k.out?.35:.42;
  k.finish();if(k.floorMat&&!k.floorMat.userData.g){glossy(k.floorMat);k.floorMat.userData.g=1;}
  k.group.traverse(o=>{if(o.isMesh&&(o.material===k.floorMat||o.material===W.M.ao||o.material===W.M.grime||o.material===W.M.carpet||o.material===W.M.paper))G.under.push(o);});
  G.floor=k.group.children.find(o=>o.material===k.floorMat);
  for(const l of k.lamps){l.v=l.on?1:0;const g=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:pmatGlow(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,color:l.c,opacity:0}));g.rotation.x=-Math.PI/2;g.position.set(l.x,.02,l.z);g.scale.setScalar(l.dist*.85);g.renderOrder=3;k.group.add(g);l.g=g;G.under.push(g);}
  for(const l of pool){l.u=null;l.k=0;l.intensity=0;}
  nav0();for(const f of k.food)item(...f);for(const f of k.items)item(...f);for(const n of k.notes||[])item('note',n[0],n[1],n[2],n);
  const D=dif();k.spots.forEach(([x,z],q)=>{if(S.diff===0&&q%4===3)return;zombie(i>0&&Math.random()<D.run*.6?'runner':Math.random()<[.08,.12,.1,.2][i]?'guard':'walker',x,z,'idle');});
  hands.mz.visible=false;flash.intensity=0;hands.food.visible=false;for(const q of pf)q.visible=false;for(const q of hl)q.visible=false;snowInit(k);ambience(C.amb);
  if(k.captain){const c=new A.Actor('pilot');c.move('calm',1,0);c.g.position.set(k.captain[0],0,k.captain[1]);c.g.rotation.y=.4;scene.add(c.g);G.temp.push(c.g);G.cap=c;}
  if(k.rifle&&!P.wp.includes('rifle'))useAdd({x:k.rifle[0],z:k.rifle[2],y:.3,label:'기동대 소총 줍기',hold:.4,fn:()=>{give('rifle');P.am.ammo3+=60;G.temp.push(G.rf);G.rf.visible=false;}}),G.rf=gunProp('rifle',k.rifle[0],.06,k.rifle[2]);
  if(!first){const cp=i===3&&S.cp;S.ch=i;S.load=L;keep();if(cp){G.step=2;P.x=12;P.z=3;P.yaw=1.2;P.hp=Math.max(P.hp,85);G.z.forEach((z,q)=>{if(q%2||Math.hypot(z.x-12,z.z-3)<13){scene.remove(z.a.g);z.gone=true;}});G.z=G.z.filter(z=>!z.gone);}}next();weapon(P.cur,true);cam.position.set(P.x,1.66,P.z);hudK='';
}
const pmatGlow=()=>{itemMesh('bar');return pmat.glow.map;};
function gunProp(n,x,y,z){const g=GM[n].clone();g.visible=true;g.traverse(o=>{if(o.isMesh)o.castShadow=true;});g.children.filter(c=>c.isGroup&&c.children.length>12).forEach(c=>c.visible=false);g.rotation.set(0,rnd(0,6),Math.PI/2);g.position.set(x,y+.02,z);const h=new THREE.Group();h.add(g);const s=itemMesh('ammo1');s.children.forEach(c=>{if(!c.isSprite)c.visible=false;});s.position.set(x,y,z);s.gl.scale.setScalar(1.3);h.add(s);scene.add(h);G.temp.push(h);return h;}
function item(k,x,z,y=0,note){if(k==='note'){const t=y;y=t;}const m=itemMesh(k);m.position.set(x,y,z);m.rotation.y=rnd(0,6);scene.add(m);G.temp.push(m);G.items.push({k,x,z,y,m,note});}
function useAdd(u){G.use.push(u);return u;}
/* 목표 진행 */
function next(){G.step++;if(G.i===3&&G.step===3&&!S.cp){S.cp=1;S.load=saveP();keep();}const s=G.C.steps(G.k,api)[G.step];G.obj=s||null;G.objT=0;if(!s)return;if(s.start)s.start();if(s.use){const l=Array.isArray(s.use[0])?s.use:[s.use];G.left=l.length;l.forEach(u=>useAdd({x:u[0],z:u[u.length-1],y:u.length>2?u[1]:1.1,label:s.label,hold:s.hold||.4,obj:true,fn:x=>{if(x&&x.prop)x.prop.visible=false;G.left--;if(s.each)s.each(l.length-G.left);if(G.left<=0){if(s.done)s.done();next();}},prop:s.prop?s.prop(u):null}));}hudK='';}
const api={say:(w,t)=>G.talk.push([w,t]),give,wave:(n,run)=>{G.queue+=Math.round(n*[.75,1,1.3][S.diff]);G.run=run||0;},noise:()=>emit(P.x,P.z,200),power:()=>{for(const l of G.k.lamps)if(!l.emg&&l.i>0){l.on=true;}G.lit=true;hemi.intensity*=1.55;sfx.power();},gun:(n,u)=>{const g=gunProp(n,u[0],u[1],u[2]);return g;},
  fuse:u=>{const g=new THREE.Group(),c=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.18,16),W.M.yellow);c.rotation.z=Math.PI/2;c.position.y=.04;g.add(c);for(const e of [-.1,.1]){const q=new THREE.Mesh(new THREE.CylinderGeometry(.038,.038,.03,16),W.M.steel);q.rotation.z=Math.PI/2;q.position.set(e,.04,0);g.add(q);}const s=itemMesh('bar');s.children.forEach(q=>{if(!q.isSprite)q.visible=false;});s.gl.scale.setScalar(1.1);g.add(s);g.position.set(u[0],u[1],u[2]);scene.add(g);G.temp.push(g);return g;},
  boss:()=>{const z=zombie('boss',-40,4,'chase');G.boss=z;G.sup=0;sfx.roar();P.shake=1;supply(true);},end:()=>finish(),choice:()=>{useAdd({x:G.k.stairs[0],z:G.k.stairs[1],y:1.3,label:'비행기에 탄다',hold:1.2,obj:true,mark:'비행기',fn:()=>ending(0)});useAdd({x:G.k.tug[0],z:G.k.tug[1],y:1.3,label:'견인차로 관제탑에 간다',hold:1.2,obj:true,mark:'견인차',fn:()=>ending(1)});},train:()=>{G.train=0;}};
/* 반장전 보급: 탄약이 바닥나면 기장이 계단 밑으로 던져 준다 */
function supply(all){const [x,z]=G.k.stairs,o=()=>rnd(-1.6,1.6);const l=all?['ammo3','ammo3','ammo2','med']:['ammo3',P.wp.includes('shotgun')?'ammo2':'ammo3'];for(const k of l)item(k,x+o(),z+2.6+o()*.6,.02);G.talk.push(['기장 문지영',all?'탑승 계단 밑에 탄약을 내려놨어요. 필요하면 가져가세요!':'계단 밑에 탄약 더 던졌습니다!']);G.sup=16;}
function finish(){mode='card';stopIn();unlock();const n=G.i+1;S.cp=0;S.ch=n;S.load=saveP();keep();ambience(null);sfx.chime();showCard(n);}
const saveP=()=>{const o={};for(const k of Object.keys(fresh()))o[k]=P[k];return JSON.parse(JSON.stringify(o));};

/* ---------- 길 찾기 ---------- */
const CS=.5;
function nav0(){const [x0,z0,x1,z1]=G.k.bounds,c=Math.ceil((x1-x0)/CS),r=Math.ceil((z1-z0)/CS),b=new Uint8Array(c*r),f=new Int32Array(c*r);G.nav={x0,z0,c,r,b,f,q:new Int32Array(c*r)};navBlock();flow();}
function navBlock(){const n=G.nav,m=.30;n.b.fill(0);for(const o of G.k.col){if(o.y0>1.5||o.off)continue;const a=Math.max(0,Math.ceil((o.x0-m-n.x0)/CS-.5)),b=Math.min(n.c-1,Math.floor((o.x1+m-n.x0)/CS-.5)),c=Math.max(0,Math.ceil((o.z0-m-n.z0)/CS-.5)),d=Math.min(n.r-1,Math.floor((o.z1+m-n.z0)/CS-.5));for(let y=c;y<=d;y++)for(let x=a;x<=b;x++)n.b[y*n.c+x]=1;}}
function cell(x,z){const n=G.nav,a=cl(Math.floor((x-n.x0)/CS),0,n.c-1),b=cl(Math.floor((z-n.z0)/CS),0,n.r-1);let i=b*n.c+a;if(n.b[i])for(let d=1;d<5;d++)for(let v=-d;v<=d;v++)for(let u=-d;u<=d;u++){const p=a+u,q=b+v;if(p>=0&&q>=0&&p<n.c&&q<n.r&&!n.b[q*n.c+p])return q*n.c+p;}return i;}
function fill(f,x,z){const n=G.nav,{c,r,b,q}=n;f.fill(1e6);let h=0,t=0;const s=cell(x,z);f[s]=0;q[t++]=s;while(h<t){const i=q[h++],v=f[i]+1,x=i%c;if(x>0&&!b[i-1]&&f[i-1]>v){f[i-1]=v;q[t++]=i-1;}if(x<c-1&&!b[i+1]&&f[i+1]>v){f[i+1]=v;q[t++]=i+1;}if(i>=c&&!b[i-c]&&f[i-c]>v){f[i-c]=v;q[t++]=i-c;}if(i<c*(r-1)&&!b[i+c]&&f[i+c]>v){f[i+c]=v;q[t++]=i+c;}}}
const flow=()=>fill(G.nav.f,P.x,P.z);
function stepDir(f,x,z,out){const n=G.nav;let i=cell(x,z);for(let k=0;k<4;k++){const a=i%n.c,b=i/n.c|0;let best=f[i],bi=-1;for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){if(!u&&!v)continue;const p=a+u,q=b+v;if(p<0||q<0||p>=n.c||q>=n.r)continue;const j=q*n.c+p;if(n.b[j]||(u&&v&&(n.b[b*n.c+p]||n.b[q*n.c+a])))continue;const w=f[j]+(u&&v?.4:0);if(w<best){best=w;bi=j;}}if(bi<0)break;i=bi;}out.x=n.x0+(i%n.c+.5)*CS-x;out.z=n.z0+((i/n.c|0)+.5)*CS-z;return f[i];}
function push(o,r){for(const c of G.k.col){if(c.y0>1.5||c.off||o.x<c.x0-r||o.x>c.x1+r||o.z<c.z0-r||o.z>c.z1+r)continue;const x=cl(o.x,c.x0,c.x1),z=cl(o.z,c.z0,c.z1);let dx=o.x-x,dz=o.z-z,d=Math.hypot(dx,dz);if(d>=r)continue;if(d>1e-5){o.x=x+dx/d*r;o.z=z+dz/d*r;}else{const e=[o.x-c.x0,c.x1-o.x,o.z-c.z0,c.z1-o.z],m=e.indexOf(Math.min(...e));if(m===0)o.x=c.x0-r;if(m===1)o.x=c.x1+r;if(m===2)o.z=c.z0-r;if(m===3)o.z=c.z1+r;}}const [a,b,c,d]=G.k.bounds;o.x=cl(o.x,a+r,c-r);o.z=cl(o.z,b+r,d-r);}
function ray(o,d,max){let best=max,n=null,hit=null;for(const c of G.k.col){if(c.off)continue;let t0=0,t1=best,ax=-1,s=0;for(const [p,v,a,b,k] of [[o.x,d.x,c.x0,c.x1,0],[o.y,d.y,c.y0,c.y1,1],[o.z,d.z,c.z0,c.z1,2]]){if(Math.abs(v)<1e-7){if(p<a||p>b){t1=-1;break;}continue;}let u=(a-p)/v,w=(b-p)/v,g=-1;if(u>w){[u,w]=[w,u];g=1;}if(u>t0){t0=u;ax=k;s=g;}if(w<t1)t1=w;if(t0>t1){t1=-1;break;}}if(t1<0||ax<0||t0>=best)continue;best=t0;n=[ax,s];hit=c;}if(d.y<0){const t=-o.y/d.y;if(t<best){best=t;n=[1,1];hit={floor:1};}}return hit?{t:best,n,c:hit}:null;}
const eye=V(),dv=V();
function sees(z){eye.set(z.x,1.6,z.z);dv.set(P.x-z.x,0,P.z-z.z);const l=dv.length();if(l<.5)return true;dv.multiplyScalar(1/l);const h=ray(eye,dv,l);return !h||h.t>=l-.4;}

/* ---------- 감염자 ---------- */
function maxZ(){return[7,9,14][S.q];}
const spare={};
function zombie(kind,x,z,st){const K=A.KIND[kind],m=pick(K.models),D=dif();const a=new A.Actor(m,K.size||1);const o={kind,K,a,x,z,yaw:rnd(0,6.28),hp:K.hp*D.hp,max:K.hp*D.hp,sp:rnd(...K.sp),st,clip:pick(K.clips),idle:pick(['idle1','idle2']),t:rnd(0,3),see:rnd(0,.3),lag:0,cd:0,dead:0,slow:1,voice:rnd(1,6),vx:0,vz:0,stag:0,wx:x,wz:z};push(o,.3);const s=new THREE.Mesh(new THREE.PlaneGeometry(1.1,1.1),W.M.ao);s.rotation.x=-Math.PI/2;s.position.y=.018;a.g.add(s);o.ao=s;a.g.position.set(o.x,0,o.z);a.move(o.idle,1,0);a.update(rnd(0,5));scene.add(a.g);G.z.push(o);return o;}
function emit(x,z,r){for(const o of G.z)if(!o.dead&&o.st==='idle'&&Math.hypot(o.x-x,o.z-z)<r){o.st='wake';o.t=rnd(.1,.9);}}
const sd={x:0,z:0};
function zstep(o,dt){
  const a=o.a,dx=P.x-o.x,dz=P.z-o.z,d=Math.hypot(dx,dz);
  if(o.dead){o.dead+=dt;a.update(dt);if(o.dead>9){a.g.position.y-=dt*.12;o.ao.visible=false;}if(o.dead>12){scene.remove(a.g);o.gone=true;}return;}
  o.t-=dt;o.cd-=dt;o.voice-=dt;if(o.voice<0){o.voice=rnd(4,10);if(d<24)sfx.groan(pan(o),cl(1.15-d/24,0,1)*(o.st==='idle'?.45:1),o.K===A.KIND.boss?.55:/^f/.test(a.model)?1.5:1);}
  if(o.st==='idle'){o.see-=dt;if(o.see<0){o.see=.25;const f=(Math.sin(o.yaw)*dx+Math.cos(o.yaw)*dz)/(d||1),sneak=Math.hypot(P.vx,P.vz)<2?.62:1;if((d<2.6*sneak+1||(d<15*sneak&&f>.25)||(P.torch&&d<19*sneak&&f>.1&&facing(o)>.94))&&sees(o)){o.st='wake';o.t=rnd(.15,.6);emit(o.x,o.z,5);}}
    if(o.t<0){o.t=rnd(3,9);o.wander=Math.random()<.45?{x:o.wx+rnd(-3,3),z:o.wz+rnd(-3,3)}:null;}
    if(o.wander){const wx=o.wander.x-o.x,wz=o.wander.z-o.z,l=Math.hypot(wx,wz);if(l<.4)o.wander=null;else{turn(o,Math.atan2(wx,wz),dt*1.6);walk(o,.42,dt);a.move(A.KIND.walker.clips.includes(o.clip)?o.clip:'walk1',.42,0);}}if(!o.wander)a.move(o.idle,1,0);
  }else if(o.st==='wake'){turn(o,Math.atan2(dx,dz),dt*3);if(o.t<0){o.st='chase';sfx.groan(pan(o),cl(1.2-d/30,.1,1),/^f/.test(a.model)?1.5:1,true);}}
  else if(o.st==='chase'){
    if(o.stag>0){o.stag-=dt;a.move(o.clip,.3,.5);}
    else{const reach=(o.kind==='boss'?2.5:1.45);
      if(d<reach&&o.cd<=0&&!P.dead){o.st='hit';o.t=.50;o.done=false;o.act=a.once('attack',.08,o.kind==='boss'?.8:1);sfx.groan(pan(o),1,o.kind==='boss'?.55:1.1,true);}
      else{let sp=o.sp*o.slow;if(o.kind==='boss'){o.ch=(o.ch||6)-dt;if(o.ch<0&&d>5&&d<22){o.ch=9;o.rush=2.2;sfx.roar();}if(o.rush>0){o.rush-=dt;sp=6.2;}}
        if(d>reach*.7){if(d<2.2&&sees(o)){sd.x=dx;sd.z=dz;}else stepDir(G.nav.f,o.x,o.z,sd);turn(o,Math.atan2(sd.x,sd.z),dt*(o.kind==='runner'||o.rush>0?7:4.5));walk(o,sp,dt);}else turn(o,Math.atan2(dx,dz),dt*5);
        const run=sp>2.4,cn=o.kind==='boss'&&run?'run1':o.kind==='walker'&&run?'run2':o.clip;a.move(cn,Math.max(.4,sp),d<11?cl(1.25-d/11,.25,.92):.2);}}
  }else if(o.st==='hit'){turn(o,Math.atan2(dx,dz),dt*2.5);if(o.t<0&&!o.done){o.done=true;if(d<(o.kind==='boss'?3:1.85))hurt(o.K.dmg*dif().dmg*rnd(.85,1.15),o);}if(o.t<-.55){o.st='chase';o.cd=o.kind==='boss'?.7:rnd(.5,1.1);if(o.act)o.act.fadeOut(.2);}}
  if(o.vx||o.vz){o.x+=o.vx*dt;o.z+=o.vz*dt;const q=Math.exp(-7*dt);o.vx*=q;o.vz*=q;if(Math.abs(o.vx)+Math.abs(o.vz)<.05)o.vx=o.vz=0;}
  for(const b of G.z){if(b===o||b.dead)continue;const ex=o.x-b.x,ez=o.z-b.z,l=Math.hypot(ex,ez),m=.62*((o.K.size||1)+(b.K.size||1))/2;if(l<m&&l>1e-4){const u=(m-l)*.5;o.x+=ex/l*u;o.z+=ez/l*u;}}
  const pr=.55*(o.K.size||1);if(d<pr&&d>1e-4){o.x=P.x-dx/d*pr;o.z=P.z-dz/d*pr;}
  push(o,.27);a.g.position.set(o.x,0,o.z);a.g.rotation.y=o.yaw;o.lag+=dt;if(d<20||o.lag>.066){a.update(o.lag);o.lag=0;}
}
const turn=(o,t,m)=>{let d=(t-o.yaw+Math.PI*3)%(Math.PI*2)-Math.PI;o.yaw+=cl(d,-m,m);};
const walk=(o,s,dt)=>{o.x+=Math.sin(o.yaw)*s*dt;o.z+=Math.cos(o.yaw)*s*dt;};
const facing=o=>{const dx=o.x-P.x,dz=o.z-P.z,d=Math.hypot(dx,dz)||1;return(-Math.sin(P.yaw)*dx-Math.cos(P.yaw)*dz)/d;};
const pan=o=>{const dx=o.x-P.x,dz=o.z-P.z,d=Math.hypot(dx,dz)||1;return cl((Math.cos(P.yaw)*dx-Math.sin(P.yaw)*dz)/d,-1,1)*.85;};
function damage(o,n,part,dir,blast){if(o.dead)return;const K=o.K;let m=part==='head'?3.1:part==='leg'?.55:1;if(K.armor&&part!=='head')m*=K.armor;if(K===A.KIND.boss&&part==='head')m=1.15;if(blast)m=K===A.KIND.boss?1.1:1;o.hp-=n*m;if(part==='leg'&&K!==A.KIND.boss)o.slow=Math.max(.5,o.slow-.17);
  if(o.st!=='chase'&&o.st!=='hit'){o.st='chase';emit(o.x,o.z,9);}const h=n*m;if(K!==A.KIND.boss){o.a.jolt(cl(h/70,.15,.8));if(h>30&&o.st==='chase')o.stag=Math.max(o.stag,cl(h/160,.12,.5));o.vx+=dir.x*cl(h/22,0,5);o.vz+=dir.z*cl(h/22,0,5);}
  if(o.hp<=0){o.dead=.001;const f=Math.sin(o.yaw)*dir.x+Math.cos(o.yaw)*dir.z<0;o.a.die(f);P.kills++;drop(o);sfx.fall(pan(o));cross('kill');if(o===G.boss){G.boss=null;next();}}else cross('hit');}
/* 탄약이 바닥나면 쓰러진 감염자가 가끔 떨어뜨린다 */
const ammoAll=()=>P.wp.reduce((n,w)=>n+(P.clip[w]||0)+P.am[WP[w].ammo]*(w==='shotgun'?2:1),0);
function drop(o){if(o.kind==='boss'||ammoAll()>[26,16,8][S.diff]||Math.random()>[.7,.5,.35][S.diff])return;const k=P.wp.includes('rifle')?'ammo3':P.wp.includes('shotgun')&&Math.random()<.4?'ammo2':'ammo1';if(P.wp.length)item(k,o.x,o.z,.02);}
function hurt(n,o){if(P.dead||P.inv>0)return;P.hp-=n;P.hurtT=0;P.shake=.5;P.rx+=rnd(-.05,.05);sfx.hurt();$('hurt').style.opacity=.95;if(P.eat>0||P.heal>0){P.eat=P.heal=0;hands.food.visible=false;toast('먹다가 놓쳤다');}if(P.hp<=0)die('감염자에게 쓰러졌습니다.');}
function die(w){if(P.dead)return;P.dead=true;P.hp=0;mode='dead';stopIn();unlock();sfx.low();setTimeout(()=>{if(mode!=='dead')return;ui('shade',`<h2>여기서 끝낼 수는 없다</h2><p>${w}</p><p class="q">${P.en<20?'배가 비면 숨이 차고 조준이 흔들립니다. 음식을 미리 먹어 두세요.':pick(['머리를 맞히면 한 발에 멈춥니다.','발소리와 총소리는 멀리까지 들립니다. 걸어서 지나치면 들키지 않기도 합니다.','빨간 드럼통을 쏘면 여럿을 한꺼번에 쓰러뜨릴 수 있습니다.','둘러싸이면 밀치고 뒤로 물러나세요.'])}</p><button class="btn" data-do="retry">${G.i===3&&S.cp?"반장과 다시 싸우기":"이 장 다시 하기"}</button><button class="btn s" data-do="title">처음 화면</button>`);},1300);}

/* ---------- 총 ---------- */
function give(n){if(!P.wp.includes(n)){P.wp.push(n);P.clip[n]=WP[n].mag;}weapon(n);sfx.reload();toast(WP[n].n+'을 얻었다'.replace('을',(WP[n].n.charCodeAt(WP[n].n.length-1)-44032)%28?'을':'를'));}
function weapon(n,now){if(!n)return;if(P.cur===n&&!now&&GM[n].visible)return;P.rel=0;P.cur=n;P.sw=now?0:.35;for(const k in GM)GM[k].visible=k===n;const g=GM[n];g.add(hands.mz);hands.mz.position.copy(g.userData.muz);hudK='';if(!now)sfx.click();}
function cycle(){if(P.wp.length<2)return;weapon(P.wp[(P.wp.indexOf(P.cur)+1)%P.wp.length]);}
function reload(){if(!P.cur||P.rel>0||P.eat>0)return;const w=WP[P.cur];if(P.clip[P.cur]>=w.mag)return;if(P.am[w.ammo]<=0){toast('탄약이 없다');return;}P.rel=w.rel;P.rel0=w.rel;sfx.reload();}
const so=V(),sdv=V(),qv=V(),pv=V();
function shoot(){
  if(!P.cur||P.cd>0||P.eat>0||P.heal>0||P.sw>.1||P.dead)return;const w=WP[P.cur];
  if(P.rel>0){if(w.shell&&P.clip[P.cur]>0)P.rel=0;else return;}
  if(P.clip[P.cur]<=0){if(P.am[w.ammo]>0)reload();else{shove();P.cd=.6;}return;}
  P.clip[P.cur]--;P.cd=touch||P.held?w.auto:w.rate;P.held=true;sfx.shot(P.cur);emit(P.x,P.z,w.noise);
  const g=GM[P.cur],kk=g.userData.kick;P.kick=Math.min(1.6,(P.kick||0)+kk);const tired=P.en<30?1.7:1;P.pitch+=w.rec*(P.aim>.5?.7:1)*tired;P.yaw+=rnd(-1,1)*w.rec*.45*tired;P.slide=1;
  hands.mz.visible=true;hands.mz.rotation.z=rnd(0,6);hands.mz.scale.setScalar(rnd(.8,1.3)*(kk>2?1.6:1));P.mz=.045;flash.position.copy(cam.position).addScaledVector(cam.getWorldDirection(qv),.8);flash.intensity=13;
  cam.updateMatrixWorld();so.copy(cam.position);const mv=Math.hypot(P.vx,P.vz)/6,sp=(w.sp+(w.ads-w.sp)*P.aim)*(1+mv*.8)*tired,n=w.pel||1,hits=new Map();cam.getWorldDirection(qv);if(touch)assist(qv);
  const rt=V(1,0,0).applyQuaternion(cam.quaternion),up=V(0,1,0).applyQuaternion(cam.quaternion);
  for(let i=0;i<n;i++){const r=Math.sqrt(Math.random())*sp,an=rnd(0,6.283);sdv.copy(qv).addScaledVector(rt,Math.cos(an)*r).addScaledVector(up,Math.sin(an)*r).normalize();const wl=ray(so,sdv,90);let mt=wl?wl.t:90,bz=null,bh=null;
    for(const z of G.z){if(z.dead||z.gone)continue;const ex=z.x-so.x,ez=z.z-so.z;if(ex*sdv.x+ez*sdv.z<-1)continue;const cr=Math.abs(ex*sdv.z-ez*sdv.x);if(cr>1.6)continue;const h=z.a.hit(so,sdv,mt);if(h){mt=h.t;bz=z;bh=h;}}
    pv.copy(so).addScaledVector(sdv,mt);if(bz){const f=cl(1-(mt-w.far*.4)/w.far,.35,1),q=hits.get(bz)||{n:0,part:bh.part};q.n+=w.dmg*f*(bh.part==='head'&&n>1?.55:1);if(bh.part==='head')q.part='head';hits.set(bz,q);puff(pv,0x3a0f0c,.32,.35);}
    else if(wl){if(wl.c.barrel){wl.c.barrel.hp-=w.dmg;if(wl.c.barrel.hp<=0)boom(wl.c.barrel);}puff(pv,0x9a958c,.22,.4);if(i<3||n<2)hole(pv,wl.n);if(!wl.c.floor&&Math.random()<.5)puff(pv,0xffc070,.06,.12,true);}
    if(i<2)trace(pv);}
  for(const [z,q] of hits)damage(z,q.n,q.part,sdv);hudK='';
}
function assist(d){let best=.985,b=null;for(const z of G.z){if(z.dead)continue;const y=(Math.random()<.0?1.6:1.32)*(z.K.size||1);pv.set(z.x-so.x,y-so.y,z.z-so.z);const l=pv.length();if(l>28)continue;pv.multiplyScalar(1/l);const k=pv.dot(d);if(k>best&&sees(z)){best=k;b=pv.clone();}}if(b)d.lerp(b,.75).normalize();}
function shove(){if(P.push>0||P.dead)return;if(P.st<12){toast('숨이 차다');return;}P.push=.5;P.st-=16;sfx.shove();for(const z of G.z){if(z.dead)continue;const dx=z.x-P.x,dz=z.z-P.z,d=Math.hypot(dx,dz);if(d<2&&facing(z)>.35){const dir={x:dx/d,z:dz/d};if(z.kind!=='boss'){z.vx+=dir.x*7;z.vz+=dir.z*7;z.stag=.9;if(z.st==='hit'){z.st='chase';z.cd=.6;if(z.act)z.act.fadeOut(.1);}}damage(z,ammoAll()?12:26,'body',dir);}}}
function boom(b){if(b.gone)return;b.gone=true;b.col.off=true;b.mesh.visible=false;sfx.boom();P.shake=Math.max(P.shake,cl(1.4-Math.hypot(b.x-P.x,b.z-P.z)/14,.1,1.2));emit(b.x,b.z,60);navBlock();flash.position.set(b.x,1.4,b.z);flash.intensity=900;P.mz=.16;const c=V(b.x,.9,b.z);for(let i=0;i<9;i++){puff(V(b.x+rnd(-1,1),rnd(.3,2.2),b.z+rnd(-1,1)),i<5?0xff9a3a:0x26211d,rnd(1.6,3.2),rnd(.35,1.2),i<5);}
  for(const z of G.z){const d=Math.hypot(z.x-b.x,z.z-b.z);if(d<5.4&&!z.dead){const u={x:(z.x-b.x)/(d||1),z:(z.z-b.z)/(d||1)};damage(z,340*(1-d/6.5),'body',u,true);}}const d=Math.hypot(P.x-b.x,P.z-b.z);if(d<4.4)hurt(46*(1-d/5));for(const q of G.barrels)if(!q.gone&&Math.hypot(q.x-b.x,q.z-b.z)<4)setTimeout(()=>G&&boom(q),180);}
/* 먼지, 불꽃, 총알 자국 */
let pf=[],hl=[],hi=0,tr=[];
function fxInit(){const t=pmatGlow(),sm=new THREE.CanvasTexture(W.canvas(64,64,c=>{for(let i=0;i<26;i++){const a=rnd(0,6.3),r=rnd(0,17),q=c.createRadialGradient(32+Math.cos(a)*r,32+Math.sin(a)*r,0,32+Math.cos(a)*r,32+Math.sin(a)*r,13);q.addColorStop(0,'rgba(255,255,255,.17)');q.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=q;c.fillRect(0,0,64,64);}}));for(let i=0;i<34;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:sm,transparent:true,depthWrite:false}));s.visible=false;scene.add(s);pf.push(s);}
  const h=new THREE.CanvasTexture(W.canvas(64,64,c=>{const q=c.createRadialGradient(32,32,2,32,32,28);q.addColorStop(0,'rgba(0,0,0,1)');q.addColorStop(.28,'rgba(10,9,8,.95)');q.addColorStop(.45,'rgba(120,115,108,.55)');q.addColorStop(1,'rgba(60,56,52,0)');c.fillStyle=q;c.fillRect(0,0,64,64);})),hm=new THREE.MeshBasicMaterial({map:h,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4});for(let i=0;i<40;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(.11,.11),hm);m.visible=false;scene.add(m);hl.push(m);}
  const tm=new THREE.MeshBasicMaterial({color:new THREE.Color(2.4,1.8,1),transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false});for(let i=0;i<4;i++){const m=new THREE.Mesh(new THREE.CylinderGeometry(.004,.004,1,5),tm);m.visible=false;scene.add(m);tr.push(m);}}
function puff(p,c,s,l,add){const q=pf.find(x=>!x.visible)||pf[0];q.position.copy(p);q.material.color.set(c);if(add)q.material.color.multiplyScalar(2.2);q.material.blending=add?THREE.AdditiveBlending:THREE.NormalBlending;q.scale.setScalar(s*.5);q.s=s;q.l=q.t=l;q.material.rotation=rnd(0,6);q.visible=true;}
function hole(p,n){const m=hl[hi++%hl.length],v=[0,0,0];v[n[0]]=n[1];m.position.set(p.x+v[0]*.006,p.y+v[1]*.006,p.z+v[2]*.006);m.lookAt(p.x+v[0],p.y+v[1],p.z+v[2]);m.visible=true;}
function trace(p){const m=tr.find(x=>!x.visible);if(!m)return;const a=V(.10,-.09,-.7).applyQuaternion(cam.quaternion).add(cam.position),l=a.distanceTo(p);if(l<3)return;m.position.copy(a).lerp(p,.5);m.scale.y=l;m.quaternion.setFromUnitVectors(V(0,1,0),p.clone().sub(a).normalize());m.visible=true;m.t=.04;}
let snow=null;
function snowInit(k){if(snow){scene.remove(snow);snow.geometry.dispose();snow=null;}if(!k.out&&G.i!==0)return;const n=k.out?[1400,3000,7000][S.q]:[300,600,1400][S.q],a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=rnd(-20,20);a[i*3+1]=rnd(0,13);a[i*3+2]=rnd(-20,20);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));snow=new THREE.Points(g,new THREE.PointsMaterial({map:pmatGlow(),color:0xdfe8f5,size:k.out?.085:.11,transparent:true,opacity:.85,depthWrite:false}));snow.frustumCulled=false;scene.add(snow);}
function snowStep(dt){if(!snow)return;const a=snow.geometry.attributes.position,v=a.array,out=G.k.out;if(out)snow.position.set(0,0,0);for(let i=0;i<v.length;i+=3){v[i]+=dt*(out?6.4+(i%7)*.4:3.4+(i%7)*.25);v[i+1]-=dt*(2.1+(i%5)*.22);v[i+2]+=dt*(1.1+(i%4)*.3);if(v[i+1]<0)v[i+1]+=13;if(out){v[i]=P.x+((v[i]-P.x+20)%40+40)%40-20;v[i+2]=P.z+((v[i+2]-P.z+20)%40+40)%40-20;}else{v[i]=P.x+((v[i]-P.x+24)%48+48)%48-24;v[i+2]=-46+((v[i+2]+46)%23.6+23.6)%23.6;}}a.needsUpdate=true;}

/* ---------- 먹기와 치료 ---------- */
function eat(){if(P.dead||P.eat>0||P.heal>0||mode!=='play')return;if(!P.food.length){toast('음식이 없다. 매점이나 자판기를 찾아보자');return;}if(P.en>92){toast('아직 배부르다');return;}
  const need=100-P.en;let b=0,bs=1e9;P.food.forEach((f,i)=>{const s=Math.abs(FOOD[f][1]-need)+(FOOD[f][1]>need?12:0);if(s<bs){bs=s;b=i;}});P.eatK=P.food[b];P.rel=0;P.eat=P.eat0=FOOD[P.eatK][2];if(hands.it)hands.food.remove(hands.it);hands.it=itemMesh(P.eatK);hands.it.gl.visible=false;hands.it.position.set(-.012,-.005,-.05);hands.it.scale.setScalar(P.eatK==='meal'?.7:1);hands.food.add(hands.it);hands.food.visible=true;sfx.eat(P.eatK);hudK='';}
function eaten(){const k=P.eatK;P.food.splice(P.food.indexOf(k),1);P.en=Math.min(100,P.en+FOOD[k][1]);P.hp=Math.min(100,P.hp+(k==='meal'||k==='ramen'?12:5));if(k==='coffee')P.st=100;P.ate++;hands.food.visible=false;toast(`${FOOD[k][0]}, 배고픔 +${FOOD[k][1]}`);hudK='';}
function heal(){if(P.dead||P.heal>0||P.eat>0||mode!=='play')return;if(!P.med){toast('구급상자가 없다');return;}if(P.hp>95)return;P.rel=0;P.heal=1.8;sfx.cloth();if(hands.it)hands.food.remove(hands.it);hands.it=itemMesh('med');hands.it.gl.visible=false;hands.it.scale.setScalar(.6);hands.it.position.set(-.012,0,-.05);hands.food.add(hands.it);hands.food.visible=true;}

/* ---------- 한 걸음 ---------- */
function step(dt){
  G.t+=dt;G.objT+=dt;P.time+=dt;const D=dif(),hungry=P.en<30;
  // 이동
  let mx=inp.mx,mz=inp.mz;if(key.KeyA)mx--;if(key.KeyD)mx++;if(key.KeyW)mz++;if(key.KeyS)mz--;const l=Math.hypot(mx,mz);if(l>1){mx/=l;mz/=l;}
  const act=P.eat>0||P.heal>0;let run=(key.ShiftLeft||key.ShiftRight||inp.run)&&mz>.3&&!P.aimOn&&!act;if(P.st<=0)P.tired=true;if(P.st>25)P.tired=false;if(P.tired)run=false;P.run=run&&l>.2;
  let sp=(P.run?5.7:3.25)*(P.aimOn?.58:1)*(act?.55:1)*(hungry?.9:1)*(P.en<=0?.8:1);const s=Math.sin(P.yaw),c=Math.cos(P.yaw),tx=(mx*c-mz*s)*sp,tz=(-mx*s-mz*c)*sp,k=1-Math.exp(-11*dt);P.vx+=(tx-P.vx)*k;P.vz+=(tz-P.vz)*k;P.x+=P.vx*dt;P.z+=P.vz*dt;if(G.k.belt&&P.x>G.k.belt[0]&&P.x<G.k.belt[1]&&Math.abs(P.z)>G.k.belt[2]&&Math.abs(P.z)<G.k.belt[3]&&G.lit)P.x+=dt*(P.z>0?1.1:-1.1);push(P,.33);
  const v=Math.hypot(P.vx,P.vz);P.bob+=v*dt*1.75;if(v>.6){const q=Math.floor(P.bob/Math.PI);if(q!==P.step){P.step=q;sfx.step(P.run,G.k.out);if(P.run)emit(P.x,P.z,9);}}
  // 체력, 배고픔, 숨
  P.st=cl(P.st+dt*(P.run?-15:(hungry?8:17)),0,hungry?60:100);P.en=Math.max(0,P.en-dt*.30*D.hun*(P.run?1.9:1));P.hurtT+=dt;P.inv-=dt;
  if(P.en>55&&P.hurtT>6&&P.hp<100)P.hp=Math.min(100,P.hp+dt*1.3);if(P.en<=0){P.hp-=dt*1.4;if(P.hp<=0)return die('허기를 이기지 못하고 쓰러졌습니다.');}
  if(hungry){P.growl-=dt;if(P.growl<0){P.growl=16;sfx.growl();toast(P.food.length?'배가 고파 손이 떨린다. 뭔가 먹어야 한다':'배가 고프다. 음식을 찾아야 한다');}}
  P.low-=dt;if(P.hp<30&&P.low<0){P.low=1;sfx.heart();}
  // 무기
  P.cd-=dt;P.sw=Math.max(0,P.sw-dt);P.push=Math.max(0,(P.push||0)-dt);P.aimOn=(inp.ads)&&!P.run&&!act&&P.rel<=0&&!!P.cur;P.aim+=((P.aimOn?1:0)-P.aim)*(1-Math.exp(-14*dt));
  if(inp.fire){if(P.cur)shoot();else if(P.push<=0)shove();}else P.held=false;
  if(P.rel>0){P.rel-=dt;if(P.rel<=0){const w=WP[P.cur],n=w.shell?1:Math.min(w.mag-P.clip[P.cur],P.am[w.ammo]);if(P.am[w.ammo]>0){P.clip[P.cur]+=n;P.am[w.ammo]-=n;}sfx.click();if(w.shell&&P.clip[P.cur]<w.mag&&P.am[w.ammo]>0){P.rel=P.rel0=w.rel;}hudK='';}}
  if(P.eat>0){P.eat-=dt;if(P.eat<=0)eaten();}if(P.heal>0){P.heal-=dt;if(P.heal<=0){P.med--;P.hp=Math.min(100,P.hp+55);hands.food.visible=false;toast('상처를 감쌌다');hudK='';}}
  // 물건
  for(let i=G.items.length-1;i>=0;i--){const o=G.items[i],d=Math.hypot(o.x-P.x,o.z-P.z);o.m.gl.material.opacity=.22+.16*Math.sin(G.t*3+i);if(d>(o.y>.4?1.85:1.45)||o.k==='note')continue;let ok=true;if(o.k in FOOD){if(P.food.length>=6){ok=false;if(!o.full){o.full=1;toast('가방이 꽉 찼다. 먼저 먹자');}}else{P.food.push(o.k);toast(FOOD[o.k][0]+' 챙김');}}else if(o.k==='med'){if(P.med>=3)ok=false;else{P.med++;toast('구급상자 챙김');}}else{P.am[o.k]+=AMMO[o.k][1];toast(`${AMMO[o.k][0]} +${AMMO[o.k][1]}`);}
    if(ok){sfx.pick();scene.remove(o.m);G.items.splice(i,1);hudK='';}}
  // 조작하는 물건
  let u=null,bd=2.3;for(const o of G.use){const d=Math.hypot(o.x-P.x,o.z-P.z);if(d<bd&&(touch||d<1||facing(o)>.45)){bd=d;u=o;}}if(!u)for(const o of G.items)if(o.k==='note'){const d=Math.hypot(o.x-P.x,o.z-P.z);if(d<1.9&&facing(o)>.4)u={note:o,label:o.note[3]+' 읽기',hold:0};}
  G.near=u;if(u&&(key.KeyE||inp.use)){if(u.note){inp.use=false;key.KeyE=false;read(u.note);return;}G.hold+=dt;if(G.hold>=u.hold){G.hold=0;inp.use=false;key.KeyE=false;G.use=G.use.filter(x=>x!==u);sfx.click();u.fn(u);if(mode!=='play')return;}}else G.hold=0;
  // 목표
  const ob=G.obj;if(ob&&ob.time&&G.objT>=ob.time){if(ob.done)ob.done();next();}if(ob&&ob.tick)ob.tick(G.objT,dt);
  if(G.train!==undefined&&G.k.train){G.train+=dt;const t=cl(G.train/6,0,1),e=1-(1-t)**3;G.k.train.position.x=140*(1-e);if(!G.trS){G.trS=1;sfx.train();}}
  if(G.boss&&(G.sup-=dt)<0&&ammoAll()<14&&!G.items.some(o=>/^ammo[23]/.test(o.k)&&Math.hypot(o.x-G.k.stairs[0],o.z-G.k.stairs[1])<6))supply();
  // 감염자
  G.navT-=dt;if(G.navT<0){G.navT=.3;flow();}for(const z of G.z)zstep(z,dt);if(mode!=='play')return;for(let i=G.z.length-1;i>=0;i--)if(G.z[i].gone)G.z.splice(i,1);
  G.spT-=dt;const alive=G.z.filter(z=>!z.dead).length;if(G.queue>0&&G.spT<0&&alive<maxZ()){G.spT=rnd(.5,1.3);const c=G.k.spawns.map(p=>[p,Math.hypot(p[0]-P.x,p[1]-P.z)]).filter(p=>p[1]>10&&!(p[1]<32&&facing({x:p[0][0],z:p[0][1]})>.55&&G.i!==2));const p=c.length?pick(c)[0]:null;if(p){G.queue--;const r=Math.random();zombie(r<D.run*(1+G.i*.35)+(G.run||0)?'runner':r>.92-.03*G.i?'guard':'walker',p[0]+rnd(-.8,.8),p[1]+rnd(-.8,.8),'chase');}}
  G.trick-=dt;if(G.trick<0){G.trick=rnd(28,42);if(alive<4&&!(ob&&ob.quiet))G.queue+=S.diff+1;}
  // 말
  G.talkT-=dt;if(G.talkT<0){if(G.talk.length){const [w,t]=G.talk.shift();$('sub').innerHTML=(w?`<b>${w}</b>`:'')+t;G.talkT=1.8+t.length*.085;if(w!=='강도윤'&&w)sfx.radio();}else if(G.talkT>-1)$('sub').textContent='';}
  toastT-=dt;if(toastT<0&&toastT>-1)$('toast').textContent='';
}
function look(dt){ // 카메라와 손
  const t=G?G.t:0,hungry=P.en<30?1:0,am=P.aim;P.shake=Math.max(0,P.shake-dt*1.9);P.kick=(P.kick||0)*Math.exp(-13*dt);P.slide=(P.slide||0)*Math.exp(-22*dt);P.rx*=Math.exp(-6*dt);
  const b=Math.min(1,Math.hypot(P.vx,P.vz)/4),by=Math.abs(Math.sin(P.bob))*.045*b,bx=Math.sin(P.bob)*.026*b,sw=(.0016+hungry*.0055+(P.st<20?.003:0))*(1-.25*am);
  cam.position.set(P.x+Math.cos(P.yaw)*bx,(P.dead?Math.max(.35,cam.position.y-dt*1.6):1.66+by-(P.push>0?.03:0)),P.z-Math.sin(P.yaw)*bx);const sh=P.shake*P.shake*.05;
  cam.rotation.set(cl(P.pitch,-1.45,1.45)+Math.sin(t*1.3)*sw+rnd(-sh,sh)+P.rx,P.yaw+Math.sin(t*.9+1)*sw+rnd(-sh,sh),(P.dead?.9:0)+rnd(-sh,sh)+(P.run?Math.sin(P.bob)*.006:0));
  const f=(cam.userData.fov||70)*(1-.27*am)+(P.run?4:0);if(Math.abs(f-cam.fov)>.05){cam.fov+=(f-cam.fov)*Math.min(1,dt*14);cam.updateProjectionMatrix();}
  torch.position.copy(cam.position).add(qv.set(.22,-.16,-.1).applyQuaternion(cam.quaternion));P.tq=P.tq||cam.quaternion.clone();P.tq.slerp(cam.quaternion,1-Math.exp(-16*dt));torch.target.position.copy(torch.position).add(qv.set(-.015,.012,-1).applyQuaternion(P.tq).multiplyScalar(9));{let q=1;if(G){cam.getWorldDirection(sdv);let d=14;for(const y of [0,-.14,-.28]){sdv.y+=y?-.14:0;const h=ray(cam.position,sdv,14);if(h&&!h.c.floor)d=Math.min(d,h.t*(1-y*.8));}for(const z of G.z){const e=Math.hypot(z.x-P.x,z.z-P.z);if(!z.dead&&e<d&&facing(z)>.95)d=e;}q=cl(d/9,.10,1);}P.tz=(P.tz||q)+(q-(P.tz||q))*Math.min(1,dt*7);torch.intensity=P.torch&&!P.dead?(G.k.out?165:135)*P.tz:0;}
  if(P.mz>0){P.mz-=dt;if(P.mz<=0){hands.mz.visible=false;flash.intensity=0;}}
  const g=P.cur&&GM[P.cur];if(g){const u=g.userData,busy=P.eat>0||P.heal>0,r=P.rel>0?Math.sin(Math.PI*cl(1-P.rel/P.rel0,0,1)):0,dn=(busy?1:0)*.30+P.sw*.5+(P.run?.06:0)+(P.dead?.4:0);P.dn=(P.dn||0)+(dn-(P.dn||0))*(1-Math.exp(-12*dt));const pu=P.push>0?Math.sin(Math.PI*(1-P.push/.5)):0;
    g.position.lerpVectors(u.hip,u.ads,am);g.position.x+=Math.sin(P.bob)*.010*b*(1-am*.8)+(P.dx||0)*.10*(1-am);g.position.y+=-Math.abs(Math.cos(P.bob))*.010*b*(1-am*.8)-P.dn-r*.05+(P.dy||0)*.08+Math.sin(t*1.4)*.0016+P.kick*.006*(1-am*.5);g.position.z+=P.kick*.030-pu*.16;
    g.rotation.set(P.kick*.055*(1-am*.55)-r*.35-P.dn*.9,(P.run?.35:0)*(1-am)+pu*.7+(P.dx||0)*.5,r*.42+(P.dx||0)*.7);if(u.sl)u.sl.position.z=P.slide*.030+(P.clip.pistol===0&&P.rel<=0?.030:0);if(u.mg)u.mg.position.y=P.rel>0&&r>.35?-(r-.35)*.32:0;if(u.pm){const q=P.cd>0?cl(P.cd/.82,0,1):0;u.pm.position.z=q<.72&&q>.1?Math.sin((q-.1)/.62*Math.PI)*.085:0;}}
  if(hands.food.visible){const e=P.eat>0?1-P.eat/P.eat0:1-P.heal/1.8,z=Math.sin(Math.min(1,e*4)*Math.PI/2)*(e>.86?(1-e)/.14:1),bite=P.eat>0?Math.max(0,Math.sin(e*Math.PI*6))*.03:0;hands.food.position.set(-.07+.04*z,-.34+.25*z+bite,-.36+bite*1.2);hands.food.rotation.set(.35+bite*4,.45,.1);if(P.eat>0&&P.eatK!=='meal')hands.it.scale.setScalar(P.eatK==='ramen'||P.eatK==='coffee'?1:1-.45*e);}
  P.dx=(P.dx||0)*Math.exp(-10*dt);P.dy=(P.dy||0)*Math.exp(-10*dt);
  let li=.32+(G.lit?.35:.12)+(G.k.out?.25:0);for(const p of pool)if(p.u)li+=p.intensity/(8+p.position.distanceToSquared(cam.position))*.05;P.li=(P.li||li)+(li-(P.li||li))*Math.min(1,dt*6);vh.intensity=.5+P.li*1.3;vl.intensity=.5+P.li*1.9+(P.mz>0?2:0);vs.environmentIntensity=.55+P.li*.5;
  $('hurt').style.opacity=Math.max(P.hp<30?.42+.12*Math.sin(t*5):0,($('hurt').style.opacity||0)-dt*1.5);$('hung').style.opacity=P.en<30?.25+.5*(1-P.en/30):0;
}
let lt=0;
function lights(dt){const t=G.t;lt-=dt;for(const l of G.k.lamps){let v=l.on?1:0;if(v&&l.flick){const n=Math.sin(t*13+l.x)*Math.sin(t*7.3+l.z)*Math.sin(t*2.1);v=n>.12+l.flick*.2?.08:1;}l.v+=(v-l.v)*Math.min(1,dt*(l.flick?40:4));if(l.g)l.g.material.opacity=l.v*Math.min(.30,.115*l.i)*(l.y>5?1.3:1);if(l.mesh&&(l.lv===undefined||Math.abs(l.lv-l.v)>.02)){l.lv=l.v;if(!l.m2){l.m2=new THREE.MeshBasicMaterial();l.mesh.material=l.m2;}l.m2.color.set(l.c).multiplyScalar(.05+l.v*2.6*Math.min(1.2,l.i));}}
  if(lt<0){lt=.22;const fx=P.x-Math.sin(P.yaw)*5,fz=P.z-Math.cos(P.yaw)*5,w=G.k.lamps.filter(l=>l.on&&l.i>0).map(l=>[l,Math.hypot(l.x-fx,l.z-fz)-l.i*2]).sort((a,b)=>a[1]-b[1]).slice(0,pool.length).map(q=>q[0]);for(const p of pool)p.want=w.includes(p.u);G.wl=w;}
  for(const p of pool){if(p.u&&p.want)p.k=Math.min(1,p.k+dt*3);else{p.k-=dt*4;if(p.k<=0){p.k=0;const n=(G.wl||[]).find(l=>!pool.some(q=>q.u===l));p.u=n||null;p.want=!!n;if(n){p.position.set(n.x,n.y,n.z);p.color.set(n.c);p.distance=n.dist*1.35;}}}p.intensity=p.u?p.k*p.u.v*p.u.i*(p.u.dist>25?420:p.u.y>5.5?118:p.u.y>4?38:24):0;}}
function fxs(dt){for(const q of pf)if(q.visible){q.t-=dt;if(q.t<=0){q.visible=false;continue;}const k=1-q.t/q.l;q.scale.setScalar(q.s*(.5+k*.9));q.position.y+=dt*.25;q.material.opacity=(1-k)*.9;}for(const m of tr)if(m.visible&&(m.t-=dt)<=0)m.visible=false;}

/* ---------- 표시 ---------- */
let hudK='',toastT=0;const toast=s=>{$('toast').textContent=s;toastT=2.2;};
let ct=0;function cross(c){const x=$('x');x.className=c;clearTimeout(ct);ct=setTimeout(()=>x.className='',c==='kill'?260:110);}
const pr=V();
function hud(){
  const w=P.cur&&WP[P.cur],o=G.obj,k=[Math.ceil(P.hp),Math.ceil(P.en),Math.round(P.st),P.cur,P.cur&&P.clip[P.cur],P.cur&&P.am[w.ammo],P.food.join(),P.med,G.step,G.left,o&&o.time?Math.ceil(o.time-G.objT):0,P.rel>0,G.boss&&Math.ceil(G.boss.hp)].join('|');
  if(k!==hudK){hudK=k;const m=(id,v,max,low)=>{const e=$(id);e.className='m'+(v<low?' low':'');e.querySelector('i').style.width=v/max*100+'%';const b=e.querySelector('b');if(id!=='mS')b.textContent=Math.ceil(v);};m('mH',P.hp,100,30);m('mE',P.en,100,30);m('mS',P.st,100,0);
    const cnt={};P.food.forEach(f=>cnt[f]=(cnt[f]||0)+1);const fs=Object.keys(cnt).map(f=>FOOD[f][0]+(cnt[f]>1?' '+cnt[f]:'')).join(', ');$('bag').innerHTML=touch?`음식 <b>${P.food.length}</b> 구급상자 <b>${P.med}</b>`:`<b>F</b> ${fs||'음식 없음'}<br><b>G</b> 구급상자 ${P.med}`;
    $('gun').innerHTML=w?`<b>${P.clip[P.cur]}<small> / ${P.am[w.ammo]}</small></b>${P.rel>0?'장전 중':w.n}`:'';
    const tx=o?(typeof o.text==='function'?o.text(G):o.text):'';$('goal').innerHTML=tx+(o&&o.time?`<small>${Math.max(0,Math.ceil(o.time-G.objT))}초 남음</small>`:o&&o.sub?`<small>${typeof o.sub==='function'?o.sub(G):o.sub}</small>`:'');$('bossb').hidden=!G.boss;if(G.boss)$('bossb').querySelector('i').style.width=cl(G.boss.hp/G.boss.max,0,1)*100+'%';}
  const sp=w?((w.sp+(w.ads-w.sp)*P.aim)*(1+Math.hypot(P.vx,P.vz)/8)+(P.kick||0)*.006)*innerHeight*.72+4:7,xi=$('x').children;const L=8;[[0,-sp-L,2,L],[0,sp,2,L],[-sp-L,0,L,2],[sp,0,L,2]].forEach((q,i)=>{xi[i].style.cssText=`left:${q[0]-(q[2]===2?1:0)}px;top:${q[1]-(q[3]===2?1:0)}px;width:${q[2]}px;height:${q[3]}px`;});$('x').style.opacity=P.aim>.6&&P.cur!=='shotgun'?0:1;
  const u=G.near,a=$('ask');if(u){a.hidden=false;const h=G.hold/(u.hold||1);if(a.dataset.l!==u.label){a.dataset.l=u.label;a.innerHTML=(touch?'':'<kbd>E</kbd>')+u.label+(u.hold>.5&&!touch?' (누르고 있기)':'')+'<i></i>';}a.lastChild.style.width=h*100+'%';}else a.hidden=true;
  const ms=G.use.filter(q=>q.obj),mk=$('mk');if(ms.length){let b=ms[0],bd=1e9;if(ms.length>1&&ms[0].mark){let bf=-2;for(const q of ms){const f=facing(q);if(f>bf){bf=f;b=q;}}}else for(const q of ms){const d=Math.hypot(q.x-P.x,q.z-P.z);if(d<bd){bd=d;b=q;}}const d=Math.hypot(b.x-P.x,b.z-P.z);pr.set(b.x,b.y+.45,b.z).project(cam);let x=pr.x,y=pr.y;if(facing(b)<.1){x=((Math.cos(P.yaw)*(b.x-P.x)-Math.sin(P.yaw)*(b.z-P.z))>0?1:-1)*.94;y=0;}x=cl(x,-.93,.93);y=cl(y,-.5,.62);mk.hidden=d<2.2;mk.style.transform=`translate(-50%,-100%) translate(${(x+1)/2*innerWidth}px,${(1-y)/2*innerHeight}px)`;const s=(b.mark?b.mark+' ':'')+Math.round(d)+'m';if(mk.textContent!==s)mk.textContent=s;}else mk.hidden=true;
  if(touch){B.use.style.display=u?'flex':'none';B.eat.classList.toggle('on',P.en<30&&P.food.length>0);B.med.style.display=P.med?'flex':'none';B.gun.style.display=P.wp.length>1?'flex':'none';}
}

/* ---------- 화면 메뉴 ---------- */
function ui(c,h){const u=$('ui');u.className=c;u.innerHTML=`<div class="pn">${h}</div>`;u.hidden=false;u.scrollTop=0;const b=u.querySelector('.btn');if(b)b.focus({preventScroll:true});}
const opts=()=>`<div class="opt" role="group" aria-label="난이도"><span>난이도</span>${DIFF.map((d,i)=>`<button type="button" data-diff="${i}" aria-pressed="${S.diff===i}">${d.n}</button>`).join('')}</div><div class="opt" role="group" aria-label="화질"><span>화질</span>${['낮음','보통','높음'].map((d,i)=>`<button type="button" data-q="${i}" aria-pressed="${S.q===i}">${d}</button>`).join('')}</div><div class="opt"><span>감도</span><input type="range" id="sens" min=".3" max="2.4" step=".1" value="${S.sens}" aria-label="시점 감도"><button type="button" data-mute="1" aria-pressed="${!S.mute}">소리</button></div>`;
const keysH=()=>touch?`<div class="keys"><span><b>왼쪽 끌기</b> 이동, 끝까지 밀면 달리기</span><span><b>오른쪽 끌기</b> 둘러보기</span><span><b>먹기</b> 배고픔 채우기</span><span><b>가로 화면</b>이 더 편합니다</span></div>`:`<div class="keys"><span><b>WASD</b> 이동</span><span><b>Shift</b> 달리기</span><span><b>마우스 왼쪽</b> 발사</span><span><b>마우스 오른쪽</b> 조준</span><span><b>R</b> 장전</span><span><b>E</b> 조작, 줍기</span><span><b>F</b> 음식 먹기</span><span><b>G</b> 구급상자</span><span><b>V</b> 밀치기</span><span><b>Q, 1~3</b> 무기 바꾸기</span><span><b>T</b> 손전등</span><span><b>Esc</b> 멈춤</span></div>`;
function title(){mode='title';stopIn();unlock();$('hud').hidden=$('tc').hidden=true;$('vig').style.opacity=1;$('hurt').style.opacity=$('hung').style.opacity=0;begin(0,true);for(const g in GM)GM[g].visible=false;hands.food.visible=false;for(const l of G.k.lamps)if((l.x+l.z)%3!==0&&!l.emg&&l.i)l.on=true;P.cur=null;ambience('hall');
  const c=S.ch>0&&S.ch<4;ui('shade',`<h1>마지막<br>비행기</h1><p>폭설로 고립된 인천공항. 배고픔과 감염자를 견디며 마지막 비행기까지 가야 합니다.</p>${opts()}${c?`<button class="btn" data-do="cont">${S.ch+1}장 ${CHAPTERS[S.ch].name} 이어 하기</button><button class="btn s" data-do="new">처음부터</button>`:`<button class="btn" data-do="new">시작하기</button>`}${keysH()}<p class="q">총격과 어두운 장면이 있어 어른이나 중학생 이상에게 권합니다. 아이와 함께라면 <a href="../airport-zombie/" style="color:var(--sign)">졸음 좀비 대소동</a>을 해보세요. 꾸며 낸 이야기이며 실제 인천국제공항과 관련이 없습니다.</p>`);}
function showCard(i){mode='card';$('hud').hidden=$('tc').hidden=true;const C=CHAPTERS[i];ui('solid',`<p class="q">${i+1}장</p><h2>${C.name}</h2>${C.card.map(p=>`<p>${p}</p>`).join('')}<button class="btn" data-do="go" data-i="${i}">계속</button>`);}
function play(){mode='play';$('ui').hidden=true;$('hud').hidden=false;$('tc').hidden=!touch;document.body.classList.toggle('touch',touch);lock();last=performance.now();}
function pause(){if(mode!=='play')return;mode='pause';stopIn();unlock();ui('shade',`<h2>멈춤</h2>${opts()}<button class="btn" data-do="resume">계속하기</button><button class="btn s" data-do="retry">이 장 다시 하기</button><button class="btn s" data-do="title">처음 화면</button>${keysH()}`);}
function read(o){mode='note';stopIn();unlock();sfx.cloth();if(!o.read){o.read=1;P.notes++;}ui('shade',`<h2>${o.note[3]}</h2><pre>${o.note[4]}</pre><button class="btn" data-do="resume">내려놓기</button>`);scene.remove(o.m);G.items=G.items.filter(x=>x!==o);}
function ending(n){mode='end';stopIn();unlock();ambience(null);const E=ENDINGS[n];if(!S.ends.includes(n))S.ends.push(n);S.cp=0;S.ch=0;S.load=null;keep();$('hud').hidden=$('tc').hidden=true;n?sfx.chime():sfx.jet();const t=Math.round(P.time/60);
  ui('solid',`<h2>${E.t}</h2>${E.p.map(p=>`<p>${p}</p>`).join('')}<p class="q">쓰러뜨린 감염자 ${P.kills}, 먹은 음식 ${P.ate}, 읽은 기록 ${P.notes}, 걸린 시간 ${t}분. 결말 ${S.ends.length} / 2</p><button class="btn" data-do="title">처음 화면</button>`);}
$('ui').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;audio(S);const d=b.dataset;
  if(d.diff!==undefined){S.diff=+d.diff;keep();sel(b);}if(d.q!==undefined){quality(+d.q);keep();sel(b);if(G)snowInit(G.k);}if(d.mute){S.mute=!S.mute;keep();b.setAttribute('aria-pressed',!S.mute);audio(S);}
  if(d.do==='new'){S.cp=0;S.ch=0;S.load=null;keep();showCard(0);}if(d.do==='cont')showCard(S.ch);if(d.do==='go'){begin(+d.i);play();}if(d.do==='retry'){begin(G.i);play();}if(d.do==='resume')play();if(d.do==='title')title();});
const sel=b=>b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));
$('ui').addEventListener('input',e=>{if(e.target.id==='sens'){S.sens=+e.target.value;keep();}});

/* ---------- 조작 ---------- */
const cv=$('c');let locked=false,drag=null;
function lock(){if(touch||!cv.requestPointerLock)return;try{const p=cv.requestPointerLock();if(p&&p.catch)p.catch(()=>{});}catch(e){}}
function unlock(){if(document.pointerLockElement)document.exitPointerLock();}
function stopIn(){for(const k in key)key[k]=false;Object.assign(inp,{mx:0,mz:0,fire:false,ads:false,use:false,run:false});joy=null;$('stick').hidden=true;}
document.addEventListener('pointerlockchange',()=>{const l=!!document.pointerLockElement;if(locked&&!l&&mode==='play')pause();locked=l;});
const turnBy=(x,y,k)=>{const q=k*S.sens*(1-.45*P.aim);P.yaw-=x*q;P.pitch=cl(P.pitch-y*q,-1.4,1.4);P.dx=cl((P.dx||0)-x*.0012,-.12,.12);P.dy=cl((P.dy||0)+y*.0012,-.12,.12);};
addEventListener('mousemove',e=>{if(mode!=='play'||touch)return;if(locked||drag)turnBy(e.movementX,e.movementY,.0021);});
cv.addEventListener('mousedown',e=>{if(mode!=='play'||touch)return;audio(S);if(!locked){lock();drag=true;}if(e.button===0)inp.fire=true;if(e.button===2)inp.ads=true;});
addEventListener('mouseup',e=>{drag=null;if(touch)return;if(e.button===0)inp.fire=false;if(e.button===2)inp.ads=false;});
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('wheel',()=>{if(mode==='play')cycle();},{passive:true});
addEventListener('keydown',e=>{if(mode!=='play'){if(e.code==='Escape'&&mode==='note')play();return;}if(['Space','Tab','ArrowUp','ArrowDown'].includes(e.code)||e.ctrlKey)e.preventDefault();key[e.code]=true;if(e.repeat)return;
  if(e.code==='KeyR')reload();if(e.code==='KeyF')eat();if(e.code==='KeyG')heal();if(e.code==='KeyV')shove();if(e.code==='KeyQ')cycle();if(e.code==='KeyT'){P.torch=!P.torch;sfx.click();}if(/^Digit[1-3]$/.test(e.code)){const n=['pistol','shotgun','rifle'][+e.code[5]-1];if(P.wp.includes(n))weapon(n);}if(e.code==='Escape'||e.code==='KeyP')pause();});
addEventListener('keyup',e=>{key[e.code]=false;});addEventListener('blur',()=>{if(mode==='play'&&!window.__test)pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
let joy=null,lk=null;const B={};
function touchUI(){const t=$('tc');const mk=(id,s,sz,r,b,dn,up,drg)=>{const e=document.createElement('button');e.type='button';e.textContent=s;e.style.cssText=`width:${sz}px;height:${sz}px;right:calc(${r}px + env(safe-area-inset-right));bottom:calc(${b}px + env(safe-area-inset-bottom))`;let p=null;e.addEventListener('pointerdown',v=>{v.preventDefault();v.stopPropagation();audio(S);dn(e);p={x:v.clientX,y:v.clientY};e.setPointerCapture(v.pointerId);});e.addEventListener('pointermove',v=>{if(p&&drg){turnBy(v.clientX-p.x,v.clientY-p.y,.0062);p={x:v.clientX,y:v.clientY};}});for(const n of ['pointerup','pointercancel'])e.addEventListener(n,()=>{p=null;if(up)up(e);});t.append(e);B[id]=e;};
  mk('fire','발사',84,22,84,()=>inp.fire=true,()=>inp.fire=false,true);mk('ads','조준',58,116,64,e=>{inp.ads=!inp.ads;e.classList.toggle('on',inp.ads);});mk('rel','장전',54,120,132,()=>reload());mk('eat','먹기',58,20,182,()=>eat());mk('push','밀치기',54,84,186,()=>shove());mk('gun','무기',50,146,196,()=>cycle());mk('med','치료',50,20,250,()=>heal());mk('use','조작',74,188,92,()=>inp.use=true,()=>inp.use=false);mk('pz','멈춤',46,14,0,()=>pause());B.pz.style.bottom='auto';B.pz.style.top='calc(10px + env(safe-area-inset-top))';B.pz.style.borderRadius='8px';B.use.style.background='rgba(255,210,31,.5)';}
cv.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;if(!touch){touch=true;document.body.classList.add('touch');$('tc').hidden=mode!=='play';hudK='';}if(mode!=='play')return;audio(S);cv.setPointerCapture(e.pointerId);if(e.clientX<innerWidth*.42&&!joy){joy={id:e.pointerId,x:e.clientX,y:e.clientY};const s=$('stick');s.hidden=false;s.style.left=joy.x+'px';s.style.top=joy.y+'px';s.firstChild.style.transform='';}else if(!lk)lk={id:e.pointerId,x:e.clientX,y:e.clientY};});
cv.addEventListener('pointermove',e=>{if(joy&&joy.id===e.pointerId){let x=e.clientX-joy.x,y=e.clientY-joy.y;const m=Math.hypot(x,y),k=m>50?50/m:1;inp.run=m>66&&-y>Math.abs(x)*.8;x*=k;y*=k;inp.mx=x/50;inp.mz=-y/50;$('stick').firstChild.style.transform=`translate(${x}px,${y}px)`;$('stick').style.borderColor=inp.run?'#ffd21f':'';}else if(lk&&lk.id===e.pointerId&&mode==='play'){turnBy(e.clientX-lk.x,e.clientY-lk.y,.0062);lk.x=e.clientX;lk.y=e.clientY;}});
for(const n of ['pointerup','pointercancel'])cv.addEventListener(n,e=>{if(joy&&joy.id===e.pointerId){joy=null;inp.mx=inp.mz=0;inp.run=false;$('stick').hidden=true;}if(lk&&lk.id===e.pointerId)lk=null;});

/* ---------- 반복 ---------- */
let last=0,slow=0,acc=0,fr=0;
function render(){R.clear();if(S.q===2&&G)mirror();if(comp)comp.render();else{R.setRenderTarget(null);R.clear();R.render(scene,cam);R.clearDepth();R.render(vs,vc);}}
function frame(now){requestAnimationFrame(frame);const raw=(now-last)/1000;last=now;const dt=Math.min(.05,raw||0);if(window.__hold||mode==='load')return;
  if(G){if(mode==='play'){step(dt);if(G&&mode==='play'){look(dt);hud();}}
    else if(mode==='title'){G.t+=dt;const t=G.t*.045;P.x=-3+Math.sin(t)*9;P.z=16.5;P.yaw=Math.sin(t*.8)*.35-.05;P.pitch=.02;for(const z of G.z)if(!z.dead){z.see=1;zstep(z,dt);}look(dt);torch.intensity=60;}
    else if(mode==='dead'){G.t+=dt;for(const z of G.z)z.a.update(dt);look(dt);}
    if(['play','title','dead','pause','note'].includes(mode)){lights(dt);if(mode!=='pause'&&mode!=='note'){fxs(dt);snowStep(dt);if(G.cap)G.cap.update(dt);}render();}}
  if(mode==='play'&&raw<.5){acc+=raw;fr++;if(acc>4){const f=fr/acc;acc=fr=0;if(f<26&&S.q>0){if(++slow>=2){slow=0;quality(S.q-1);snowInit(G.k);toast('기기에 맞춰 화질을 낮췄습니다');}}else slow=0;}}}
async function boot(){
  try{W.buildMaterials();env();guns();fxInit();touchUI();quality(S.q);await A.load(S.q<2,p=>{$('bar').firstChild.style.width=p*100+'%';});title();requestAnimationFrame(frame);}
  catch(e){console.error(e);$('ld').textContent='불러오지 못했습니다. 새로고침하거나 최신 크롬, 사파리에서 열어 주세요.';}}
window.__g={shove,get G(){return G;},get P(){return P;},get mode(){return mode;},S,step,look,lights,fxs,hud,render,begin,play,quality,fill,stepDir,inp,key,ray,sees,eat,heal,reload,weapon,cycle,title,cam,facing,WP,snowStep,ending,size,R,setTouch:v=>{touch=v;document.body.classList.toggle('touch',v);}};
boot();
