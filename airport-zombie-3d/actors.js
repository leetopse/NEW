// 감염자와 사람: 모델, 동작, 맞은 곳 판정
import * as THREE from 'three';
import {GLTFLoader} from './lib/jsm/loaders/GLTFLoader.js';
import {clone} from './lib/jsm/utils/SkeletonUtils.js';
export const KIND={
  walker:{hp:100,sp:[.75,1.15],dmg:14,models:['m_track','m_suit','f_pink','f_suit','f_knit'],clips:['walk1','walk2','walk3']},
  runner:{hp:75,sp:[2.7,3.3],dmg:12,models:['m_track','f_knit','f_suit'],clips:['run1','run2']},
  guard:{hp:210,sp:[.95,1.2],dmg:18,models:['m_guard'],clips:['walk1','walk2'],armor:.6},
  boss:{hp:1500,sp:[1.5,1.5],dmg:30,models:['m_crew'],clips:['walk2'],size:1.3,armor:.45}};
const NAMES=['m_track','m_suit','f_pink','f_suit','m_crew','m_guard','f_knit','pilot'];
const src={},clips={};let rest;
const V=(x,y,z)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),D=Math.PI/180;
export async function load(small,prog){
  const L=new GLTFLoader(),TL=new THREE.TextureLoader();let n=0;const tot=NAMES.length*7+1,tick=()=>prog(++n/tot);
  const tx=async(u,srgb)=>{const t=await TL.loadAsync(u);let q=t;if(small&&t.image.width>512){const c=document.createElement('canvas');c.width=512;c.height=512*t.image.height/t.image.width;c.getContext('2d').drawImage(t.image,0,0,c.width,c.height);q=new THREE.CanvasTexture(c);t.dispose();}q.flipY=true;q.wrapS=q.wrapT=THREE.RepeatWrapping;if(srgb)q.colorSpace=THREE.SRGBColorSpace;q.anisotropy=4;tick();return q;};
  const mv=fetch('models/moves.json').then(r=>r.json());
  await Promise.all(NAMES.map(async m=>{const p='models/'+m;const [g,b,bn,h,hn,x]=await Promise.all([L.loadAsync(p+'.glb').then(r=>{tick();return r;}),tx(p+'_body.webp',1),tx(p+'_bodyN.webp'),tx(p+'_head.webp',1),tx(p+'_headN.webp'),tx(p+'_x.webp',1)]);
    const S=THREE.MeshStandardMaterial,mats={body:new S({map:b,normalMap:bn,roughness:.82}),head:new S({map:h,normalMap:hn,roughness:.62}),x:new S({map:x,roughness:.6,alphaTest:.35,side:THREE.DoubleSide})};
    g.scene.traverse(o=>{if(o.isSkinnedMesh){o.material=mats[o.name.replace(/_\d+$/,'')]||mats.body;o.castShadow=true;o.receiveShadow=true;}});src[m]=g.scene;tick();}));
  const j=await mv;rest=j.rest;for(const c of j.clips)build(c);poses();tick();
}
const isArm=b=>/_(Clavicle|UpperArm|Forearm|Hand|Finger)/.test(b);
function build(c){const T=[...Array(c.k)].map((_,i)=>i*c.d/(c.k-1)),body=[],arm=[];for(const b in c.tr){const t=new THREE.QuaternionKeyframeTrack(b+'.quaternion',T,c.tr[b].map(v=>v/32767));(isArm(b)?arm:body).push(t);}
  body.push(new THREE.VectorKeyframeTrack('Bip01.position',T,c.pos));clips[c.n]={body:new THREE.AnimationClip(c.n,c.d,body),arm:new THREE.AnimationClip(c.n+'A',c.d,arm),speed:c.speed};}
