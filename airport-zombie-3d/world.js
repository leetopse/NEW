// 공항 공간을 코드로 짓는 부품 모음
import * as THREE from 'three';
import {mergeGeometries} from './lib/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from './lib/jsm/geometries/RoundedBoxGeometry.js';

let seed=11;export const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
export const rr=(a,b)=>a+R()*(b-a),setSeed=s=>{seed=s;};
const FONT='"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';

/* ---------- 텍스처 ---------- */
export function canvas(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c;}
function tex(c,rep=true,srgb=true){const t=new THREE.CanvasTexture(c);if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
function field(n,cells){ // 이어지는 노이즈
  const g=[];for(let o=0,c=cells;o<5&&c<=n/2;o++,c*=2){const a=new Float32Array(c*c);for(let i=0;i<a.length;i++)a[i]=R();g.push([c,a,Math.pow(.55,o)]);}
  const out=new Float32Array(n*n);let tot=0;for(const q of g)tot+=q[2];
  for(const [c,a,w] of g)for(let y=0;y<n;y++){const fy=y/n*c,iy=fy|0,ty=fy-iy,sy=ty*ty*(3-2*ty),y1=(iy+1)%c;for(let x=0;x<n;x++){const fx=x/n*c,ix=fx|0,tx=fx-ix,sx=tx*tx*(3-2*tx),x1=(ix+1)%c;const p=a[iy*c+ix]*(1-sx)+a[iy*c+x1]*sx,q=a[y1*c+ix]*(1-sx)+a[y1*c+x1]*sx;out[y*n+x]+=(p*(1-sy)+q*sy)*w/tot;}}
  return out;}
function pix(n,f){return canvas(n,n,(g)=>{const d=g.createImageData(n,n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const c=f(x,y),i=(y*n+x)*4;d.data[i]=c[0];d.data[i+1]=c[1];d.data[i+2]=c[2];d.data[i+3]=c[3]===undefined?255:c[3];}g.putImageData(d,0,0);});}
function normalMap(n,h,s){return tex(pix(n,(x,y)=>{const a=h[y*n+(x+1)%n]-h[y*n+(x+n-1)%n],b=h[((y+1)%n)*n+x]-h[((y+n-1)%n)*n+x],l=Math.hypot(a*s,b*s,1);return[(-a*s/l*.5+.5)*255,(b*s/l*.5+.5)*255,(1/l*.5+.5)*255];}),true,false);}
const mix=(a,b,t)=>a+(b-a)*t,cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));