/* 쉬는 자세를 기준으로 관절을 돌려 새 동작을 만든다 */
const rq=b=>new THREE.Quaternion(...rest[b].q),rp=b=>V(...rest[b].p);
const local=(b,r)=>{const p=rest[b].par,q=r.clone().multiply(rq(b));return p?rq(p).invert().multiply(q):q;};
const eu=(x,y=0,z=0)=>Q().setFromEuler(new THREE.Euler(x*D,y*D,z*D));
function aim(side,t1,t2,t3){const U=`Bip01_${side}_UpperArm`,F=`Bip01_${side}_Forearm`,H=`Bip01_${side}_Hand`,G=`Bip01_${side}_Finger2`,dir=(a,b)=>rp(b).sub(rp(a)).normalize(),s=side==='L'?1:-1,w=t=>V(t[0]*s,t[1],t[2]).normalize();
  const r1=Q().setFromUnitVectors(dir(U,F),w(t1)),A1=r1.clone(),r2=Q().setFromUnitVectors(dir(F,H),w(t2).applyQuaternion(A1.clone().invert())),A2=A1.clone().multiply(r2),r3=Q().setFromUnitVectors(dir(H,G),w(t3).applyQuaternion(A2.clone().invert()));
  return {[U]:local(U,r1),[F]:local(F,r2),[H]:local(H,r3)};}
function curl(o,side,a){for(const f of [1,2,3,4])for(const k of ['','1']){const b=`Bip01_${side}_Finger${f}${k}`;if(rest[b])o[b]=local(b,Q().setFromAxisAngle(V(0,0,side==='L'?-1:1),a*D));}return o;}
function make(name,keys){const T=keys.map(k=>k[0]),tr={},pos=[];for(const [,p,y] of keys){for(const b in p)(tr[b]=tr[b]||[]).push(...p[b].toArray());if(y!==undefined)pos.push(0,y*100,0);}
  const l=[];for(const b in tr)l.push(new THREE.QuaternionKeyframeTrack(b+'.quaternion',T,tr[b]));if(pos.length)l.push(new THREE.VectorKeyframeTrack('Bip01.position',T,pos));clips[name]=new THREE.AnimationClip(name,T[T.length-1],l);}
function poses(){
  const arms=(l,r,a=22)=>curl(curl({...aim('L',...l),...aim('R',...r)},'L',a),'R',a);
  const f=(x,y,z)=>[x,y,z];
  make('reach',[[0,arms([f(.12,-.22,1),f(-.1,.12,1),f(-.05,-.35,1)],[f(.2,-.42,1),f(-.12,.1,1),f(0,-.5,1)])],[.8,arms([f(.18,-.34,1),f(-.05,.2,1),f(.05,-.2,1)],[f(.1,-.25,1),f(-.2,.02,1),f(0,-.3,1)])],[1.7,arms([f(.05,-.16,1),f(-.2,.05,1),f(-.05,-.45,1)],[f(.25,-.5,1),f(-.05,.25,1),f(.05,-.6,1)])],[2.4,arms([f(.12,-.22,1),f(-.1,.12,1),f(-.05,-.35,1)],[f(.2,-.42,1),f(-.12,.1,1),f(0,-.5,1)])]]);
  const sp=(a,b,h)=>({Bip01_Spine1:local('Bip01_Spine1',eu(a)),Bip01_Spine2:local('Bip01_Spine2',eu(a,b)),Bip01_Head:local('Bip01_Head',eu(h)),Bip01_MJaw:local('Bip01_MJaw',eu(18))});
  make('attack',[[0,{...arms([f(.2,-.1,1),f(0,.3,1),f(0,0,1)],[f(.2,-.3,1),f(0,.1,1),f(0,-.2,1)]),...sp(0,0,0)}],[.32,{...arms([f(.45,.55,.7),f(.1,1,.35),f(0,.8,.7)],[f(.45,.35,.7),f(.1,1,.5),f(0,.7,.8)],35),...sp(-12,14,-14)}],[.52,{...arms([f(-.05,-.15,1),f(-.35,-.3,1),f(-.2,-.7,.8)],[f(0,-.25,1),f(-.35,-.35,1),f(-.2,-.7,.8)],45),...sp(20,-12,-24)}],[.72,{...arms([f(0,-.45,1),f(-.3,-.35,1),f(-.2,-.8,.8)],[f(.05,-.5,1),f(-.3,-.4,1),f(-.2,-.8,.8)],45),...sp(16,-6,-16)}],[1.05,{...arms([f(.15,-.3,1),f(-.1,.1,1),f(0,-.3,1)],[f(.2,-.42,1),f(-.12,.1,1),f(0,-.5,1)]),...sp(0,0,0)}]]);
  const legs=(t,c,t2=t,c2=c)=>({Bip01_L_Thigh:local('Bip01_L_Thigh',eu(-t)),Bip01_L_Calf:local('Bip01_L_Calf',eu(c)),Bip01_R_Thigh:local('Bip01_R_Thigh',eu(-t2)),Bip01_R_Calf:local('Bip01_R_Calf',eu(c2)),Bip01_L_Foot:local('Bip01_L_Foot',eu(20)),Bip01_R_Foot:local('Bip01_R_Foot',eu(12))});
  const body=(x,y,z,s,h,hy=0)=>({Bip01:local('Bip01',eu(x,y,z)),Bip01_Pelvis:local('Bip01_Pelvis',Q()),Bip01_Spine:local('Bip01_Spine',Q()),Bip01_Spine1:local('Bip01_Spine1',eu(s)),Bip01_Spine2:local('Bip01_Spine2',eu(s)),Bip01_Neck:local('Bip01_Neck',eu(h/2)),Bip01_Head:local('Bip01_Head',eu(h,hy))});
  const loose=[f(.7,-.6,.35),f(.5,-.5,.6),f(.3,-.6,.6)];
  make('dieB',[[0,{...body(-6,0,0,-6,-10),...legs(12,16,4,10),...arms(loose,loose,20)},.88],[.26,{...body(-22,8,4,-10,-24),...legs(34,62,20,48),...arms([f(.6,-.1,.8),f(.5,.2,.8),f(.2,.3,.8)],[f(.8,-.2,.6),f(.6,.2,.7),f(.3,.2,.8)],20)},.72],[.58,{...body(-68,12,6,-2,8),...legs(58,72,40,60),...arms([f(.8,.1,.5),f(.6,.4,.6),f(.3,.5,.6)],[f(.9,0,.4),f(.7,.3,.5),f(.4,.4,.6)],20)},.36],[.80,{...body(-91,14,4,0,-14,14),...legs(10,16,24,44),...arms([f(1,.2,-.1),f(.9,.5,0),f(.7,.7,.1)],[f(1,-.3,-.1),f(.8,-.5,.1),f(.6,-.6,.2)],35)},.12],[.93,{...body(-87,14,4,0,-6,20),...legs(14,20,28,48),...arms([f(1,.2,0),f(.9,.5,.1),f(.7,.7,.1)],[f(1,-.3,0),f(.8,-.5,.1),f(.6,-.6,.2)],35)},.15],[1.1,{...body(-90,14,4,0,-10,26),...legs(8,14,24,46),...arms([f(1,.2,-.12),f(.9,.5,-.05),f(.7,.7,0)],[f(1,-.3,-.12),f(.8,-.5,-.05),f(.6,-.6,0)],35)},.115]]);
  make('dieF',[[0,{...body(4,0,0,8,10),...legs(8,14,2,8),...arms(loose,loose,20)},.88],[.34,{...body(4,-6,0,14,24),...legs(-4,88,-8,96),...arms([f(.5,-.8,.2),f(.3,-.9,.3),f(.2,-.9,.2)],[f(.5,-.8,.2),f(.3,-.9,.3),f(.2,-.9,.2)],20)},.50],[.50,{...body(10,-8,0,20,28),...legs(-2,92,-6,98),...arms([f(.5,-.8,.3),f(.3,-.9,.3),f(.2,-.9,.2)],[f(.5,-.8,.3),f(.3,-.9,.3),f(.2,-.9,.2)],20)},.47],[.82,{...body(70,-10,3,4,-10,20),...legs(-8,54,-4,60),...arms([f(.7,.1,.6),f(.3,.6,.7),f(.1,.9,.3)],[f(.8,-.3,.5),f(.6,-.4,.6),f(.4,-.6,.5)],30)},.26],[.98,{...body(91,-10,3,0,-6,50),...legs(-2,10,-6,26),...arms([f(.8,.4,.1),f(.3,1,.12),f(0,1,.1)],[f(.9,-.5,.1),f(.6,-.8,.12),f(.4,-.9,.1)],30)},.135],[1.2,{...body(90,-10,3,0,-2,58),...legs(0,6,-4,20),...arms([f(.8,.4,.1),f(.3,1,.12),f(0,1,.1)],[f(.9,-.5,.1),f(.6,-.8,.12),f(.4,-.9,.1)],30)},.125]]);
}
const pick=a=>a[Math.random()*a.length|0],tmp=V(0,0,0),tA=V(0,0,0),tB=V(0,0,0),qT=Q();
export class Actor{
  constructor(model,size=1){this.model=model;this.g=new THREE.Group();const s=clone(src[model]);s.scale.setScalar(.01*size*(.96+Math.random()*.08));this.g.add(s);this.s=s;this.size=size;this.b={};s.traverse(o=>{if(o.isBone)this.b[o.name]=o;if(o.isSkinnedMesh){o.boundingSphere=new THREE.Sphere(V(0,0,90),230);o.frustumCulled=true;}});this.mix=new THREE.AnimationMixer(s);this.a={};this.vis=true;}
  act(n,part){const k=n+(part||'');if(!this.a[k]){const c=clips[n];this.a[k]=this.mix.clipAction(part?c[part]:c.body||c);}return this.a[k];}
  /* 이동 동작: 몸은 실제 걸음, 팔은 뻗은 자세를 섞는다 */
  move(n,speed,reach){if(this.cur!==n){const o=this.cur;for(const p of ['body','arm']){const a=this.act(n,p);a.reset();a.time=Math.random()*clips[n].body.duration;a.setEffectiveWeight(p==='arm'?1-reach:1);a.play();if(o){this.act(o,p).fadeOut(.25);a.fadeIn(.25);}}this.cur=n;}
    const sp=clips[n].speed,ts=sp?Math.max(.25,speed/(sp*this.size)):1;this.act(n,'body').timeScale=ts;this.act(n,'arm').timeScale=ts;
    if(reach>0){const r=this.act('reach');if(!r.isRunning())r.reset().play();r.setEffectiveWeight(reach);this.act(n,'arm').setEffectiveWeight(1-reach);}else if(this.a.reach){this.a.reach.stop();this.act(n,'arm').setEffectiveWeight(1);}}
  once(n,fade=.1,ts=1){const a=this.act(n);a.reset();a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;a.timeScale=ts;a.setEffectiveWeight(n==='attack'?6:1);a.fadeIn(fade).play();return a;}
  die(front){for(const k in this.a)this.a[k].fadeOut(.14);this.cur=null;this.once(front?'dieB':'dieF',.14,1.15);}
  update(dt){this.mix.update(dt);if(this.twist){this.twist.t-=dt*4;if(this.twist.t<=0)this.twist=null;else{const b=this.b.Bip01_Spine1;qT.setFromAxisAngle(tmp.set(this.twist.x,this.twist.y,this.twist.z),this.twist.t*this.twist.a);b.quaternion.multiply(qT);}}}
  jolt(a){this.twist={x:Math.random()-.5,y:Math.random()-.5,z:Math.random()-.2,t:1,a};}
  /* 총알 판정: 머리 구, 몸통과 다리 캡슐 */
  hit(o,d,max){this.g.updateMatrixWorld(true);const S=this.size;const P=(n,v)=>v.setFromMatrixPosition(this.b[n].matrixWorld);let best=null;const add=(t,part)=>{if(t!==null&&t<max&&(!best||t<best.t))best={t,part};};
    P('Bip01_Head',tA);P('Bip01_Neck',tB);tmp.copy(tA).sub(tB).normalize();tA.addScaledVector(tmp,.085*S);add(raySphere(o,d,tA,.145*S),'head');
    P('Bip01_Pelvis',tA);P('Bip01_Neck',tB);add(rayCaps(o,d,tA,tB,.205*S),'body');
    for(const q of ['L','R']){P(`Bip01_${q}_Thigh`,tA);P(`Bip01_${q}_Foot`,tB);add(rayCaps(o,d,tA,tB,.10*S),'leg');}
    return best;}
}
function raySphere(o,d,c,r){const x=c.x-o.x,y=c.y-o.y,z=c.z-o.z,b=x*d.x+y*d.y+z*d.z,q=x*x+y*y+z*z-b*b;if(b<0||q>r*r)return null;return b-Math.sqrt(r*r-q);}
function rayCaps(o,d,a,b,r){let best=null;const n=6;for(let i=0;i<=n;i++){const t=raySphere(o,d,{x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n,z:a.z+(b.z-a.z)*i/n},r);if(t!==null&&(best===null||t<best))best=t;}return best;}
export {pick};