export const M={};      // 재질
export function buildMaterials(){
  setSeed(11);const N=512,n1=field(N,4),n2=field(N,16),n3=field(N,64),S=THREE.MeshStandardMaterial;
  const seam=(x,y,k,w)=>{const a=x%k,b=y%k;return a<w||b<w||a>=k-w||b>=k-w;};
  // 광택 석재 바닥
  const fl=pix(N,(x,y)=>{const i=y*N+x,t=((x/256|0)+(y/256|0))%2,sp=R();let v=158+t*7+(n2[i]-.5)*34+(n3[i]-.5)*26;if(sp<.05)v-=38*R();if(sp>.965)v+=26;const d=cl((n1[i]-.52)*3.2);v*=1-.2*d;if(seam(x,y,256,1.5))v*=.55;return[v*.97,v*.975,v];});
  const fr=pix(N,(x,y)=>{const i=y*N+x;let v=.20+.34*cl((n1[i]-.45)*2.6)+.12*n3[i];if(seam(x,y,256,1.5))v=.85;return[0,v*255,0];});
  M.floor=new S({map:tex(fl),roughnessMap:tex(fr,true,false),roughness:1,metalness:0});
  M.wall=new S({map:tex(pix(N,(x,y)=>{const i=y*N+x;let v=142+(n1[i]-.5)*26+(n3[i]-.5)*8;v*=1-.25*cl((n1[i]-.55)*3);if(x%256<2||y%256<2)v*=.62;return[v*.98,v,v*1.01];})),roughness:.55,metalness:.08});
  M.concrete=new S({map:tex(pix(N,(x,y)=>{const i=y*N+x;let v=112+(n1[i]-.5)*46+(n2[i]-.5)*30+(n3[i]-.5)*22;return[v,v*.99,v*.97];})),roughness:.92});
  M.ceil=new S({map:tex(pix(N,(x,y)=>{const i=y*N+x;let v=92+(n1[i]-.5)*18;const a=x%64;if(a<8)v*=.28;else if(a<11)v*=1.35;return[v*.96,v*.98,v];})),roughness:.6,metalness:.35,side:THREE.DoubleSide});
  M.steel=new S({color:0xaab2ba,roughness:.34,metalness:.9,map:tex(pix(256,(x,y)=>{const v=205+(n3[(y*2)*N+((x*17)%N)]-.5)*46;return[v,v,v];}))});
  M.dark=new S({color:0x1b1e23,roughness:.5,metalness:.35});M.black=new S({color:0x0c0d10,roughness:.38,metalness:.2});
  M.white=new S({color:0xd4d8dc,roughness:.42,metalness:.05});M.navy=new S({color:0x1f3557,roughness:.5});
  M.rubber=new S({color:0x141416,roughness:.9});M.red=new S({color:0xa62220,roughness:.45,metalness:.3});M.yellow=new S({color:0xd9a514,roughness:.5});M.orange=new S({color:0xd2541c,roughness:.6});
  M.wood=new S({map:tex(pix(256,(x,y)=>{const v=n2[y*N+((x>>3)*1)]*.5+n3[(y*2)*N+(x>>2)]*.5,q=(y%64<2)?.55:1;return[mix(92,150,v)*q,mix(60,104,v)*q,mix(36,66,v)*q];})),roughness:.55});
  M.fabric=new S({map:tex(pix(256,(x,y)=>{const v=((x+y)%4<2?1:.82)*(.8+.4*n3[y*N+x]);return[34*v,48*v,72*v];})),roughness:.95});
  M.carpet=new S({map:tex(pix(256,(x,y)=>{const v=.75+.5*R(),s=((x>>5)+(y>>5))%2;return[(s?62:52)*v,(s?66:56)*v,(s?80:72)*v];})),roughness:1});
  M.leaf=new S({map:tex(canvas(256,256,(g)=>{g.clearRect(0,0,256,256);for(let i=0;i<90;i++){g.save();g.translate(128+rr(-26,26),250-rr(0,40));g.rotate(rr(-1.25,1.25));const l=rr(110,215);g.fillStyle=`hsl(${rr(95,135)},${rr(28,46)}%,${rr(13,30)}%)`;g.beginPath();g.moveTo(-3,0);g.quadraticCurveTo(-rr(6,13),-l*.55,0,-l);g.quadraticCurveTo(rr(6,13),-l*.55,3,0);g.fill();g.restore();}}),false),alphaTest:.45,side:THREE.DoubleSide,roughness:.8});
  M.glass=new S({color:0x8fb0c4,transparent:true,opacity:.17,roughness:.05,metalness:.5,depthWrite:false,side:THREE.DoubleSide});
  M.frost=new S({color:0xb9cad4,transparent:true,opacity:.62,roughness:.4,depthWrite:false,side:THREE.DoubleSide});
  M.shutter=new S({map:tex(pix(256,(x,y)=>{const a=y%16,v=(a<2?.35:a<8?.95:.7)*(.85+.3*n2[y*N+x]);return[130*v,134*v,138*v];})),roughness:.45,metalness:.6});
  M.snow=new S({map:tex(pix(N,(x,y)=>{const i=y*N+x,t=cl((n1[i]*.65+n2[i]*.35-.40)*5),g=78+(n3[i]-.5)*44+(n2[i]-.5)*24,s=205+(n3[i]-.5)*30+(n2[i]-.5)*30;return[mix(g,s,t),mix(g*1.01,s*1.02,t),mix(g*1.04,s*1.07,t)];})),roughness:.88,normalMap:normalMap(N,n2,5)});
  M.goods=['#8d2f35','#c49a3c','#2f5f86','#3f7a52','#c9c4b6','#6a4a86','#b8612d','#23262d'].map(c=>new S({color:c,roughness:.45}));
  M.case=['#23324a','#5a1f24','#2f3a34','#6d6a63','#141518','#8a6a35'].map(c=>new S({color:c,roughness:.38,metalness:.12}));
  M.lampOn=new THREE.MeshBasicMaterial({color:new THREE.Color(3.2,3.1,2.9)});M.lampOff=new S({color:0x59606a,roughness:.4});
  M.exit=new THREE.MeshBasicMaterial({color:new THREE.Color(.2,1.5,.6)});M.redGlow=new THREE.MeshBasicMaterial({color:new THREE.Color(3,.25,.15)});
  // 바닥 그림자, 빛 웅덩이
  const rad=(a,b)=>tex(canvas(128,128,g=>{const q=g.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,a);q.addColorStop(.35,b);q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,128,128);}),false);
  M.ao=new THREE.MeshBasicMaterial({map:rad('rgba(0,0,0,.72)','rgba(0,0,0,.42)'),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  M.grime=new THREE.MeshBasicMaterial({map:tex(pix(256,(x,y)=>{const d=Math.hypot(x-128,y-128)/128,v=cl((n2[y*N+x]*.6+n1[y*N+x]*.4-.38-d*.30)*4)*cl((1-d)*2);return[22,13,10,v*190];}),false),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3});
  M.paper=new S({color:0xd9d6cb,roughness:.9,side:THREE.DoubleSide});
  M.cone=new THREE.ShaderMaterial({transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,vertexShader:'varying vec2 u;varying vec3 n,p;void main(){u=uv;vec4 m=modelViewMatrix*vec4(position,1.);p=m.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*m;}',fragmentShader:'varying vec2 u;varying vec3 n,p;void main(){vec3 v=normalize(-p),k=normalize(n);k.y=0.;float f=pow(clamp(abs(k.x*v.x+k.z*v.z)/(length(k.xz)*length(v.xz)+1e-4),0.001,1.),3.2);gl_FragColor=vec4(vec3(1.,.95,.86)*f*pow(clamp(u.y,.001,1.),1.7)*.13*exp(-length(p)*.012),1.);}'});
}
/* 빛나는 표지판과 화면 */
export function signMat(w,h,draw,glow=1){const t=tex(canvas(w,h,draw),false);return new THREE.MeshBasicMaterial({map:t,color:new THREE.Color(glow,glow,glow)});}
export function sign(text,o={}){const s=o.size||64;return signMat(o.w||512,o.h||128,(g,w,h)=>{g.fillStyle=o.bg||'#15181d';g.fillRect(0,0,w,h);g.fillStyle=o.fg||'#ffd21f';g.font=`700 ${s}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';const L=text.split('\n');L.forEach((l,i)=>{g.font=`${i&&o.sub?500:700} ${i&&o.sub?s*.5:s}px ${FONT}`;g.fillText(l,w/2,h/2+(i-(L.length-1)/2)*s*(o.lh||1.1)+2);});},o.glow||.9);}
export const board=()=>signMat(1024,384,(g,w,h)=>{g.fillStyle='#07090d';g.fillRect(0,0,w,h);g.fillStyle='#ffd21f';g.font=`700 34px ${FONT}`;g.fillText('출발  Departures',28,44);g.fillStyle='#e8eef4';g.textAlign='right';g.fillText('23:47',w-28,44);g.textAlign='left';
  [['00:05','나리타','HB 702','결항'],['00:20','방콕','HB 651','결항'],['00:45','하노이','HB 417','결항'],['01:10','싱가포르','HB 605','결항'],['01:30','파리','HB 267','결항'],['01:55','제주','HB 1901','대기'],['02:20','시드니','HB 188','결항']].forEach((r,i)=>{const y=92+i*42;g.fillStyle=i%2?'#0d1118':'#11161f';g.fillRect(14,y-30,w-28,40);g.font=`500 27px ${FONT}`;g.fillStyle='#e8eef4';g.fillText(r[0],34,y);g.fillText(r[1],190,y);g.fillText(r[2],470,y);g.fillStyle=r[3]==='결항'?'#ff5a4a':'#7ee08a';g.fillText(r[3]==='결항'?'결항 CANCELLED':'대기 STANDBY',690,y);});},1.05);
const scr=c=>signMat(128,80,(g,w,h)=>{g.fillStyle=c;g.fillRect(0,0,w,h);g.fillStyle='rgba(255,255,255,.75)';g.fillRect(10,12,60,8);g.fillRect(10,28,92,5);g.fillRect(10,38,80,5);g.fillStyle='rgba(255,255,255,.35)';g.fillRect(10,54,40,14);},.85);

/* ---------- 조립 도구 ---------- */
export class Kit{
  constructor(){this.b=new Map();this.group=new THREE.Group();this.col=[];this.lamps=[];this.barrels=[];this.shadows=[];}
  add(mat,g,x=0,y=0,z=0,ry=0,rx=0,rz=0){const m=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),new THREE.Vector3(1,1,1));g=g.index?g.toNonIndexed():g;for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);g.applyMatrix4(m);if(this.at)g.applyMatrix4(this.at);if(!this.b.has(mat))this.b.set(mat,[]);this.b.get(mat).push(g);return this;}
  box(mat,x,y,z,w,h,d,o={}){const g=new THREE.BoxGeometry(w,h,d),u=g.attributes.uv,s=o.uv||2,dims=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];if(!o.fit)for(let f=0;f<6;f++)for(let i=0;i<4;i++){const k=f*4+i;u.setXY(k,u.getX(k)*dims[f][0]/s,u.getY(k)*dims[f][1]/s);}return this.add(mat,g,x,y+h/2,z,o.ry||0,o.rx||0,o.rz||0);}
  rbox(mat,x,y,z,w,h,d,r=.04,ry=0,rx=0,rz=0){return this.add(mat,new RoundedBoxGeometry(w,h,d,2,r),x,y+h/2,z,ry,rx,rz);}
  cyl(mat,x,y,z,r,h,o={}){return this.add(mat,new THREE.CylinderGeometry(o.r2===undefined?r:o.r2,r,h,o.n||16,1,!!o.open),x,y+h/2,z,o.ry||0,o.rx||0,o.rz||0);}
  quad(mat,x,y,z,w,h,ry=0,rx=0,rz=0){return this.add(mat,new THREE.PlaneGeometry(w,h),x,y,z,ry,rx,rz);}
  flat(mat,x,z,w,d,a=0,y=.012){return this.add(mat,new THREE.PlaneGeometry(w,d),x,y,z,a,-Math.PI/2);}
  floor(mat,x0,z0,x1,z1,s=2.4,y=0){const g=new THREE.PlaneGeometry(x1-x0,z1-z0),u=g.attributes.uv;for(let i=0;i<4;i++)u.setXY(i,u.getX(i)*(x1-x0)/s,u.getY(i)*(z1-z0)/s);return this.add(mat,g,(x0+x1)/2,y,(z0+z1)/2,0,-Math.PI/2);}
  solid(x,z,w,d,h=3,y=0){this.col.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,y0:y,y1:y+h});return this;}
  ao(x,z,w,d){return this.flat(M.ao,x,z,w*1.5+.3,d*1.5+.3,0,.008+this.shadows.push(1)*1e-6);}
  lamp(x,y,z,o={}){this.lamps.push({x,y,z,i:o.i||1,c:o.c||0xfff1dc,on:o.on!==false,emg:!!o.emg,flick:o.flick||0,dist:o.dist||13,mesh:o.mesh});return this;}
  finish(){for(const [m,l] of this.b){const g=mergeGeometries(l,false);if(!g)continue;const o=new THREE.Mesh(g,m),t=m.transparent;o.castShadow=!t&&!m.isMeshBasicMaterial;o.receiveShadow=!m.isMeshBasicMaterial&&!m.isShaderMaterial;o.renderOrder=m===M.ao?1:m===M.grime?2:t?5:0;o.matrixAutoUpdate=false;this.group.add(o);l.forEach(q=>q.dispose());}this.b.clear();return this.group;}

  /* 가구 */
  tandem(x,z,n=4,ry=0){const L=n*.6,c=Math.cos(ry),s=Math.sin(ry),P=(dx,dz)=>[x+dx*c+dz*s,z-dx*s+dz*c];for(let i=0;i<n;i++){const d=-L/2+.3+i*.6;let p=P(d,.02);this.rbox(M.fabric,p[0],.40,p[1],.54,.07,.5,.03,ry);p=P(d,-.27);this.rbox(M.fabric,p[0],.50,p[1],.54,.48,.06,.03,ry,-.16);}for(const d of [-L/2+.25,L/2-.25]){let p=P(d,0);this.box(M.steel,p[0],0,p[1],.06,.38,.06);this.box(M.steel,p[0],0,p[1],.07,.03,.6,{ry});}let p=P(0,0);this.box(M.steel,p[0],.34,p[1],L,.05,.07,{ry});const w=Math.abs(c)*L+Math.abs(s)*.7,q=Math.abs(s)*L+Math.abs(c)*.7;this.solid(x,z,w,q,.85);this.ao(x,z,w,q);}
  pillar(x,z,r=.55,h=9){this.cyl(M.white,x,0,z,r,h,{n:28});this.cyl(M.steel,x,0,z,r+.03,.35,{n:28});this.cyl(M.steel,x,2.6,z,r+.02,.05,{n:28});this.solid(x,z,r*1.8,r*1.8,h);this.ao(x,z,r*2.2,r*2.2);}
  suitcase(x,z,ry=0,down=false){const m=M.case[R()*M.case.length|0],w=rr(.40,.52),h=rr(.58,.76),d=rr(.24,.31);if(down){this.rbox(m,x,.02,z,w,d,h,.05,ry);}else{this.rbox(m,x,.05,z,w,h,d,.05,ry);const c=Math.cos(ry),s=Math.sin(ry);for(const q of [-.13,.13])this.box(M.steel,x+q*c-s*d*.4,.05+h,z-q*s-c*d*.4,.02,.28,.02);this.box(M.black,x-s*d*.4,.33+h,z-c*d*.4,.30,.03,.03,{ry});for(let i=0;i<5;i++)this.box(M.black,x+(i-2)*w*.17*c+s*(d/2),.12,z-(i-2)*w*.17*s+c*(d/2),.012,h-.14,.012,{ry});}this.ao(x,z,w,.45);}
  trolley(x,z,ry=0,load=true){const c=Math.cos(ry),s=Math.sin(ry),P=(a,b)=>[x+a*c+b*s,z-a*s+b*c];let p=P(0,0);this.box(M.steel,p[0],.16,p[1],.56,.03,.9,{ry});for(const q of [-.26,.26]){p=P(q,-.42);this.box(M.steel,p[0],.16,p[1],.035,.86,.035,{ry});}p=P(0,-.44);this.box(M.navy,p[0],.98,p[1],.6,.07,.06,{ry});p=P(0,-.41);this.box(M.steel,p[0],.55,p[1],.52,.18,.02,{ry});for(const [a,b] of [[-.22,.36],[.22,.36],[0,-.36]]){p=P(a,b);this.cyl(M.rubber,p[0]+.02,.02,p[1],.07,.05,{rz:Math.PI/2,ry});}if(load){p=P(0,.02);const m=M.case[R()*6|0];this.rbox(m,p[0],.2,p[1],.5,.3,.7,.05,ry);p=P(.02,-.02);this.rbox(M.case[R()*6|0],p[0],.51,p[1],.42,.24,.56,.05,ry+.12);}this.solid(x,z,.8,.8,1);this.ao(x,z,.8,.9);}
  plant(x,z,s=1){this.cyl(M.white,x,0,z,.30*s,.55*s,{r2:.4*s,n:20});this.cyl(M.dark,x,.5*s,z,.36*s,.03,{n:20});for(let i=0;i<4;i++)this.quad(M.leaf,x,(.5+.75)*s,z,1.5*s,1.6*s,i*Math.PI/4+.2);this.solid(x,z,.7*s,.7*s,1.4);this.ao(x,z,.9*s,.9*s);}
  bin(x,z){this.cyl(M.steel,x,0,z,.24,.85,{n:20});this.cyl(M.black,x,.85,z,.22,.05,{n:20});this.solid(x,z,.45,.45,.9);this.ao(x,z,.5,.5);}
  kiosk(x,z,ry=0){const s=Math.sin(ry),c=Math.cos(ry);this.rbox(M.white,x,0,z,.6,1.15,.42,.05,ry);this.rbox(M.black,x-s*-.03,1.1,z,.58,.62,.12,.03,ry,-.25);this.quad(this.scrB||(this.scrB=scr('#0d5fae')),x+s*.09,1.45,z+c*.09,.48,.46,ry,-.25);this.solid(x,z,.7,.6,1.6);this.ao(x,z,.7,.6);}
  vending(x,z,ry=0,kind=0){const s=Math.sin(ry),c=Math.cos(ry);this.rbox(kind?M.navy:M.red,x,0,z,1.0,1.9,.78,.04,ry);const m=this['vd'+kind]||(this['vd'+kind]=signMat(256,480,(g,w,h)=>{g.fillStyle=kind?'#dfeaf5':'#fff4e4';g.fillRect(0,0,w,h);for(let y=0;y<6;y++){for(let i=0;i<7;i++){g.fillStyle=`hsl(${rr(0,360)},${rr(45,80)}%,${rr(28,56)}%)`;g.fillRect(12+i*34,14+y*62,24,42);g.fillStyle='rgba(255,255,255,.4)';g.fillRect(15+i*34,16+y*62,4,38);}g.fillStyle='#555';g.fillRect(6,58+y*62,w-12,5);}g.fillStyle='#22262c';g.fillRect(10,392,w-20,76);},.95));this.quad(m,x+s*.395,1.04,z+c*.395,.86,1.62,ry);this.solid(x,z,Math.abs(c)*1+Math.abs(s)*.8,Math.abs(s)*1+Math.abs(c)*.8,1.9);this.ao(x,z,1,.9);this.lamp(x+s*1.1,1.2,z+c*1.1,{i:.42,c:kind?0xcfe4ff:0xffe2bd,emg:true,dist:6});}
  shelf(x,z,len=3,ry=0,h=1.7){const c=Math.cos(ry),s=Math.sin(ry),P=(a,b)=>[x+a*c+b*s,z-a*s+b*c];this.box(M.dark,x,0,z,len,h,.06,{ry});for(let y=.12;y<h-.1;y+=.4){for(const e of [-1,1]){let p=P(0,e*.22);this.box(M.steel,p[0],y,p[1],len,.025,.4,{ry});const m=M.goods[R()*8|0],m2=M.goods[R()*8|0];for(let a=-len/2+.12;a<len/2-.1;){const w=rr(.08,.2),q=rr(.14,.31);if(R()<.72){p=P(a+w/2,e*rr(.16,.26));this.box(R()<.6?m:m2,p[0],y+.025,p[1],w*.86,q,rr(.1,.2),{ry:ry+rr(-.06,.06)});}a+=w+.02;}}}this.solid(x,z,Math.abs(c)*len+Math.abs(s)*.9,Math.abs(s)*len+Math.abs(c)*.9,h);this.ao(x,z,Math.abs(c)*len+Math.abs(s)*.9,Math.abs(s)*len+Math.abs(c)*.9);}
  table(x,z){this.cyl(M.steel,x,0,z,.05,.72);this.cyl(M.steel,x,0,z,.28,.03,{n:20});this.cyl(M.wood,x,.72,z,.46,.04,{n:28});for(let i=0;i<3;i++){const a=i*2.1+R(),d=.72,q=x+Math.cos(a)*d,w=z+Math.sin(a)*d;this.rbox(M.goods[7],q,.42,w,.4,.05,.4,.02,-a);this.rbox(M.goods[7],q+Math.cos(a)*.19,.47,w+Math.sin(a)*.19,.05,.42,.38,.02,-a);for(const e of [-.15,.15])for(const f of [-.15,.15])this.box(M.steel,q+e,0,w+f,.025,.42,.025);}this.solid(x,z,.9,.9,.8);this.ao(x,z,1.4,1.4);}
  barrel(x,z){const g=new THREE.Group(),b=new THREE.Mesh(new THREE.CylinderGeometry(.27,.27,.82,20),M.red);b.position.y=.43;g.add(b);for(const y of [.06,.43,.8]){const r=new THREE.Mesh(new THREE.TorusGeometry(.275,.018,6,24),M.dark);r.rotation.x=Math.PI/2;r.position.y=y;g.add(r);}const l=new THREE.Mesh(new THREE.PlaneGeometry(.3,.24),sign('인화성\n위험',{w:128,h:96,size:30,bg:'#e0b21a',fg:'#111',glow:.7}));l.position.set(0,.5,.276);g.add(l);g.position.set(x,0,z);g.rotation.y=rr(0,6);g.traverse(q=>{q.castShadow=true;});this.group.add(g);const c={x0:x-.27,x1:x+.27,z0:z-.27,z1:z+.27,y0:0,y1:.85};this.col.push(c);const o={x,z,hp:30,mesh:g,col:c};c.barrel=o;this.barrels.push(o);this.ao(x,z,.6,.6);}
  litter(x0,z0,x1,z1,n){for(let i=0;i<n;i++){const x=rr(x0,x1),z=rr(z0,z1);if(this.col.some(c=>x>c.x0-.2&&x<c.x1+.2&&z>c.z0-.2&&z<c.z1+.2))continue;const k=R();if(k<.6)this.flat(M.paper,x,z,.21,.29,rr(0,6),.014+i*1e-5);else if(k<.86)this.flat(M.grime,x,z,rr(.9,2.6),rr(.9,2.6),rr(0,6),.010+i*1e-5);else this.suitcase(x,z,rr(0,6),R()<.6);}}
  tree(x,z,h=5.5){this.cyl(M.wood,x,0,z,.13,.8);for(let i=0;i<6;i++){const t=i/6,r=(1-t)*h*.30+.12;this.add(M.pine||(M.pine=new THREE.MeshStandardMaterial({color:0x183a24,roughness:.95,flatShading:true})),new THREE.ConeGeometry(r,h*.27,14,1),x,.75+t*(h-.6)+h*.10,z,i*.7);}const m=[new THREE.MeshBasicMaterial({color:new THREE.Color(2.6,1.7,.5)}),new THREE.MeshBasicMaterial({color:new THREE.Color(2.4,.3,.25)}),new THREE.MeshBasicMaterial({color:new THREE.Color(.4,1.2,2.6)})];for(let i=0;i<90;i++){const t=R(),a=i*2.4,r=(1-t)*h*.29+.09;this.add(m[i%3],new THREE.OctahedronGeometry(.032),x+Math.cos(a)*r,.9+t*(h-.75),z+Math.sin(a)*r);}this.cyl(M.navy,x,0,z,.6,.35,{n:20});this.solid(x,z,1.4,1.4,h);this.ao(x,z,2.4,2.4);this.lamp(x,1.7,z+1.8,{i:.5,c:0xffb060,emg:true,dist:8});}
  pendant(x,y,z,o={}){const on=o.on!==false;const mat=on?M.lampOn.clone():M.lampOff.clone();const m=new THREE.Mesh(new THREE.BoxGeometry(o.w||2.6,.07,o.d||.34),mat);m.position.set(x,y,z);this.group.add(m);this.box(M.dark,x,y+.03,z,(o.w||2.6)+.1,.07,(o.d||.34)+.1);if(o.rod!==0)for(const q of [-.9,.9])this.box(M.dark,x+q,y+.1,z,.015,o.rod||2,.015);this.lamp(x,y-.3,z,{...o,mesh:m});}
}

/* ================= 1장: 출국장 ================= */
function glassFront(k,x0,x1,z,h,out){for(let x=x0;x<=x1+.01;x+=3){k.box(M.steel,x,0,z,.12,h,.22);}for(let y=0;y<=h;y+=2.6)k.box(M.steel,(x0+x1)/2,y,z,x1-x0,.07,.12);k.quad(M.glass,(x0+x1)/2,h/2,z,x1-x0,h,out);k.solid((x0+x1)/2,z,x1-x0,.4,h);}
function island(k,x,z,L,letter,dead){
  const W=4.4;k.box(M.dark,x,0,z,1.3,.42,L);k.box(M.rubber,x,.42,z,1.05,.03,L);k.box(M.steel,x-.6,.42,z,.06,.12,L);k.box(M.steel,x+.6,.42,z,.06,.12,L);
  const so=scr('#0c4c86'),sx=M.black;
  for(let q=-L/2+1;q<L/2-.5;q+=2)for(const e of [-1,1]){const cx=x+e*W/2*.82;k.rbox(M.white,cx,0,z+q,.62,1.08,1.35,.04);k.box(M.dark,cx+e*.05,1.08,z+q,.78,.04,1.45);k.box(M.steel,cx+e*.32,0,z+q+.98,.5,.36,.55);k.rbox(M.black,cx-e*.12,1.32,z+q,.05,.36,.52,.02);k.box(M.black,cx-e*.12,1.12,z+q,.05,.22,.06);k.quad(R()<(dead?.12:.35)?so:sx,cx-e*.155,1.5,z+q,.46,.29,e>0?-Math.PI/2:Math.PI/2);}
  k.box(M.steel,x,3.1,z,.5,.16,L);for(const q of [-L/2+.6,0,L/2-.6])k.box(M.steel,x,0,z+q,.16,3.1,.16);
  for(let q=-L/2+1;q<L/2-.5;q+=2)for(const e of [-1,1])k.rbox(M.black,x+e*.75,2.62,z+q,.06,.56,1.5,.02);
  const ls=sign(letter,{w:256,h:256,size:200,bg:'#ffd21f',fg:'#111',glow:dead?.35:.8});for(const e of [-1,1]){k.quad(ls,x,4.1,z+e*(L/2+.02),1.5,1.5,e>0?0:Math.PI);k.box(M.dark,x,3.3,z+e*(L/2-.06),1.6,1.6,.1);}
  k.solid(x,z,W,L,1.2);k.ao(x,z,W*.9,L*.85);
}
function hallCeiling(k,x0,x1,zw,h0,h1){const g=new THREE.PlaneGeometry(x1-x0,zw*2,1,28),p=g.attributes.position,u=g.attributes.uv,f=z=>h0+(h1-h0)*Math.cos(z/zw*Math.PI/2);for(let i=0;i<p.count;i++){const z=p.getY(i);p.setXYZ(i,p.getX(i),f(z),z);u.setXY(i,z/4,p.getX(i)/4);}g.computeVertexNormals();k.add(M.ceil,g,(x0+x1)/2,0,0);
  for(let x=x0+4;x<x1;x+=8){for(const [d,r] of [[.0,.11],[.75,.07]]){const c=new THREE.CatmullRomCurve3([...Array(15)].map((_,i)=>{const z=-zw+i*zw/7;return new THREE.Vector3(x,f(z)-.35-d,z);}));k.add(M.white,new THREE.TubeGeometry(c,40,r,8));}for(let i=1;i<28;i++){const z=-zw+i*zw/14,y=f(z)-.35;k.box(M.white,x,y-.75,z,.05,.78,.05,{rx:i%2?.5:-.5});}}}
export function hall(){
  setSeed(101);const k=new Kit(),X=42,Z=22;k.name='출국장';k.bounds=[-X,-Z,X,Z];k.fog=[0x0a0e15,.017];k.sky=0x070a11;k.hemi=[0x5f7698,0x1c1a1a,.42];
  k.floor(M.floor,-X,-Z,X,Z);k.floorMat=M.floor;hallCeiling(k,-X,X,Z,8,12.6);
  glassFront(k,-X,X,-Z,8.6,0);k.floor(M.snow,-X-20,-Z-26,X+20,-Z,6,-.05);for(let x=-36;x<=36;x+=18){k.cyl(M.dark,x,0,-Z-9,.08,6);k.box(M.dark,x,6,-Z-8.4,.3,.1,1.4);k.quad(M.lampOn,x,5.98,-Z-8.1,.26,.7,0,Math.PI/2);k.add(M.cone,new THREE.CylinderGeometry(.25,2.6,6,20,1,true),x,3,-Z-8.1);k.lamp(x,5,-Z-5,{i:.8,c:0xffc98a,emg:true,dist:15});}
  k.box(M.wall,0,0,Z+.15,X*2,9,.3);k.solid(0,Z+.2,X*2,.6,9);for(const e of [-1,1]){k.box(M.wall,e*(X+.15),0,0,.3,13,Z*2);k.solid(e*(X+.2),0,.6,Z*2,13);}
  ['A','B','C','D'].forEach((l,i)=>island(k,-24+i*16,-5,16,l,i===1||i===3));
  for(const x of [-32,-16,0,16,32]){k.pillar(x,-17.5,.5,9);if(x)k.pillar(x,13.5,.5,9.5);}
  // 출발 안내판
  const bd=board();for(const e of [-1,1])k.quad(bd,0,6.1,8+e*.21,11,4.1,e>0?0:Math.PI);k.box(M.dark,0,3.95,8,11.4,4.35,.38);for(const x of [-4.5,4.5])k.box(M.dark,x,8.2,8,.06,4,.06);
  // 출국 게이트
  k.box(M.dark,0,3,Z-.1,13,1.3,.4);k.quad(sign('출국장  Departures',{w:1024,h:112,size:66}),0,3.65,Z-.32,12.4,1.1,Math.PI);k.quad(M.frost,-3.1,1.5,Z-.12,6,3,Math.PI);k.quad(M.frost,3.1,1.5,Z-.12,6,3,Math.PI);k.box(M.steel,0,0,Z-.16,.12,3,.16);for(const x of [-6.3,6.3])k.box(M.steel,x,0,Z-.16,.25,3,.3);
  k.lamp(0,2.6,Z-2,{i:.6,c:0xffe9b0,emg:true,dist:8});
  // 편의점
  const sx=31,sz=16.5;for(const [x,z,w,d] of [[21,18.8,.2,6.4],[24.5,12.6,6.8,.2],[38.8,12.6,6.2,.2]]){k.box(M.wall,x,0,z,w,3.4,d);k.solid(x,z,Math.max(w,.4),Math.max(d,.4),3.4);}k.box(M.dark,sx+.5,3.4,sz+.7,21.2,.25,9);k.box(M.goods[3],sx+.5,3.65,12.5,21,.75,.3);k.quad(sign('편의점  24시간',{w:1024,h:96,size:62,bg:'#125a37',fg:'#fff',glow:1.2}),sx,4.02,12.33,14,.72,Math.PI);
  k.shelf(27,17.4,3.6);k.shelf(32,17.4,3.6);k.shelf(27,20,3.6);k.shelf(32,20,3.6);k.rbox(M.white,38,0,17,1,1,3.6,.05);k.solid(38,17,1.1,3.7,1);k.ao(38,17,1.1,3.7);for(let i=0;i<3;i++)k.vending(24+i*1.2,21.3,Math.PI,1);k.pendant(28,3.3,16,{rod:0,emg:true,i:.9,c:0xe8f2ff,dist:10,flick:.3});k.pendant(35,3.3,19,{rod:0,emg:true,i:.7,c:0xe8f2ff,dist:9});
  // 보안 초소
  k.box(M.wall,-37.5,0,-15.4,5,2.7,.15);k.solid(-37.5,-15.4,5,.4,2.7);k.box(M.navy,-35,0,-12.4,.15,1.1,5.8);k.box(M.glass,-35,1.1,-12.4,.05,1.4,5.8);k.solid(-35,-12.4,.4,5.8,2.7);k.quad(sign('보안 초소',{w:512,h:96,size:58,bg:'#1c3f73',fg:'#fff'}),-34.9,2.9,-12.4,3,.56,Math.PI/2);k.rbox(M.white,-38.6,0,-14.3,3.4,.76,.8,.03);k.solid(-38.6,-14.3,3.4,.8,.8);k.ao(-38.6,-14.3,3.4,.8);k.rbox(M.black,-39.4,.8,-14.5,.6,.4,.05,.02,.2);k.lamp(-38,2.4,-12,{i:.85,c:0xffe2b8,emg:true,dist:8});k.box(M.navy,-41.4,0,-11,.7,2,1.8);k.solid(-41.4,-11,.8,1.8,2);
  // 비상 전원
  k.box(M.steel,-41.7,.2,9,.35,2.2,1.6);k.box(M.dark,-41.6,.9,9,.3,1,1.1);k.quad(M.redGlow,-41.44,1.75,9.3,.07,.07,Math.PI/2);k.quad(sign('비상 전원',{w:256,h:80,size:46,bg:'#a51d1d',fg:'#fff'}),-41.5,2.75,9,1.3,.42,Math.PI/2);k.lamp(-40,2.4,9,{i:.6,c:0xff6a50,emg:true,dist:7});
  for(const [x,z] of [[-24,9.5],[-14,9.5],[-24,17],[-14,17],[10,10],[10,17.5]]){k.tandem(x,z,5);k.tandem(x,z+.95,5,Math.PI);}
  for(const [x,z] of [[-19,7],[-17.5,7],[-3,7.2],[3,7.2]])k.kiosk(x,z,Math.PI);
  k.tree(-6,16.5,6);k.plant(6,19.5,1.2);k.plant(-9,20,1.2);k.plant(-30,19.5,1.2);k.plant(17,19.5,1.1);k.bin(-10,10);k.bin(18.6,9.4);k.bin(-34,6);
  for(const [x,z,a] of [[-15.8,-1,.5],[-16.3,-9,2],[.4,-3,1.1],[16,2,-.4],[16.4,-11,.9],[-33,0,.2],[33,-8,1.8],[33.5,4,.4]])k.trolley(x,z,a);
  for(const [x,z,a,d] of [[-14,-4,.4,1],[-1.3,-8,1,0],[1.4,-12,2,1],[17,-5,.2,1],[14.7,0,2.2,0],[-31,-6,.8,1],[-18,4.6,.3,0],[-17.2,5,1.4,1],[5,4.5,.7,1],[32,-1,2.6,1]])k.suitcase(x,z,a,!!d);
  for(let x=-36;x<=36;x+=12)for(const z of [-10,4,15]){const n=(x*7+z*13)%5;k.pendant(x,7,z,{on:false,rod:3.2,flick:n===1?.5:0,i:n===2?0:1.25,dist:17,w:4});}
  for(const x of [-28,20]){k.quad(M.exit,x,3.2,Z-.05,.9,.32,Math.PI);k.lamp(x,3,Z-1.2,{i:.35,c:0x58ff9a,emg:true,dist:6});}
  k.litter(-40,-20,40,20,110);
  k.start=[-38,-19,Math.PI*1.25];
  k.gun=[-38.6,.8,-14.3];k.power=[-40.9,9];k.pass=[38,16.6];k.exit=[0,20.6];
  k.spots=[[-28,-1],[-20,8],[-8,12],[0,0],[8,6],[16,-8],[24,8],[33,0],[30,19],[-12,-12],[4,14],[20,13],[-33,14],[36,-14]];
  k.spawns=[[-40,18],[40,-18],[40,8],[-6,20.5],[8,-20],[-20,-20],[24,-20],[18,20.5]];
  k.food=[['tri',27,17.95,1.0],['ramen',32,17.95,1.0],['bar',38,16,1.05],['tri',32,20.55,1.0],['bar',-38,-14.2,.8],['coffee',24.2,20.5,.1],['bar',10,9.9,.5]];
  k.items=[['med',38,18.2,1.05],['ammo1',-39.6,-14.2,.8],['ammo1',38,17.4,1.05],['ammo1',-3,6.7,.0],['ammo1',16,6,0],['med',-32.6,14.6,0]];
  k.notes=[[-39.3,-14.0,.82,'보안 근무일지','21:40 화물청사에서 검역 냉장 컨테이너 B-17 파손 신고.\n22:15 작업자 3명 고열. 구급대 요청.\n22:50 구급대원이 물렸다고 한다. 물렸다니, 무슨 소리지?\n23:20 셔터를 전부 내리라는 지시. 안에 사람이 아직 2천 명인데.'],[38,15.6,1.02,'계산대 메모','사장님, 저 먼저 갑니다. 진열대 음식은 필요한 분들 드시라고 두고 갈게요. 배고프면 손이 떨려서 아무것도 못 하더라고요. 꼭 챙겨 드세요.']];
  return k;
}

/* ================= 2장: 면세 구역 ================= */
export function mall(){
  setSeed(202);const k=new Kit(),X=52,Z=15,A=6.5,H=5.6;k.name='면세 구역';k.bounds=[-X,-Z,X,Z];k.fog=[0x0b0a10,.024];k.sky=0x050408;k.hemi=[0x776a86,0x211b1c,.40];
  k.floor(M.floor,-X,-A,X,A);k.floorMat=M.floor;k.floor(M.carpet,-X,-Z,X,-A,1.6,.004);k.floor(M.carpet,-X,A,X,Z,1.6,.004);
  k.box(M.ceil,0,H,0,X*2,.2,Z*2,{uv:4});for(const e of [-1,1]){k.box(M.wall,0,0,e*(Z+.15),X*2,H,.3);k.solid(0,e*(Z+.2),X*2,.6,H);k.box(M.wall,e*(X+.15),0,0,.3,H,Z*2);k.solid(e*(X+.2),0,.6,Z*2,H);}
  const names=[['시설 관리실','#3a3f47'],['향수','#7a5a86'],['주류','#6d3a22'],['시계','#22304d'],['화장품','#a14c68'],['가방','#4d3a2a'],['식당가','#8a4a1c'],['기념품','#8f2f2a'],['전자제품','#1d4a73'],['패션','#30343c'],['초콜릿','#5a321f'],['책방','#2c5a44'],['장난감','#a5621c'],['약국','#1c6a45']];
  const w=2*X/7,closed=[3,9];
  for(let s=0;s<14;s++){const e=s<7?-1:1,i=s%7,cx=-X+w*(i+.5),zf=e*A,ry=e<0?0:Math.PI;const [nm,c]=names[s],shut=closed.includes(s);
    if(i>0){k.box(M.wall,-X+w*i,0,e*(A+Z)/2,.25,H,Z-A);k.solid(-X+w*i,e*(A+Z)/2,.4,Z-A,H);}
    k.box(new THREE.MeshStandardMaterial({color:c,roughness:.5}),cx,3.3,zf,w-.3,1.0,.35);k.quad(sign(nm,{w:768,h:112,size:72,bg:c,fg:'#fff',glow:shut?.25:1.15}),cx,3.8,zf-e*.19,7,.9,ry);k.box(M.wall,cx,4.3,zf,w,H-4.3,.3);
    if(shut){k.box(M.shutter,cx,0,zf,w-.4,3.3,.12);k.solid(cx,zf,w,.4,3.3);continue;}
    const zc=e*(A+4.4);
    if(s===0){k.box(M.wall,cx-4.6,0,zf,5,3.3,.2);k.solid(cx-4.6,zf,5,.4,3.3);k.box(M.wall,cx+4.8,0,zf,4.8,3.3,.2);k.solid(cx+4.8,zf,4.8,.4,3.3);k.box(M.steel,cx-4,0,-14.4,5,2.1,.7);k.solid(cx-4,-14.4,5,.8,2.1);k.rbox(M.wood,cx+2.6,0,-13.4,3.6,.85,1,.03);k.solid(cx+2.6,-13.4,3.6,1,.85);k.ao(cx+2.6,-13.4,3.6,1);k.shotgun=[cx+2.6,.87,-13.4];}
    else if(s===6){for(let t=0;t<5;t++)k.table(cx-5+t*2.5,e*(A+2.2+(t%2)*2.4));k.rbox(M.white,cx,0,e*13.2,11,1.1,.9,.04);k.solid(cx,e*13.2,11,1,1.1);k.ao(cx,e*13.2,11,1);k.quad(sign('비빔밥   김치찌개   라면   우동',{w:1024,h:120,size:56,bg:'#2a1208',fg:'#ffcf8a',glow:1.2}),cx,2.9,e*14.95,9,1.05,0);}
    else{const n=3;for(let t=0;t<n;t++)k.shelf(cx-4+t*4,zc+(t%2?1.1:-.4),2.8,0,1.45);k.shelf(cx-3.2,e*(Z-.55),6,0,2.2);k.rbox(M.white,cx+4.8,0,e*(Z-1.7),2.6,1,.8,.04);k.solid(cx+4.8,e*(Z-1.7),2.6,.9,1);k.ao(cx+4.8,e*(Z-1.7),2.6,.9);}
    k.pendant(cx,H-.25,zc,{rod:0,i:[1,.8,1,0,.9,.2,1,1,.7,0,.9,.25,1,1][s],on:![11,5].includes(s),flick:s===4||s===8?.5:0,dist:12,w:3.2,d:.5,c:s===6?0xffc98c:0xf4efff});
  }
  // 무빙워크
  for(const e of [-1,1]){k.box(M.rubber,0,.0,e*1.5,46,.035,1.3);for(let x=-22;x<23;x+=1.2)k.box(M.steel,x,.036,e*1.5,.03,.004,1.25);for(const q of [-.75,.75]){k.box(M.glass,0,.1,e*1.5+q,44,.8,.03);k.box(M.rubber,0,.9,e*1.5+q,45,.08,.1);k.box(M.steel,0,0,e*1.5+q,45,.12,.14);k.solid(0,e*1.5+q,45,.16,.95);}}k.solid(0,0,45,.9,.95);k.belt=[-22,22,.75,2.25];
  for(const x of [-46,-34,-27,27,34,46])k.pillar(x,x%4?4.6:-4.6,.42,H);
  for(const [x,z] of [[-38,0],[-30,0],[31,0],[40,0]]){k.tandem(x,z-.5,4,Math.PI);k.tandem(x,z+.5,4);}k.plant(-34,0,1.2);k.plant(36,0,1.2);k.tree(-48,0,4.4);
  for(let x=-45;x<=45;x+=15)k.pendant(x,H-.2,0,{rod:0,i:(x+45)%45===15?0:.95,flick:x===15?.6:0,on:(x+45)%45!==15,dist:14,w:.5,d:5,c:0xe6ecff});
  k.vending(-24,6.0,Math.PI,0);k.vending(-22.8,6.0,Math.PI,1);k.vending(25,-6.0,0,0);k.barrel(-15,5.2);k.barrel(12,-5.4);k.barrel(38,4.8);k.barrel(-40,-4.9);
  k.trolley(-20,4.4,.7);k.trolley(18,-4.2,2);k.trolley(6,4.9,1.2);
  k.quad(sign('셔틀트레인  Shuttle Train',{w:1024,h:112,size:62}),X-.2,3.7,0,9,1,-Math.PI/2);k.quad(M.frost,X-.1,1.5,0,6,3,-Math.PI/2);k.box(M.steel,X-.1,0,0,.12,3,.12);k.lamp(X-2,2.6,0,{i:.6,c:0xffe9b0,emg:true,dist:8});
  k.litter(-50,-14,50,14,120);
  k.start=[-50,2.6,-Math.PI/2];k.exit=[50.6,0];const c=i=>-X+w*(i+.5);
  k.fuses=[[c(2)+4.8,1.05,-(Z-1.7)],[c(5)+4.8,1.05,(Z-1.7)],[c(1)+4.8,1.05,(Z-1.7)]];
  k.spots=[[-36,-10],[-30,3],[-20,-9],[-14,-4],[-8,10],[0,4.6],[4,-4.4],[10,4],[16,-10],[22,9],[29,-3],[36,-9],[43,-9],[44,3],[-22,11],[34,11]];
  k.spawns=[[-50,-3],[50,4],[49,-4],[-24,-13.6],[0,-4],[24,4],[-7,13.5],[20,13.6]];
  k.food=[['meal',c(6)-2,-13.2,1.14],['meal',c(6)+2,-13.2,1.14],['ramen',c(6)+4,-13.2,1.14],['bar',c(3)+1.2,8.0,1.0],['coffee',-22.8,5.2,.05],['tri',25,-5.2,.05],['bar',c(4)-3.2,13.9,1.0]];
  k.items=[['ammo2',c(0)+1.6,-13.4,.87],['ammo2',c(0)+3.4,-13.4,.87],['med',c(6)+4.6,12.9,1.04],['ammo1',-29,5,0],['ammo2',c(2)+3.9,-13.3,1.04],['ammo1',c(5)+4,13.3,1.04],['ammo1',30,3.9,0],['ammo2',42,-5.6,0],['med',c(1)-3.2,-13.9,1.0]];
  k.notes=[[c(0)+3.9,-13.2,.89,'시설 관리실 게시물','활주로 새 쫓기용 산탄총은 이 방에 보관함.\n반출할 때는 반드시 서명할 것.\n\n(아래에 급히 쓴 글씨) 서명할 시간 없음. 미안.'],[c(4)+4.2,13.2,1.04,'젖은 수첩','감염자는 소리에 먼저 반응한다. 빛은 그다음이다.\n머리를 맞히면 한 번에 멈춘다. 다리를 맞히면 느려진다.\n이걸 알아내는 데 여섯 명이 필요했다.']];
  return k;
}

/* ================= 3장: 셔틀트레인 승강장 ================= */
export function station(){
  setSeed(303);const k=new Kit(),X=36,Z=8,H=4.6;k.name='셔틀트레인 승강장';k.bounds=[-X,-Z,X,Z];k.fog=[0x080b10,.030];k.sky=0x030406;k.hemi=[0x64788c,0x1a1a1c,.38];
  k.floor(M.floor,-X,-Z,X,Z);k.floorMat=M.floor;k.box(M.ceil,0,H,0,X*2,.2,Z*2+14,{uv:4});k.box(M.wall,0,0,-Z-.15,X*2,H,.3);k.solid(0,-Z-.2,X*2,.6,H);
  for(const e of [-1,1]){for(const q of [-5.6,5.6]){k.box(M.wall,e*X,0,q,.4,H,4.8);k.solid(e*X,q,.5,4.8,H);}k.box(M.wall,e*X,3,0,.4,H-3,6.6);k.quad(sign(e<0?'면세 구역':'나가는 곳',{w:512,h:96,size:56}),e*(X-.23),3.4,0,3.4,.6,-e*Math.PI/2);k.box(M.black,e*(X+4),0,0,8,H,6.6);k.solid(e*(X+.8),0,1,6.6,H);k.lamp(e*(X-2.5),3,0,{i:.7,c:0xff7a55,emg:true,dist:9,flick:.25});}
  // 스크린도어
  k.box(M.steel,0,2.7,Z,X*2,.5,.3);k.box(M.steel,0,0,Z,X*2,.12,.25);for(let x=-X;x<=X;x+=2)k.box(M.steel,x,0,Z,.1,2.7,.2);k.quad(M.glass,0,1.4,Z,X*2,2.6);k.solid(0,Z+.1,X*2,.5,H);
  for(let x=-30;x<=30;x+=12)k.quad(sign('탑승동 방면',{w:512,h:72,size:46}),x,2.95,Z-.17,3.2,.42,Math.PI);
  k.floor(M.concrete,-X-20,Z,X+20,Z+9,3,-1.1);k.box(M.concrete,0,-1.1,Z+7,X*2+40,6,.3);for(const q of [2.0,4.2])k.box(M.steel,0,-1.05,Z+q,X*2+40,.14,.08);k.box(M.yellow,0,0,Z-.75,X*2,.006,.35);
  for(const x of [-24,-12,12,24])for(const z of [-3.2,3.2])k.pillar(x,z,.42,H);for(const x of [-18,18]){k.tandem(x,-.48,5,Math.PI);k.tandem(x,.48,5);}k.tandem(-6,-6.9,4);k.tandem(7,-6.9,4);
  k.vending(-15,-7.4,0,0);k.vending(-13.8,-7.4,0,1);k.vending(15,-7.4,0,1);k.vending(16.2,-7.4,0,0);k.plant(-30,-6.8);k.plant(30,-6.8);k.bin(-20,-7.2);k.bin(20,-7.2);k.barrel(-27,1.5);k.barrel(27,-1.5);k.barrel(-9,4.9);k.barrel(10,5.2);k.trolley(-22,5.5,.4);k.trolley(6,-4.2,1.9);
  k.box(M.steel,0,0,-Z+.25,1.8,2.2,.4);k.box(M.dark,0,.9,-Z+.46,1.2,.9,.05);k.quad(sign('열차 제어',{w:256,h:72,size:42,bg:'#1c3f73',fg:'#fff'}),0,2.5,-Z+.3,1.5,.42);k.solid(0,-Z+.25,1.8,.5,2.2);k.lamp(0,2.3,-Z+1.6,{i:.7,c:0x9cc8ff,emg:true,dist:7});
  for(let x=-30;x<=30;x+=10)k.pendant(x,H-.15,0,{rod:0,on:false,i:x===10?0:1,flick:x===-20?.5:0,dist:12,w:.5,d:4,c:0xe9f1ff});
  k.litter(-34,-7,34,7,46);
  // 열차
  const t=new THREE.Group(),tk=new Kit();for(let c=-1;c<=1;c++){const x=c*13.4;tk.rbox(M.white,x,2.35,0,13,.9,2.9,.3);tk.box(M.white,x,-.25,0,13,.95,2.8);tk.box(M.navy,x,.55,0,13.02,.16,2.84);for(let i=-6;i<=6;i+=2)tk.box(M.white,x+i,.6,-1.38,.25,1.9,.08);tk.box(M.white,x,.6,1.38,13,1.9,.08);tk.quad(M.glass,x,1.5,-1.38,13,1.7);tk.box(M.dark,x,.02,0,12.6,.05,2.6);tk.quad(M.lampOn,x,2.58,0,11,.3,0,Math.PI/2);for(const q of [-4,0,4])tk.cyl(M.steel,x+q,.05,0,.025,2.4);tk.box(M.dark,x,-.7,0,12,.45,2);}t.add(tk.finish());t.position.set(140,0,Z+2.6);k.group.add(t);k.train=t;
  k.start=[-33,4,-Math.PI/2];k.panel=[0,-6.9];k.board=[0,6.7];
  k.spots=[[-20,4],[-6,-2],[8,3],[20,-4],[28,3]];k.spawns=[[-34.6,0],[34.6,0],[-34.6,-1.6],[34.6,1.6],[-34.6,1.8],[34.6,-1.8]];
  k.food=[['tri',-15,-6.6,.05],['coffee',-13.8,-6.6,.05],['bar',15,-6.6,.05],['ramen',7,-6.7,.5],['meal',30,5.5,0]];
  k.items=[['ammo1',-6,-6.7,.5],['ammo2',2,-6.6,0],['ammo2',-2,-6.6,0],['med',16.6,-6.3,0],['ammo1',18,-.95,.5],['ammo2',22,5.6,0],['ammo1',-28,-4.6,0],['med',-30,5.8,0]];
  k.notes=[[-17.4,-.95,.5,'구겨진 편지','여보, 탑승동 쪽에 비행기가 한 대 남았대.\n기장이 끝까지 문을 열어 두겠다고 했어.\n나는 열이 나기 시작했으니까 당신은 뒤돌아보지 말고 가.']];
  return k;
}

/* ================= 4장: 주기장 ================= */
function plane(k,x,z){
  const white=new THREE.MeshStandardMaterial({color:0xc9d2da,roughness:.32,metalness:.25}),y=3.55,r=2.0;
  const pts=[[.02,21],[.5,20.8],[1.05,20],[1.55,18.6],[1.88,16.6],[r,14],[r,-9],[1.8,-13],[1.3,-17],[.65,-20.4],[.12,-22]].map(p=>new THREE.Vector2(p[0],p[1]));const g=new THREE.LatheGeometry(pts.reverse(),36);k.add(white,g,x,y,z,0,0,-Math.PI/2);
  for(const e of [-1,1]){for(let i=0;i<34;i++){const px=x+14.5-i*.72;k.quad(i%7===3?M.black:M.win||(M.win=new THREE.MeshBasicMaterial({color:new THREE.Color(1.5,1.25,.85)})),px,y+.42,z+e*(r*.984),.24,.34,e>0?0:Math.PI,e>0?-.2:-.2);}
    const wing=new THREE.Shape();wing.moveTo(4,0);wing.lineTo(-3.2,17);wing.lineTo(-4.8,17);wing.lineTo(-3,0);const wg=new THREE.ExtrudeGeometry(wing,{depth:.28,bevelEnabled:false});k.add(white,wg,x-1,y-.95,z+e*1.4,0,e>0?Math.PI/2:-Math.PI/2);
    k.add(white,new THREE.CylinderGeometry(1.0,.82,3.4,28),x+2.1,2.05,z+e*6,0,0,-Math.PI/2);k.add(M.steel,new THREE.TorusGeometry(.98,.1,10,28),x+3.8,2.05,z+e*6,Math.PI/2);k.add(M.black,new THREE.CircleGeometry(.92,28),x+3.72,2.05,z+e*6,Math.PI/2);k.box(white,x+.6,2.8,z+e*6,3,.6,.25);k.solid(x+2.1,z+e*6,3.6,2,3.1);
    const st=new THREE.Shape();st.moveTo(1.4,0);st.lineTo(-1,5.6);st.lineTo(-2,5.6);st.lineTo(-1.6,0);k.add(white,new THREE.ExtrudeGeometry(st,{depth:.16,bevelEnabled:false}),x-18.4,y+.5,z+e*.5,0,e>0?Math.PI/2:-Math.PI/2);
    for(const q of [-.25,.25])k.cyl(M.rubber,x-1.5+q*1.6,0,z+e*2.6,.52,.35,{rx:Math.PI/2,n:20});k.cyl(M.steel,x-1.5,.6,z+e*2.6,.14,2);k.solid(x-1.5,z+e*2.6,1.6,.8,2);}
  const f=new THREE.Shape();f.moveTo(3,0);f.lineTo(-1.6,6.6);f.lineTo(-3.8,6.6);f.lineTo(-3.2,0);k.add(new THREE.MeshStandardMaterial({color:0x1d4f8c,roughness:.4}),new THREE.ExtrudeGeometry(f,{depth:.3,bevelEnabled:false}),x-17.6,y+1.2,z-.15);
  k.quad(M.black,x+19.4,y+.85,z,.02,.02);for(const e of [-1,1])k.box(M.black,x+18.75,y+.72,z+e*.62,.9,.42,.9,{ry:e*.55,rz:-.5});k.cyl(M.steel,x+15,.4,z,.11,1.6);for(const q of [-.2,.2])k.cyl(M.rubber,x+15,0.02,z+q,.38,.2,{rx:Math.PI/2,n:18});k.solid(x+15,z,.9,.9,2);k.solid(x-1,z,38,3.4,3.6,1.9);
  k.quad(sign('한별항공',{w:512,h:96,size:70,bg:'#c9d2da',fg:'#1d4f8c',glow:.5}),x+7,y+1.15,z+1.80,4.4,.75,0,-.62);
}
function truck(k,x,z,ry,col,kind){const a=k.at;k.at=new THREE.Matrix4().makeRotationY(ry).setPosition(x,0,z);const m=new THREE.MeshStandardMaterial({color:col,roughness:.42,metalness:.2});k.rbox(m,2.7,.55,0,1.7,1.75,2.2,.16);k.quad(M.black,3.56,1.65,0,1.9,.8,Math.PI/2,-.12);for(const e of [-1,1]){k.quad(M.black,2.75,1.65,e*1.11,1.0,.66,e>0?0:Math.PI);k.quad(M.lampOn,3.57,.85,e*.78,.34,.2,Math.PI/2);for(const q of [2.6,-1.4,-2.4])k.cyl(M.rubber,q,0,e*.95-.16,.46,.32,{rx:Math.PI/2,n:20});}k.box(M.dark,0,.55,0,6.4,.25,1.6);
  if(kind==='fuel'){k.add(new THREE.MeshStandardMaterial({color:0xb7bfc6,roughness:.3,metalness:.7}),new THREE.CapsuleGeometry(1.05,3,8,22),-.8,1.95,0,0,0,Math.PI/2);k.quad(sign('항공유  화기엄금',{w:512,h:96,size:54,bg:'#b32018',fg:'#fff',glow:.6}),-.8,1.95,1.07,2.6,.5);k.box(M.red,-.8,.8,1.05,.8,.5,.2);}
  else if(kind==='ice'){k.rbox(m,-.8,.8,0,4.4,1.7,2.1,.12);k.cyl(M.steel,-1.6,2.5,0,.28,.5);k.add(M.yellow,new THREE.BoxGeometry(5.4,.35,.35),.7,4.0,0,0,0,.42);k.rbox(M.white,3.1,5.0,0,1.2,1.2,1.2,.08);k.box(M.dark,-.8,1.1,1.07,.9,.8,.04);k.quad(M.redGlow,-.5,1.7,1.1,.08,.08);}
  else if(kind==='bus'){k.rbox(m,-.9,.6,0,5.6,2.3,2.25,.12);for(const e of [-1,1])k.quad(M.black,-.9,2.05,e*1.13,5,.8,e>0?0:Math.PI);}
  k.at=a;const c=Math.abs(Math.cos(ry)),s=Math.abs(Math.sin(ry));k.solid(x,z,c*7+s*2.4,s*7+c*2.4,2.7);k.ao(x,z,c*7+s*2.4,s*7+c*2.4);k.lamp(x+Math.cos(ry)*6,1,z-Math.sin(ry)*6,{i:.7,c:0xfff0d0,emg:true,dist:10});}
export function apron(){
  setSeed(404);const k=new Kit(),X=46,Z=32;k.name='주기장';k.bounds=[-X,-Z,X,Z];k.out=true;k.fog=[0x222b3a,.0225];k.sky=0x222b3a;k.hemi=[0x93a9ca,0x4a525e,.70];
  k.floor(M.snow,-X-60,-Z-60,X+60,Z+40,7);k.floorMat=null;const line=new THREE.MeshStandardMaterial({color:0xc79a12,roughness:.9,transparent:true,opacity:.7});k.flat(line,0,-9,80,.3);k.flat(line,24,4,.3,26);
  // 터미널 건물
  const win=signMat(1024,256,(g,w,h)=>{g.fillStyle='#0b1018';g.fillRect(0,0,w,h);for(let y=0;y<4;y++)for(let i=0;i<32;i++){const l=R();g.fillStyle=l<.10?'#ffd99a':l<.16?'#8fb2d6':l<.18?'#c8452f':'#141c28';g.fillRect(6+i*32,10+y*62,25,46);}},1.1);k.box(M.concrete,0,0,Z+5,X*2+70,3,9);for(const q of [-50,0,50])k.quad(win,q,7.5,Z+.4,50,9,Math.PI);k.box(M.dark,0,12,Z+5,X*2+70,1.2,10);k.solid(0,Z+.6,X*2+4,1,14);
  for(const q of [-26,26]){k.rbox(M.white,q,3.4,Z-7,3,2.8,14,.2);k.quad(M.glass,q-1.52,4.9,Z-7,13,1.3,-Math.PI/2);k.cyl(M.steel,q,0,Z-12,.5,3.4);k.solid(q,Z-12,1.1,1.1,3.4);}
  // 관제탑
  {const sl=new THREE.MeshBasicMaterial({color:0x2f3a4c,fog:false}),sd=new THREE.MeshBasicMaterial({color:0x26303f,fog:false}),gl=new THREE.MeshBasicMaterial({color:new THREE.Color(1.05,.78,.40),fog:false});
  k.cyl(sl,-58,0,-46,3,30,{r2:2.2,n:24});k.cyl(sd,-58,30,-46,2.4,3,{r2:5,n:24});k.cyl(gl,-58,33,-46,5,2.4,{r2:5.4,n:24});for(let i=0;i<12;i++){const a=i/12*Math.PI*2;k.box(sd,-58+Math.cos(a)*5.25,33,-46+Math.sin(a)*5.25,.28,2.4,.28);}k.cyl(sd,-58,35.4,-46,5.7,.8,{r2:4,n:24});k.cyl(sd,-58,36.2,-46,.12,4);k.add(M.redGlow,new THREE.SphereGeometry(.3,8,8),-58,40.3,-46);}
  plane(k,0,-15);truck(k,-16,-3.5,.12,0xb9bec4,'fuel');truck(k,20,6,2.6,0xd98a1a,'ice');truck(k,-32,14,-.5,0xc7ccd0,'bus');truck(k,34,-20,1.4,0x9aa3ab,'ice');
  // 탑승 계단차
  for(let i=0;i<11;i++)k.box(M.steel,12.6-.0,.32*i,-7.6-i*.42,1.7,.1,.44);for(const e of [-.9,.9])k.box(M.steel,12.6+e,1.1,-9.7,.06,.07,5.6,{rx:.65});k.box(M.white,12.6,0,-6.6,2,.5,1.4);k.solid(12.6,-10,2,5.6,3.4);k.lamp(12.6,4.4,-8,{i:1.1,c:0xffdfae,emg:true,dist:11});
  // 견인차
  k.at=new THREE.Matrix4().makeRotationY(.7).setPosition(-36,0,-8);k.rbox(M.yellow,0,.35,0,3.4,.8,1.9,.1);k.rbox(M.yellow,-.6,1.1,0,1.3,.9,1.6,.08);k.quad(M.black,.07,1.6,0,1.4,.6,Math.PI/2);for(const e of [-1,1])for(const q of [-1.1,1.1])k.cyl(M.rubber,q,0,e*.95-.15,.42,.3,{rx:Math.PI/2,n:18});k.add(M.redGlow,new THREE.SphereGeometry(.09,8,8),-.6,2.08,0);k.at=null;k.solid(-36,-8,3.4,3.2,2);k.ao(-36,-8,3.4,3.2);k.tug=[-33.6,-7];
  // 화물 컨테이너
  for(const [x,z,s] of [[-6,12,2],[-3.6,12.3,1],[6,16,1],[32,16,2],[34.6,15.6,1],[-22,22,1],[2,24,2],[-40,2,1]]){for(let i=0;i<s;i++){k.rbox(M.steel,x,.12+i*1.66,z,2.1,1.6,1.55,.05,.03*i);k.box(M.navy,x,.5+i*1.66,z+.785,1.8,.5,.02);}k.solid(x,z,2.2,1.7,1.7*s);k.ao(x,z,2.2,1.7);}
  for(const [x,z] of [[-25,3],[9,10.5],[26,-3],[-12,19],[38,6],[-8,-3.2],[28,20]])k.barrel(x,z);
  for(const [x,z] of [[4,-6],[-6,-7],[17,-5],[22,-9],[-20,-8],[8,-4]]){k.add(M.orange,new THREE.ConeGeometry(.17,.6,14),x,.32,z);k.box(M.orange,x,0,z,.4,.04,.4);k.cyl(M.white,x,.28,z,.115,.12,{r2:.08});}
  k.trolley(15,-2,.4);for(let i=0;i<9;i++)k.suitcase(rr(6,18),rr(-5,2),rr(0,6),R()<.7);
  // 조명탑
  for(const [x,z] of [[-30,-26],[30,28],[-30,27],[32,-28],[0,29]]){k.cyl(M.dark,x,0,z,.22,14,{r2:.12});k.box(M.dark,x,14,z,3,.5,.4);for(const q of [-1,0,1])k.quad(M.lampOn,x+q,14.1,z+(z<0?.23:-.23),.7,.4,z<0?0:Math.PI,.5);k.add(M.cone,new THREE.CylinderGeometry(.5,7,13,24,1,true),x,7.6,z+(z<0?2.6:-2.6),0,z<0?-.32:.32);k.solid(x,z,.6,.6,14);k.lamp(x,8,z+(z<0?6:-6),{i:2.6,c:0xcfe0ff,emg:true,dist:30});}
  for(const e of [-1,1]){k.solid(e*(X+.5),0,1,Z*2,3);for(let z=-Z;z<Z;z+=4)k.box(M.concrete,e*X,0,z+2,.5,.9,3.8);}k.solid(0,-Z-.5,X*2,1,3);for(let x=-X;x<X;x+=4)k.box(M.concrete,x+2,0,-Z,3.8,.9,.5);
  k.start=[0,28,0];k.valve=[-16.6,-1.5];k.pump=[19,8.4];k.stairs=[12.6,-5.2];k.captain=[14.6,-5.6];k.rifle=[-29,.0,10.5];
  k.spots=[[-14,14],[10,20],[24,14],[-28,4],[-10,4],[10,3],[30,0],[-2,-4],[-36,22],[38,24],[-24,-12],[24,-14]];
  k.spawns=[[-44,28],[44,28],[-44,-28],[44,-28],[-44,0],[44,0],[-18,-29],[16,-29]];
  k.food=[['meal',15.4,-1.2,.0],['bar',-6,10.6,0],['tri',2,25.4,0],['coffee',34,17.4,0],['meal',-31,17.2,0],['bar',-14,1,0],['ramen',22,9.6,0]];
  k.items=[['ammo3',-29.6,11,0],['ammo3',-28.4,11,0],['med',-5,13.6,0],['ammo2',6,17.4,0],['ammo3',25,8,0],['ammo2',-22,20.6,0],['ammo3',-12,-1.2,0],['med',18.6,3.4,0],['ammo1',9,-3.4,0],['ammo3',32,17.6,0],['ammo2',-38,-5.4,0]];
  k.notes=[[-27.6,10.2,.02,'경비대원의 수첩','기동대 소총은 버스 옆에 두고 간다.\n탄이 떨어질 때까지 비행기를 지켰다. 마흔세 명이 타고 있다.\n반장님만은 조심해라. 덩치가 두 배로 커졌고, 총알이 잘 듣지 않는다. 빨간 드럼통 쪽으로 유인해라.']];
  return k;
}
