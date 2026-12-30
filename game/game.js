// "Beat the GPS": a one-thumb mini game. One thumb: swipe left / right for a lane, swipe up for boost.
import * as T from 'three';
import * as R from './race.js';
import {car as makeCar} from './car.js';
import {HUD} from './hud.js';
import {Sound} from './sound.js';

const {PI,abs,sin,cos,min,max,floor,exp}=Math,clamp=R.clamp,mix=R.mix,smooth=R.smooth,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),C=(c)=>new T.Color(c);
const query=new URLSearchParams(location.search),REC=query.has('rec'),stage=document.getElementById('stage');
const rnd=R.random(11),pick=(a)=>a[floor(rnd()*a.length)];
const HOT=(c,k)=>C(c).multiplyScalar(k); // brighter than white: these glow

// ---------- picture
const renderer=new T.WebGLRenderer({powerPreference:'high-performance',preserveDrawingBuffer:REC}),scene=new T.Scene(),camera=new T.PerspectiveCamera(66,9/16,.3,1600);
stage.prepend(renderer.domElement);
const mirror=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:2}),eyeB=new T.PerspectiveCamera(),seen={tex:{value:mirror.texture},vp:{value:new T.Matrix4()},on:{value:1}};
const fit=()=>{
	const W=innerWidth,H=innerHeight,w=min(W,H*9/16),h=min(H,w*16/9 > H ? H : max(w*16/9,H)),full=W/H < .75; const sw=full ? W : Math.round(H*9/16),sh=H;
	stage.style.width=sw + 'px'; stage.style.height=sh + 'px'; stage.style.fontSize=min(sh/100,sw/56) + 'px';
	renderer.setPixelRatio(REC ? 1 : min(devicePixelRatio,1.5)); renderer.setSize(sw,sh); camera.aspect=sw/sh; camera.updateProjectionMatrix();
	const d=renderer.getDrawingBufferSize(new T.Vector2()); mirror.setSize(d.x >> 1,d.y >> 1);
};
addEventListener('resize',fit);

const race=R.createRace(renderer,scene,camera,{height:36,turn:152,color:0xffdfe0,strength:3,zenith:0x3a1fb0,horizon:0xff5f9e,ground:0x5a2a78,clouds:.55,ambient:.62,haze:.0011,bloom:.5,shutter:REC ? 1/110 : 1/90,shadowFar:110,dust:HOT(0xffe2f2,2.6)});
const haze0=race.haze.value,sky0=scene.environmentIntensity;

// ---------- the road: s = metres along it, d = metres to the right of the middle
const LANE=3.5,lane=(i)=>(i - 1)*LANE,WET=-.38;
const road=R.track([[-60,0],[0,0],[150,0],[300,12],[450,40],[560,60],[680,64],[800,60],[848,0,60],[862,WET,60],[900,WET,60],[942,WET,60],[956,0,60],[1010,60],[1150,40],[1300,6],[1420,0],[1560,0],[1700,0]],{width:12,closed:false}),side=road.width/2,at=(x,z)=>road.where(x,z).s;
const START=at(20,0),G=[255,440,800,1130],TUN=[505,665],FLOOD=[at(850,60),at(954,60)],FINISH=1405;

// Things that mirror the street: the wet road, the flood
function wet(m,{k=.8,lod=1.6,bump=.03}={}) {
	const old=m.onBeforeCompile,key=m.customProgramCacheKey();
	m.onBeforeCompile=(s,r)=>{old.call(m,s,r); Object.assign(s.uniforms,{gTex:seen.tex,gVP:seen.vp,gOn:seen.on});
		s.fragmentShader=s.fragmentShader.replace('void main() {','uniform sampler2D gTex; uniform mat4 gVP; uniform float gOn;\nvoid main() {').replace('#include <opaque_fragment>',`{
			vec4 q=gVP*vec4(vRc.x,0.,vRc.z,1.); vec2 uv=q.xy/q.w*.5+.5; vec3 up=normalize((vec4(normal,0.)*viewMatrix).xyz); uv+=up.xz*${bump.toFixed(3)};
			vec3 a=vec3(0.); float w=0.; for(int i=-4;i<=4;i++){float f=float(i)/4.,g=exp(-f*f*2.); a+=min(texture(gTex,uv+vec2(0.,f*${(lod*.012).toFixed(4)})).rgb,vec3(4.))*g; w+=g;}
			float fr=pow(1.-clamp(dot(normalize(vViewPosition),normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz)),0.,1.),3.),pud=smoothstep(.42,.62,noise(vRc.xz/23.).b*.6+noise(vRc.xz/71.).a*.4);
			outgoingLight+=a/w*gOn*${k.toFixed(2)}*(.10+.75*fr)*mix(.55,1.25,pud);}
			#include <opaque_fragment>`);};
	m.customProgramCacheKey=()=>key + 'wet' + k + lod; return m;
}
const tar=road.road({lines:false,tint:0xa79fd6}); wet(tar.material); scene.add(tar);
const glowMat=(o)=>new T.MeshBasicMaterial({vertexColors:true,...o}),put=(...o)=>{scene.add(...o); return o[0];};
const paintMat=R.matte({grain:.25});
{// lane dashes, edge lines, pavements, kerbs with a neon line
	const dash=new R.Parts().color(0xf4ecff).box(0,.052,0,3,.012,.16).done(glowMat()),spots=[-1,1].flatMap((q)=>road.along(4,road.length - 6,9,q*LANE/2)); const D=R.copies(dash,spots); D.children[0].castShadow=false; put(D);
	const edge=glowMat({vertexColors:false,color:HOT(0xffd23c,.9)}); for (const q of [-1,1]) put(road.strip([[q*5.5 - .07,.055],[q*5.5 + .07,.055]],edge)).castShadow=false;
	const pave=R.matte({color:0x8d7fc4,grain:.4,tile:3}); put(road.strip([[-13,.16],[-side,.16],[-side,0]],pave),road.strip([[side,0],[side,.16],[13,.16]],pave));
	const neon=(c)=>glowMat({vertexColors:false,color:HOT(c,1.7)}); put(road.strip([[-side - .12,.175],[-side,.175]],neon(0xff3fa4)),road.strip([[side,.175],[side + .12,.175]],neon(0x27d3ff)));
	const base=new T.Mesh(new T.PlaneGeometry(2600,900).rotateX(-PI/2).translate(800,-.7,0),R.matte({color:0x3b2a6b,vertexColors:false})); put(base);
}

// ---------- the city
const WALLS=[0xff7a59,0x3fb8c9,0xf7b531,0xd0569b,0x7d63e6,0xe8574f,0x47b58a,0x5a8cf0,0xf08cb0,0xe59a3c],LIT=[0xffd98a,0xffe9b8,0xffb45e,0x8fe8ff,0xff9ed2];
function block(seed) {// a flat roofed town house; the front looks along +z
	const r=R.random(seed*17 + 3),any=(a)=>a[floor(r()*a.length)],w=11 + r()*4,d=11,f=3 + floor(r()*4),h=4.2 + f*3.2,P=new R.Parts(),L=new R.Parts(),wall=C(any(WALLS)),dark=wall.clone().multiplyScalar(.55);
	P.color(wall).box(0,h/2 - .5,0,w,h + 1,d).color(dark).box(0,h + .25,0,w + .5,.5,d + .5).box(0,4.05,.1,w + .2,.35,d + .3).color(0xf6e9ff).box(0,h + .55,0,w + .55,.12,d + .55);
	const lit=any(LIT); L.color(HOT(lit,1.15)).box(0,1.75,d/2 + .02,w - 1.6,2.7,.08); P.color(0x2a1f4a); for (let i=0,n=4; i <= n; i++) P.box((i/n - .5)*(w - 1.6),1.75,d/2 + .08,.14,2.8,.12); // shop window
	const a=C(any([0xff3f6e,0x18c8b0,0xffb020,0x5b6cff])),n=9; for (let i=0; i < n; i++) P.color(i % 2 ? 0xfff6ea : a).box(((i + .5)/n - .5)*(w - .8),3.35,d/2 + .75,(w - .8)/n,.09,1.7,[.38,0,0]); // awning
	for (let k=0; k < 4; k++) {if (k === 2) continue; const W=k % 2 ? d : w,o=k % 2 ? w/2 : d/2,m=Math.round(W/2.7),t=k*PI/2; P.at(sin(t)*o,0,cos(t)*o,t); L.at(sin(t)*o,0,cos(t)*o,t);
		for (let j=0; j < f; j++) for (let i=0; i < m; i++) {const x=((i + .5)/m - .5)*(W - .8),y=5.9 + j*3.2,on=r() < .72; P.color(0xf3e6ff).box(x,y,.03,1.55,1.95,.1).box(x,y - 1.05,.12,1.75,.14,.3); (on ? L.color(HOT(any(LIT),.75 + r()*.5)) : P.color(0x33407a)).box(x,y,.06,1.25,1.65,.1); P.color(0xf3e6ff).box(x,y,.12,1.25,.07,.05);}}
	P.at(0,0,0); L.at(0,0,0); if (r() < .6) {P.color(0x9a6a4a).add(new T.CylinderGeometry(1.5,1.5,2.4,14).translate(-w*.2,h + 2.6,-1)).color(0x6a4636).add(new T.ConeGeometry(1.75,1.1,14).translate(-w*.2,h + 4.3,-1)); for (const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]]) P.box(-w*.2 + x,h + .9,-1 + z,.14,1.4,.14);} // water tank
	L.color(HOT(any([0xff3fa4,0x27d3ff,0xffc83c,0x7dff9a,0xa06bff]),1.6)).box(0,h + .02,d/2 + .28,w + .3,.13,.08).box(0,4.32,d/2 + .3,w,.09,.08);
	const g=new T.Group(); g.add(P.done(paintMat),L.done(glowMat())); g.children[1].castShadow=false; g.wide=w; return g;
}
const inside=(s,[a,b],m=0)=>s > a - m && s < b + m;
{
	const kinds=Array.from({length:12},(_,i)=>block(i + 1)),spots=kinds.map(()=>[]); let last=0;
	for (const q of [-1,1]) for (let s=4; s < FINISH - 32;) {let k=floor(rnd()*12); if (k === last) k=(k + 1) % 12; last=k; const w=kinds[k].wide; s += w/2 + .5; if (!inside(s,TUN,w/2 + 1)) {const p=road.at(s,q*(side + 11.4)); spots[k].push([p.x,p.y,p.z,road.heading(s) + (q > 0 ? PI : 0)]);} s += w/2 + .5;}
	kinds.forEach((k,i)=>spots[i].length && put(R.copies(k,spots[i]).children.length ? R.copies(k,spots[i]) : k));
	// towers behind the houses
	const tower=(seed)=>{const r=R.random(seed*31),P=new R.Parts(),L=new R.Parts(),w=15 + r()*8,h=36 + r()*40; P.color([0x5a3fc0,0x3a56c8,0x8a3aa8,0x2f7fb8][seed % 4]).box(0,h/2,0,w,h,w).box(0,h + 2,0,w*.6,5,w*.6); for (let y=7; y < h - 2; y += 3.6) for (let k=0; k < 4; k++) {const t=k*PI/2; L.at(sin(t)*w/2,0,cos(t)*w/2,t); for (let i=0; i < 6; i++) if (r() < .55) L.color(HOT(LIT[floor(r()*5)],.55 + r()*.5)).box(((i + .5)/6 - .5)*(w - 1),y,.05,1.5,1.9,.1);} L.at(0,0,0).color(HOT([0xff3fa4,0x27d3ff,0xffc83c][seed % 3],1.8)).box(0,h + .1,0,w + .4,.35,w + .4); const g=new T.Group(); g.add(P.done(paintMat),L.done(glowMat())); g.children[1].castShadow=false; return g;};
	for (let k=1; k < 6; k++) {const a=[]; for (let i=0; i < 9; i++) {const s=40 + rnd()*(FINISH - 60),q=pick([-1,1]),p=road.at(s,q*(side + 34 + rnd()*26)); a.push([p.x,p.y,p.z,road.heading(s)]);} put(R.copies(tower(k),a));}
	// lamps, trees in blossom, string lights
	const post=new R.Parts().color(0x3b2f7a).tube([[0,0,0],[0,5.6,0],[0,6.3,-.5],[0,6.4,-2]],.1,.06).box(0,.3,0,.4,.6,.4).done(paintMat),bulb=new R.Parts().color(HOT(0xffe2a8,2.4)).box(0,6.32,-1.9,.35,.12,.9).done(glowMat()),lamp=new T.Group().add(post,bulb),ls=[];
	for (const q of [-1,1]) for (let s=12 + (q > 0 ? 14 : 0); s < FINISH + 90; s += 28) if (!inside(s,TUN,3) && !(q > 0 && s > 78 && s < 182)) {const p=road.at(s,q*(side + 1)); ls.push([p.x,p.y + .1,p.z,road.heading(s) + (q > 0 ? 0 : PI)]);} put(R.copies(lamp,ls));
	[[0xff77b8,1],[0x36d6a0,2],[0xffa63c,3]].forEach(([leaves,seed],i)=>{const a=[]; for (let s=20 + i*17; s < FINISH - 40; s += 51) for (const q of [-1,1]) {const u=s + (q > 0 ? 26 : 0); if (!inside(u,TUN,8) && !inside(u,FLOOD,2)) {const p=road.at(u,q*(side + 3.6)); a.push([p.x,p.y,p.z,rnd()*6,.8 + rnd()*.25]);}} put(R.copies(R.tree({seed,height:6.6,leaves,bark:0x5a3a5a,cards:7,wide:.42}),a));});
	const str=new R.Parts(),bul=new R.Parts(),H=(z)=>5.9 + (z/8)**2*1.5; str.color(0x2a2050).tube([-8,-4,0,4,8].map((z)=>[0,H(z),z]),.025); [-7,-5.6,-4.2,-2.8,-1.4,0,1.4,2.8,4.2,5.6,7].forEach((z,i)=>bul.color(HOT([0xff4f7b,0xffd23c,0x4fe0ff,0x7dff8a,0xc07bff][i % 5],2)).add(new T.SphereGeometry(.15,8,6).translate(0,H(z) - .2,z)));
	const sg=new T.Group().add(str.done(paintMat),bul.done(glowMat())),ss=[]; for (let s=34; s < FINISH - 20; s += 19) if (!inside(s,TUN,6) && !G.some((g)=>abs(g - s) < 9)) {const p=road.at(s); ss.push([p.x,p.y,p.z,road.heading(s)]);} put(R.copies(sg,ss));
}
// neon signs
function art(w,h,draw) {const c=document.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d'); g.textAlign='center'; g.textBaseline='middle'; g.lineJoin='round'; draw(g,w,h); return Object.assign(new T.CanvasTexture(c),{colorSpace:T.SRGBColorSpace,anisotropy:8});}
const FONT='BarlowC, "Arial Narrow", sans-serif',css=(c)=>'#' + C(c).getHexString();
const fitText=(g,t,x,y,w,size)=>{g.font=`700 ${size}px ${FONT}`; const m=g.measureText(t).width; if (m > w) g.font=`700 ${size*w/m}px ${FONT}`; g.fillText(t,x,y);};
function signs() {
	const names=[['PIZZA',0xff4f5e],['DELI 24H',0x3dff9a],['JAZZ',0xb06bff],['NOODLES',0xffb02e],['DINER',0x35d6ff],['BAGELS',0xff7ac0],['HOTEL',0xff4f9a],['DUMPLINGS',0xffd23c],['LAUNDRY',0x5ce1ff],['BAKERY',0xff9a4a],['COFFEE',0x7dff8a],['ARCADE',0xff5cf0]],mats=names.map(([t,c])=>{
		const map=art(128,512,(g,w,h)=>{g.fillStyle='#1b0f3d'; g.fillRect(0,0,w,h); g.strokeStyle=css(c); g.lineWidth=10; g.shadowColor=css(c); g.shadowBlur=18; g.strokeRect(12,12,w - 24,h - 24); g.fillStyle='#fff'; const n=t.replace(' ','').length,k=(h - 60)/n; [...t.replace(' ','')].forEach((q,i)=>{g.font=`700 ${min(88,k*1.12)}px ${FONT}`; g.fillText(q,w/2,34 + k*(i + .5));});});
		return new T.MeshBasicMaterial({map,color:HOT(C(c).lerp(C(0xffffff),.35),1.75)});}),geo=new T.BoxGeometry(.25,5.6,1.4);
	let i=0; for (let s=26; s < FINISH - 30; s += 13.5) {if (inside(s,TUN,8)) continue; const q=i % 2 ? 1 : -1,m=new T.Mesh(geo,mats[i*5 % 12]); road.place(m,s + rnd()*4,q*(side + 4.9),0,7.4 + rnd()*1.6); put(m); i++;}
}

// ---------- the tunnel
const tunnelLight=new T.PointLight(0xff3fa4,0,34,1.4); scene.add(tunnelLight);
const RAINBOW=(s)=>C().setHSL(((s - TUN[0])/75 + .86) % 1,1,.58);
{
	const arch=(r,h)=>Array.from({length:19},(_,i)=>[-cos(i/18*PI)*r,sin(i/18*PI)*h + .1]),wall=R.matte({color:0x6a4fd0,side:T.DoubleSide,vertexColors:false}); put(road.strip(arch(side + 2,8.2),wall,{from:TUN[0],to:TUN[1],step:2}));
	const p=arch(side + 1.75,7.95).map(([d,h])=>[0,h,d]),ring=new T.TubeGeometry(new T.CatmullRomCurve3(p.map((q)=>V(...q))),40,.13,6),n=floor((TUN[1] - TUN[0])/8) + 1,I=new T.InstancedMesh(ring,new T.MeshBasicMaterial(),n),o=new T.Object3D(); for (let i=0; i < n; i++) {road.place(o,TUN[0] + i*8); o.updateMatrix(); I.setMatrixAt(i,o.matrix); I.setColorAt(i,RAINBOW(TUN[0] + i*8).multiplyScalar(2.1));} I.frustumCulled=false; put(I);
	const ray=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{},vertexShader:'varying float h; varying vec3 c; void main(){h=uv.y; c=instanceColor; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'varying float h; varying vec3 c; void main(){gl_FragColor=vec4(c*pow(h,1.6)*.16,1.);}'}),cone=new T.CylinderGeometry(.35,2.3,8,20,1,true).translate(0,4,0),B=new T.InstancedMesh(cone,ray,20); // light rays from the roof
	for (let i=0; i < 20; i++) {const s=TUN[0] + 4 + i*8; road.place(o,s,i % 2 ? 2.6 : -2.6); o.updateMatrix(); B.setMatrixAt(i,o.matrix); B.setColorAt(i,RAINBOW(s).lerp(C(0xffffff),.35));} B.frustumCulled=false; put(B);
	const face=art(1024,256,(g,w,h)=>{g.fillStyle='#27106b'; g.fillRect(0,0,w,h); g.strokeStyle='#ff4fb0'; g.lineWidth=14; g.strokeRect(14,14,w - 28,h - 28); g.fillStyle='#fff'; fitText(g,'CITY TUNNEL',w/2,h/2 + 8,w - 110,150);}),b=new T.Mesh(new T.BoxGeometry(1,3,14),[0,1,2,3,4,5].map((i)=>i === 1 ? new T.MeshBasicMaterial({map:face,color:HOT(0xffffff,1.25)}) : new T.MeshStandardMaterial({color:0x5a2fd0}))); road.place(b,TUN[0] - .4,0,0,9.8); put(b);
	const P=new R.Parts().color(0x7a5ae0); for (const q of [-1,1]) P.box(0,6,q*(side + 7.4),3,13,11); P.box(0,12.2,0,3,2,26); for (const s of [TUN[0] + 1.2,TUN[1] - 1.2]) {const m=P.done(paintMat); road.place(m,s); put(m);}
}

// ---------- the flood
const water=R.water({width:104,length:27,color:0x1fd0c8,clear:.55,drops:5000}); wet(water.material,{k:1.05,lod:1.2,bump:.09}); water.position.set(902,-.15,60); scene.add(water);

// ---------- the sky line, the moon
const far=new T.Group(); scene.add(far);
{
	const city=art(4096,512,(g,w,h)=>{const r=R.random(77); for (const [c,k] of [['#7a3fc4',1],['#4a2a9c',.72]]) for (let x=0; x < w;) {const b=40 + r()*90,t=h*(.25 + r()*.6)*k; g.fillStyle=c; g.fillRect(x,h - t,b,t); if (r() < .25) g.fillRect(x + b/2 - 4,h - t - 60*k,8,60); g.fillStyle=['#ffd98a','#ff9ed2','#8fe8ff'][floor(r()*3)]; for (let y=h - t + 12; y < h - 8; y += 16) for (let i=8; i < b - 10; i += 14) if (r() < .42) g.fillRect(x + i,y,6,8); x += b + r()*14;}});
	const m=new T.Mesh(new T.PlaneGeometry(1500,190).rotateY(-PI/2).translate(780,86,0),new T.MeshBasicMaterial({map:city,transparent:true,depthWrite:false,color:HOT(0xffffff,.8)})); m.renderOrder=-2;
	const moon=new T.Mesh(new T.PlaneGeometry(330,330).rotateY(-PI/2).translate(800,300,120),new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:HOT(0xffffff,1.15),map:art(512,512,(g)=>{const a=g.createRadialGradient(256,256,90,256,256,256); a.addColorStop(0,'rgba(255,190,150,.75)'); a.addColorStop(1,'rgba(255,120,190,0)'); g.fillStyle=a; g.fillRect(0,0,512,512); const b=g.createLinearGradient(0,130,0,380); b.addColorStop(0,'#fff6d8'); b.addColorStop(1,'#ffb27a'); g.fillStyle=b; g.beginPath(); g.arc(256,256,120,0,7); g.fill(); g.fillStyle='rgba(240,150,110,.35)'; for (const [x,y,q] of [[215,215,26],[300,240,18],[250,310,30],[320,310,12]]) {g.beginPath(); g.arc(x,y,q,0,7); g.fill();}})})); moon.renderOrder=-3; far.add(moon,m);
	const star=[],r=R.random(5); for (let i=0; i < 420; i++) {const a=(r() - .5)*2.6,h=.22 + r()*.9; star.push(cos(a)*cos(h)*1000,sin(h)*1000,sin(a)*cos(h)*1000);} const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(star,3)); const st=new T.Points(g,new T.PointsMaterial({color:HOT(0xffe9ff,1.3),size:REC ? 3.4 : 2.6,sizeAttenuation:false,transparent:true,depthWrite:false})); st.renderOrder=-4; far.add(st);
}

// ---------- the airport: the arch, the terminal
const finish=new T.Group();
function airport() {
	const P=new R.Parts(),L=new R.Parts(); P.color(0x5a35d8); for (const q of [-1,1]) P.box(0,4,q*(side + .9),1.2,8,1.2); P.box(0,8.6,0,1.4,2.6,2*side + 3); for (let i=0; i < 26; i++) L.color(HOT(i % 2 ? 0xffd23c : 0xff4fa8,2)).box(-.75,7.15,(i/25 - .5)*(2*side + 2.4),.1,.22,.22).box(-.75,10.05,(i/25 - .5)*(2*side + 2.4),.1,.22,.22);
	const map=art(1024,192,(g,w,h)=>{g.fillStyle='#3a14a8'; g.fillRect(0,0,w,h); g.fillStyle='#fff'; fitText(g,'AIRPORT',w/2,h/2 + 8,w - 120,158);}),face=new T.Mesh(new T.PlaneGeometry(12.6,2.2).rotateY(-PI/2),new T.MeshBasicMaterial({map,color:HOT(0xffffff,1.3)})); face.position.set(-.76,8.6,0); const back=face.clone(); back.rotation.y=PI; back.position.x=.76; finish.add(back);
	const chk=art(512,64,(g)=>{for (let i=0; i < 24; i++) for (let j=0; j < 3; j++) {g.fillStyle=(i + j) % 2 ? '#fff' : '#23104f'; g.fillRect(i*21.34,j*21.34,22,22);}}),line=new T.Mesh(new T.PlaneGeometry(2.4,11.6).rotateX(-PI/2),new T.MeshBasicMaterial({map:chk})); chk.center.set(.5,.5); chk.rotation=PI/2; line.position.y=.06; finish.add(P.done(paintMat),L.done(glowMat()),face,line); road.place(finish,FINISH); put(finish);
	const t=new R.Parts(),l=new R.Parts(),long=150; t.color(0xe9e2ff).box(0,13.4,0,long + 6,1.2,30).color(0x5a46c8).box(0,.4,0,long,.8,24).box(0,6.6,-3,long,.9,20); for (let i=0; i <= 25; i++) t.color(0xffffff).box((i/25 - .5)*long,6.6,12.2,.5,13.2,.7); for (let i=0; i < 25; i++) l.color(HOT([0x7fe6ff,0x9fd0ff,0xffe0a0][i % 3],.95)).box(((i + .5)/25 - .5)*long,3.5,11.6,long/25 - .6,5.2,.2).box(((i + .5)/25 - .5)*long,10,11.6,long/25 - .6,5.6,.2); l.color(HOT(0xff4fa8,2)).box(0,12.7,15.1,long + 6,.18,.18);
	for (const q of [-1,1]) {const g=new T.Group().add(t.done(paintMat),l.done(glowMat())),sg=new T.Mesh(new T.PlaneGeometry(34,4),new T.MeshBasicMaterial({map:art(1024,128,(g,w,h)=>{g.fillStyle='#ffb400'; g.fillRect(0,0,w,h); g.fillStyle='#1d0d45'; fitText(g,'DEPARTURES   ✈',w/2,h/2 + 6,w - 60,112);}),color:HOT(0xffffff,1.1)})); sg.position.set(-30,16.4,15.4); if (q > 0) sg.position.x=30; g.add(sg); road.place(g,FINISH + 62,q*(side + 26),q > 0 ? PI : 0); put(g);}
	put(road.strip([[-40,.02],[-13,.02]],R.matte({color:0x6a5cb8,vertexColors:false}),{from:FINISH - 28}),road.strip([[13,.02],[40,.02]],R.matte({color:0x6a5cb8,vertexColors:false}),{from:FINISH - 28}));
}
const confetti=new T.InstancedMesh(new T.PlaneGeometry(.17,.26),new T.MeshBasicMaterial({side:T.DoubleSide}),700); confetti.frustumCulled=false; confetti.visible=false; scene.add(confetti);
const flakes=Array.from({length:700},(_,i)=>{const r=rnd,q=i % 2 ? 1 : -1; confetti.setColorAt(i,HOT(pick([0xff4f8b,0xffd23c,0x35d6ff,0x7dff8a,0xb06bff,0xffffff]),1.25)); return {p:V(2 + r()*25,1 + r()*3,q*(side + .4)),v:V((r() - .5)*13,8 + r()*11,-q*(2 + r()*9)),a:r()*6,w:4 + r()*8,late:r()*1.9};});

// ---------- cars
const cab=new T.Group(),black='#17102e',livery=(g,view)=>{const d=g.door;
	if (view === 'top') return; g.save(); const n=26,w=.17; for (let i=0; i < n; i++) for (let j=0; j < 2; j++) {g.fillStyle=(i + j) % 2 ? '#fff' : black; g.fillRect(-2.2 + i*w,.33 + j*.075,w,.075);} g.fillStyle=black; g.write('CITY CAB',d.x,d.y + .13,d.height*.62,d.width*.95,`700 100px ${FONT}`); g.restore();};
let body,ghost,jets,holo,tag;
function cars() {
	body=makeCar({body:'sedan',color:0xffc400,flakes:null,livery,detail:.022,rims:0xe8e4f4}); cab.wheels=body.wheels; cab.pipes=body.pipes; cab.add(body);
	const top=art(512,160,(g,w,h)=>{g.fillStyle='#fff3c4'; g.fillRect(0,0,w,h); g.fillStyle=black; fitText(g,'TAXI',w/2,h/2 + 8,w - 60,150);}),lit=new T.MeshBasicMaterial({map:top,color:HOT(0xffe08a,1.5)}),plain=new T.MeshStandardMaterial({color:0x2a1f4a,roughness:.6}),sign=new T.Mesh(new T.BoxGeometry(.3,.27,.98),[lit,lit,plain,plain,plain,plain]); sign.position.set(-.35,1.6,0); cab.add(sign);
	const plate=new T.Mesh(new T.PlaneGeometry(.62,.19).rotateY(-PI/2),new T.MeshBasicMaterial({map:art(256,80,(g,w,h)=>{g.fillStyle='#ffd23c'; g.fillRect(0,0,w,h); g.fillStyle=black; fitText(g,'CAB 01',w/2,h/2 + 4,w - 20,74);})})); plate.position.set(-2.43,.62,0); cab.add(plate);
	race.add(cab); jets=cab.pipes.map((p)=>{const f=R.flame({length:2.3,radius:.17}); f.position.set(...p); cab.add(f); return f;});
	// the rival: a hologram of the same car
	ghost=makeCar({body:'sedan',color:0x20c8ff,flakes:null,detail:.05,exhaust:false}); race.add(ghost);
	holo=new T.ShaderMaterial({transparent:true,uniforms:{t:R.world.time,k:{value:1}},vertexShader:'varying vec3 n,v,w; void main(){vec4 p=modelViewMatrix*vec4(position,1.); v=-p.xyz; n=normalMatrix*normal; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*p;}',
		fragmentShader:'varying vec3 n,v,w; uniform float t,k; void main(){float f=1.-abs(dot(normalize(n),normalize(v))),l=.72+.28*sin(w.y*42.-t*9.); gl_FragColor=vec4(mix(vec3(.05,.55,1.),vec3(.55,1.,1.),f)*(.55+1.9*f*f)*l,(.42+.5*f)*k);}'});
	const mask=new T.MeshBasicMaterial({colorWrite:false,transparent:true}),list=[]; ghost.traverse((o)=>{if (o.isMesh) list.push(o);}); for (const o of list) {o.material=holo; o.castShadow=o.receiveShadow=false; o.renderOrder=3; const c=new T.Mesh(o.geometry,mask); c.renderOrder=2; o.add(c);}
	tag=new T.Sprite(new T.SpriteMaterial({depthWrite:false,map:art(512,224,(g,w,h)=>{g.fillStyle='#0b7dff'; g.beginPath(); g.roundRect(8,8,w - 16,160,44); g.moveTo(w/2 - 34,164); g.lineTo(w/2,216); g.lineTo(w/2 + 34,164); g.fill(); g.strokeStyle='#bff4ff'; g.lineWidth=9; g.beginPath(); g.roundRect(8,8,w - 16,160,44); g.stroke(); g.fillStyle='#fff'; fitText(g,'GPS  52 MIN',w/2,94,w - 60,116);})})); tag.scale.set(2.9,1.27,1); tag.renderOrder=9; scene.add(tag);
}

// ---------- the level
// gates: what stands over lane 0, 1, 2. S: short cut, B: the blue GPS line, J: jam
const GATES=[{s:G[0],l:'JBS',name:'SERVICE ROAD'},{s:G[1],l:'SBJ',name:'BAKERY ALLEY'},{s:G[2],l:'BSJ',name:'CARGO LOT'},{s:G[3],l:'JBS',name:'RIVER ROAD'}];
// the way the autopilot takes: [from metre, lane]
const WAY=[[0,1],[186,2],[285,1],[331,0],[381,1],[415,0],[506,1],[561,2],[616,1],[691,0],[736,1],[831,0],[876,1],[921,2],[971,1],[1026,0],[1071,1],[1108,2],[1176,1],[1236,0],[1296,1]];
const wayAt=(s)=>{let q=1; for (const [a,l] of WAY) if (s >= a) q=l; return q;};
const TRAFFIC=[[205,1,'hatch',0xff4f6e],[300,2,'van',0x35c8ff],[345,1,'suv',0x9b5cff],[395,0,'hatch',0x2fe08a],[520,0,'pickup',0xff7a2e],[575,1,'city',0xff5cc0],[630,2,'hatch',0x35c8ff],[705,1,'van',0xff4f6e],[750,0,'suv',0x2fd0a0],[845,1,'hatch',0xffe14a],[890,0,'city',0xff5cc0],[935,1,'pickup',0x4f7bff],[985,2,'hatch',0xff8a2e],[1040,1,'van',0xff4f6e],[1085,0,'suv',0x35c8ff],[1190,2,'city',0xff5cc0],[1250,1,'hatch',0x2fe08a],[1310,0,'suv',0xb06bff]].map(([e,l,body,color])=>({s:e - (e === 205 ? 14 : (e > 480 && e < 710) || (e > 925 && e < 1090) || e > 1180 ? 21 : 37),l,body,color})); // e: where the cab meets it
const JAMS=GATES.flatMap((g)=>[...g.l].flatMap((k,l)=>k !== 'J' ? [] : [24,31.5,39].map((o,i)=>({s:g.s + o,l,body:['sedan','suv','hatch'][i],color:[0xffb300,0xff5a4e,0x7fd0ff][i],jam:true}))));
const TOKENS=[]; for (let s=108; s < FINISH - 30; s += 7.5) {const d=(a)=>GATES.some((g)=>abs(g.s - a) < 11); if (d(s) || floor(s/60) % 4 === 3) continue; TOKENS.push({s,l:wayAt(s + 6),k:0});}
let all=[]; const gateMesh=[],bits=[];
function level() {
	const stock={}; for (const t of [...TRAFFIC,...JAMS]) {const m=makeCar({body:t.body,color:t.color,flakes:null,detail:.05,exhaust:false}); race.add(m); t.car=m; all.push(t);}
	// ghost tokens
	const s=new T.Shape(); s.moveTo(-.42,-.45); s.lineTo(-.42,.1); s.absarc(0,.1,.42,PI,0,true); s.lineTo(.42,-.45); s.lineTo(.21,-.27); s.lineTo(0,-.45); s.lineTo(-.21,-.27); const g=new T.ExtrudeGeometry(s,{depth:.16,bevelSize:.06,bevelThickness:.06,bevelSegments:3}).translate(0,0,-.08).rotateY(-PI/2),eye=[-.16,.16].map((x)=>new T.SphereGeometry(.09,12,10).scale(1,1.4,.5).translate(x,.12,.15).rotateY(-PI/2)),m1=new T.MeshBasicMaterial({color:HOT(0x8dffe0,1.45)}),m2=new T.MeshBasicMaterial({color:0x1a1140});
	for (const t of TOKENS) {const o=new T.Group().add(new T.Mesh(g,m1),new T.Mesh(eye[0],m2),new T.Mesh(eye[1],m2)); road.place(o,t.s,lane(t.l),0,1); put(o); t.o=o;}
	// gates
	const look={S:['#18e08a','#eafff4'],B:['#1f7bff','#eaf6ff'],J:['#ff2f4f','#fff0f0']};
	for (const q of GATES) {
		const G=new T.Group(),P=new R.Parts().color(0x4a2fc0),L=new R.Parts(); for (const k of [-1,1]) {P.box(0,3.2,k*(side + .45),.7,6.4,.7); L.color(HOT(k < 0 ? 0xff4fa8 : 0x35d6ff,2)).box(-.4,3.2,k*(side + .45),.08,6,.16);} P.box(0,6.3,0,.8,.7,2*side + 1.6); for (let i=0; i < 18; i++) L.color(HOT(i % 2 ? 0xffd23c : 0xff5cc0,2)).box(-.45,6.3,(i/17 - .5)*2*side,.08,.18,.18);
		G.add(P.done(paintMat),L.done(glowMat())); q.panels=[...q.l].map((k,l)=>{const [c,w]=look[k],map=art(512,640,(g,W,H)=>{
				g.fillStyle=c + 'd0'; g.beginPath(); g.roundRect(14,14,W - 28,H - 28,54); g.fill(); g.strokeStyle=w; g.lineWidth=15; g.stroke(); g.fillStyle='#fff'; g.shadowColor='#0008'; g.shadowBlur=10;
				if (k === 'S') {fitText(g,'SHORTCUT',W/2,96,W - 90,104); fitText(g,'−3',W/2,310,W - 100,330); fitText(g,'MIN',W/2,496,W - 100,110); g.fillStyle='#fff8a8'; fitText(g,q.name,W/2,578,W - 110,72);}
				if (k === 'B') {fitText(g,'GPS ROUTE',W/2,96,W - 90,104); g.lineWidth=40; g.strokeStyle='#fff'; g.lineCap='round'; g.beginPath(); g.moveTo(W/2,470); g.lineTo(W/2,210); g.moveTo(W/2 - 95,300); g.lineTo(W/2,200); g.lineTo(W/2 + 95,300); g.stroke(); fitText(g,'52 MIN',W/2,556,W - 110,92);}
				if (k === 'J') {fitText(g,'JAM',W/2,104,W - 100,130); fitText(g,'+2',W/2,316,W - 100,330); fitText(g,'MIN',W/2,520,W - 100,120);}}),
			m=new T.Mesh(new T.PlaneGeometry(3.24,4.1).rotateY(-PI/2),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,color:HOT(0xffffff,1.12)})); m.position.set(0,2.9,lane(l)); m.renderOrder=5; G.add(m); return m;}); road.place(G,q.s); put(G);
	}
	// the blue line of the GPS, on the road
	const p=[],c=[],I=[]; let n=0; for (let s=START + 6; s < FINISH; s += 2.5,n++) {for (const o of [-.26,.26]) {p.push(...road.at(s,ghostD(s) + o,.075)); c.push(...HOT(0x2f8bff,1.5));} if (n) I.push(2*n - 2,2*n - 1,2*n,2*n - 1,2*n + 1,2*n);} const g2=new T.BufferGeometry(); g2.setAttribute('position',new T.Float32BufferAttribute(p,3)); g2.setAttribute('color',new T.Float32BufferAttribute(c,3)); g2.setIndex(I); const line=new T.Mesh(g2,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.85,depthWrite:false})); line.renderOrder=1; put(line);
}
const ghostLane=(s)=>{let l=1; for (const g of GATES) if (s > g.s - 45 && s < g.s + 60) l=g.l.indexOf('B'); return l;},ghostD=(s)=>{let a=0; for (let i=-4; i <= 4; i++) a += lane(ghostLane(s + i*5)); return a/9;};
// little sparks for tokens and gates
const SP=900,sparks=new T.Points(new T.BufferGeometry(),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:R.world.time,H:{value:1900}},vertexShader:'attribute vec4 fly; attribute vec3 tint; uniform float t,H; varying vec4 c; void main(){float l=t-fly.w; vec3 o=position+fly.xyz*l*exp(-l*1.2)-vec3(0.,3.*l*l,0.); vec4 p=projectionMatrix*modelViewMatrix*vec4(o,1.); gl_Position=l<.9&&l>=0.?p:vec4(2.,2.,2.,1.); gl_PointSize=H*.16*(1.-l)/p.w; c=vec4(tint,1.-l/.9);}',fragmentShader:'varying vec4 c; void main(){float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; gl_FragColor=vec4(c.rgb*(1.-d)*(1.-d)*c.a*2.4,1.);}'}));
{const g=sparks.geometry; g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(SP*3),3)); g.setAttribute('fly',new T.Float32BufferAttribute(new Float32Array(SP*4).fill(-99),4)); g.setAttribute('tint',new T.Float32BufferAttribute(new Float32Array(SP*3),3)); sparks.frustumCulled=false; scene.add(sparks);} let sp=0;
const burst=(p,color,n,power,ahead=0)=>{const {position:P,fly:F,tint:K}=sparks.geometry.attributes,c=C(color),h=road.heading(G0.s); for (let i=0; i < n; i++) {sp=(sp + 1) % SP; P.setXYZ(sp,p.x,p.y + rnd()*.4,p.z); F.setXYZW(sp,(rnd() - .5)*power + cos(h)*ahead,rnd()*power*.7,(rnd() - .5)*power - sin(h)*ahead,R.world.time.value); K.setXYZ(sp,...c);} P.needsUpdate=F.needsUpdate=K.needsUpdate=true;};
const streaks=new T.InstancedMesh(new T.BoxGeometry(1,.03,.03),new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false}),46); streaks.frustumCulled=false; scene.add(streaks); const lines=Array.from({length:46},(_,i)=>{streaks.setColorAt(i,HOT(pick([0xffffff,0x7fe6ff,0xff9ed2,0xffe08a]),1)); const a=rnd()*PI*1.15 - .25; return {x:rnd()*70,y:max(.4,1.6 + sin(a)*(3.4 + rnd()*2)),z:cos(a)*(4.6 + rnd()*2.4)};});

// ---------- the game
const hud=new HUD(stage),sound=new Sound(); window.events=[];
const LINES={intro:[[.35,3.3,'N','Midnight. The flight leaves at one.'],[3.3,3.5,'P','The map says fifty-two minutes. Can you do it in forty?'],[6.8,3.6,'J','The map has never seen this city at night. Hold on.']]};
const GO=9.6; // the first lines last this long
let G0,auto=query.has('auto') || REC,mode='title';
const say=(who,text,long=2.6)=>{G0.line={who,text,t:G0.t,long}; note('line');},note=(type,more={})=>{window.events.push({t:+G0.t.toFixed(3),type,...more}); if (!REC) sound.play(type,more);};
function reset() {
	G0={t:0,s:START,d:lane(1),l:1,from:lane(1),v:0,nitro:0,boost:0,meter:0,saved:0,gate:0,yaw:0,shake:0,steer:0,ghost:26,look:0,tokens:0,near:0,bumps:0,left:-9,line:null,pop:null,finger:null,done:0,over:false,ready:false,cam:null,slip:0,said:0,smoke:0};
	window.events.length=0; for (const t of all) {t.on=false; t.p=t.s; t.v=0; t.hit=0; t.past=false; t.dx=0; road.place(t.car,t.s,lane(t.l),0,.02); t.car.visible=true;} for (const t of TOKENS) {t.k=0; t.o.visible=true; t.o.scale.setScalar(1); t.o.position.y=road.at(t.s).y + 1;} for (const g of GATES) g.panels.forEach((p)=>{p.visible=true; p.scale.setScalar(1);}); confetti.visible=false; for (const f of flakes) {f.q=f.p.clone(); f.u=f.v.clone();}
}
function go(k) {// a swipe: -1 left, 1 right
	if (mode !== 'race' || G0.done) return; const l=clamp(G0.l + k,0,2); if (l === G0.l) return; G0.was=G0.l; G0.left=G0.t; G0.l=l; note('swipe',{k}); if (auto) G0.finger={k,t:G0.t};
}
function fire() {if (mode !== 'race' || G0.done || G0.meter < 1 || G0.boost > 0) return; G0.meter=0; G0.boost=3.1; note('boost'); G0.pop={text:'TURBO BOOST!',c:'#7dffe0',t:G0.t}; if (auto) G0.finger={k:0,t:G0.t};}
const begin=(a)=>{auto=a; reset(); mode='intro'; hud.title(false); sound.start(); note('intro');};
const minutes=(n)=>['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'][n];
function step(dt) {
	const q=G0; q.t += dt; if (mode === 'intro') {if (q.t >= GO - .001 || q.skip) {mode='race'; q.v=q.v || 9; q.t0=q.t; note('go'); q.pop={text:'GO!',c:'#ffe14a',t:q.t};}}
	const racing=mode === 'race',flood=inside(q.s,FLOOD);
	if (mode === 'intro') {q.v += (8.5 - q.v)*min(1,dt*2); for (const L of LINES.intro) if (q.t >= L[0] && !(q.said & 1 << LINES.intro.indexOf(L))) {q.said |= 1 << LINES.intro.indexOf(L); say(L[2],L[3],L[1]);} if (q.s > START + 62) q.v=0; }
	if (racing && !q.done) {
		if (auto) {const w=wayAt(q.s + q.v*.16); if (w !== q.l && q.t - q.left > .3) go(Math.sign(w - q.l)); const n=q.s - TUN[0]; if (q.meter >= 1 && ((n > -40 && n < 60) || inside(q.s,[FLOOD[0] - 24,FLOOD[0] + 50]) || q.s > G[3] + 36)) fire();}
		q.boost=max(0,q.boost - dt); const want=q.boost > 0 ? 58 : flood ? 35 : 38; q.v += clamp((want - q.v)*(q.boost > 0 ? 2.6 : 1.5),-26,34)*dt;
	}
	q.nitro += ((q.boost > 0) - q.nitro)*min(1,dt*(q.boost > 0 ? 9 : 4));
	const old=q.s; q.s += q.v*dt; const to=lane(q.l),d0=q.d,u=clamp((q.t - q.left)/.3); q.d += (to - q.d)*(1 - exp(-dt*(q.done ? 3 : 11))); const side_v=(q.d - d0)/dt;
	// traffic
	for (const t of all) {
		const gap=t.p - q.s; if (!t.jam && !t.on && gap < 105 && racing) t.on=true; if (t.on) {t.v=mix(t.v,11 + t.hit*14,min(1,dt*3)); if (q.done && t.p < q.s) {t.v=t.p > FINISH - 34 ? 0 : t.v; t.p=min(t.p,max(FINISH - 30,t.p - 1));} t.p += t.v*dt; t.hit *= exp(-dt*1.4);}
		if (abs(gap) < 260) {t.dx += (t.hit > .2 ? .5*Math.sign(t.dx || 1)*t.hit*dt : 0); road.place(t.car,t.p,lane(t.l) + t.dx,0,.02); t.car.roll(t.v*dt,0);} t.car.visible=gap < 330 && gap > (q.done ? -9 : -40);
		if (racing && !q.done && abs(gap) < 4.7 && abs(q.d - lane(t.l)) < 1.75 && !(t.hit > .15)) {t.hit=1; if (t.jam) t.p += 1.5; q.v=max(9,q.v*.35); q.shake=1; q.bumps++; q.boost=0; q.saved=max(0,q.saved - 1); note('bump',{s:Math.round(t.p),l:t.l,jam:!!t.jam}); q.pop={text:'BUMP  +1 MIN',c:'#ff6b7c',t:q.t}; q.score=q.t; if (gap > 0) q.s=min(q.s,t.p - 4.75);}
		if (racing && !t.past && gap < 1 && gap > -6) {t.past=true; if (!t.hit && q.t - q.left < .75 && q.was === t.l) {q.near++; q.meter=min(1,q.meter + .08); note('near',{s:Math.round(t.p),l:t.l}); q.pop={text:'NICE!',c:'#ff8ad4',t:q.t};}}
	}
	// ghosts to collect
	for (const t of TOKENS) {if (t.k) {t.k += dt*9; t.o.scale.setScalar(max(.01,1 - t.k)); t.o.position.y += dt*5; if (t.k > 1) t.o.visible=false; continue;} const g=t.s - q.s; t.o.visible=g < 170 && g > -2; if (!t.o.visible) continue; t.o.position.y=road.at(t.s).y + 1 + sin(q.t*4 + t.s)*.12; t.o.rotation.y=road.heading(t.s) + sin(q.t*3 + t.s*.3)*.45;
		if (racing && g < 3.4 && g > -3 && abs(q.d - lane(t.l)) < 1.5) {t.k=.01; q.tokens++; const was=q.meter; if (q.boost <= 0) q.meter=min(1,q.meter + 1/15); note('token',{n:q.tokens}); burst(t.o.position,0x6dffd8,9,7,q.v*.8); if (was < 1 && q.meter >= 1) note('full');}}
	// gates
	const g=GATES[q.gate]; if (racing && g && q.s > g.s - 1) {const l=clamp(Math.round(q.d/LANE + 1),0,2),k=g.l[l]; q.gate++; g.panels[l].visible=false; const p=road.at(g.s + 3,lane(l),2); q.score=q.t;
		if (k === 'S') {q.saved += 3; note('short'); burst(p,0x5dffb0,90,17,q.v*.75); q.pop={text:'−3 MIN',c:'#5dffb0',t:q.t}; [()=>say('J','I know a small road here.'),()=>say('G','Recalculating…',2.2),()=>say('P','Is this even a street?',2.3),()=>say('J','All green. Lucky night.')][q.gate - 1]();}
		if (k === 'B') {note('route'); burst(p,0x4fa0ff,40,12,q.v*.75); q.pop={text:'0 MIN',c:'#8cc4ff',t:q.t}; say('G','Stay on the blue line.',2.2);}
		if (k === 'J') {q.saved=max(0,q.saved - 2); note('jam'); burst(p,0xff4f5e,50,12,q.v*.75); q.pop={text:'JAM  +2 MIN',c:'#ff6b7c',t:q.t}; say('G','Slow traffic ahead.',2.2);}}
	if (racing && q.gate === 3 && !q.reply && q.t - q.score > 2.4 && q.line?.who === 'P') {q.reply=true; say('J','It is at night.',2.3);}
	// the GPS car
	const lead=[26,24,23,17,13,11,6,-16,-20,-34,-40,-52,-58][q.saved] ?? 0; q.ghost += (lead + (q.saved < 7 && q.nitro > .5 ? -8 : 0) - q.ghost)*min(1,dt*.8); const gs=q.s + q.ghost*(mode === 'intro' ? .52 : 1); if (racing && !q.done && !q.over && q.ghost < -3) {q.over=true; note('over'); q.pop={text:'GPS OVERTAKEN!',c:'#7fe6ff',t:q.t};} if (q.over && q.ghost > 3) q.over=false;
	const gone=q.done ? min(gs + q.done*13,FINISH - 9) : gs; road.place(ghost,gone,ghostD(gone),0,.03); ghost.roll(q.v*dt); ghost.visible=q.ghost > -13 || q.done > 0; tag.visible=ghost.visible && q.ghost > -5; tag.position.copy(ghost.position).y += 2.75; holo.uniforms.k.value=clamp((q.ghost + 13)/4 + q.done);
	// the finish
	if (racing && !q.done && q.s > FINISH - 1) {q.done=1e-3; note('finish'); confetti.visible=true; q.slideFrom=q.t; q.boost=0; q.pop=null; q.l=1; q.left=-9; const m=q.saved; say('P',m >= 12 ? 'Forty minutes! The map was wrong by twelve.' : m ? `${52 - m} minutes. The map was wrong by ${minutes(m)}.` : 'Fifty-two minutes. This time, the map was right.',3.6);}
	if (q.done) {q.done += dt; q.v *= exp(-dt*1.75); if (q.v < .8) q.v=0; q.slip += ((q.done < 1.5 ? 1.22 : 1.3)*smooth(0,1.1,q.done) - q.slip)*min(1,dt*6);
		for (const f of flakes) {if (q.done < f.late) continue; f.u.y -= 9.8*dt*.42; f.u.multiplyScalar(exp(-dt*1.3)); f.q.addScaledVector(f.u,dt); if (f.q.y < .1) f.q.y=.1; else f.a += f.w*dt;} const o=new T.Object3D(); flakes.forEach((f,i)=>{o.position.copy(finish.localToWorld(f.q.clone()));  o.rotation.set(f.a,f.a*.7,f.w); o.scale.setScalar(q.done < f.late ? 0 : 1); o.updateMatrix(); confetti.setMatrixAt(i,o.matrix);}); confetti.instanceMatrix.needsUpdate=true;
		if (q.done > 4 && mode !== 'end') {mode='end'; note('end'); q.endT=q.t;}}
	// put the cab
	const wetNow=water.wet(road.at(q.s,q.d)); if (wetNow && !q.wet) {note('splash'); q.shake=max(q.shake,.35);} q.wet=wetNow;
	const h=road.heading(q.s),yaw=clamp(-side_v*.021,-.3,.3); q.yaw += (yaw - q.yaw)*min(1,dt*14); q.shake *= exp(-dt*5); road.place(cab,q.s,q.d,0,.02); cab.rotation.set(0,h + q.yaw + q.slip,0,'YXZ'); body.rotation.set(clamp(side_v*.008,-.09,.09),0,q.nitro*.018 + (q.done ? -.02*exp(-q.done) : 0)); cab.wheels && body.roll(q.done > .5 ? 0 : q.v*dt,q.yaw*1.6);
	if ((abs(side_v) > 6.5 && q.v > 40) || (q.done > .12 && q.v > 6)) for (const w of cab.wheels.slice(2)) if (!wetNow) race.smoke.puff(w.getWorldPosition(V()).setY(cab.position.y + .3),V(cos(h),0,-sin(h)).multiplyScalar(q.v*.35),q.done ? .3 : .3,q.done ? 1.2 : 1.1);
	for (const f of jets) f.power.value=q.nitro;
	// light
	const tn=smooth(TUN[0] - 6,TUN[0] + 14,q.s)*(1 - smooth(TUN[1] - 22,TUN[1] - 4,q.s)); race.haze.value=haze0 + tn*.004; scene.environmentIntensity=sky0*(1 - tn*.45); tunnelLight.intensity=tn*190; if (tn > 0) {tunnelLight.color.copy(RAINBOW(floor(q.s/8)*8)); tunnelLight.position.copy(road.at(q.s - 2,0,5.4));}
	view(dt,h); streaks.visible=q.nitro > .03; if (streaks.visible) {const o=new T.Object3D(); lines.forEach((l,i)=>{l.x -= (q.v*.9)*dt; if (l.x < -8) l.x += 70; o.position.copy(road.at(q.s + l.x,l.z,l.y)); o.rotation.y=h; o.scale.set(3.6*q.nitro + .1,1,1); o.updateMatrix(); streaks.setMatrixAt(i,o.matrix);}); streaks.material.opacity=q.nitro*.6; streaks.instanceMatrix.needsUpdate=true;}
	hud.draw(q,{mode,auto,progress:clamp((q.s - START)/(FINISH - START)),rival:clamp((gone - START)/(FINISH - START) + q.ghost*.0035*(q.done ? 0 : 1)),t:q.t,go:GO}); if (!REC) sound.engine(q.v,q.nitro,mode);
}
const E=V(),A=V();
function view(dt,h) {
	const q=G0,f=V(cos(h),0,-sin(h)),r=V(sin(h),0,cos(h)),p=road.at(q.s,q.d*.72); let fov=68;
	const chaseE=p.clone().addScaledVector(f,-8.6 + q.nitro*.9).setY(p.y + 3.75 - q.nitro*.5),chaseA=p.clone().addScaledVector(f,8).setY(p.y + 1.1);
	if (mode === 'intro') {const k=smooth(GO - 1.7,GO + .1,q.t),a=mix(.52,1.02,smooth(0,GO - 1.5,q.t)),c=road.at(q.s,q.d,0); E.copy(c).addScaledVector(f,cos(a)*9.2).addScaledVector(r,sin(a)*9.2).setY(c.y + 1.9); A.copy(c).addScaledVector(f,.1).setY(c.y + 1.35);
		if (k > 0) {const b=mix(a,PI,k),R0=mix(9.2,8.6,k); E.copy(c).addScaledVector(f,cos(b)*R0).addScaledVector(r,sin(b)*R0).setY(c.y + mix(1.9,3.75,k)); A.lerp(chaseA,smooth(.55,1,k));} fov=mix(54,68,k);}
	else if (q.done) {const k=smooth(.1,2.6,q.done),a=mix(PI,PI*1.91,k),c=cab.position,R0=mix(8.6,10.2,k) + q.done*.1; E.copy(c).addScaledVector(f,cos(a)*R0).addScaledVector(r,sin(a)*R0).setY(c.y + mix(3.75,1.7,k)); A.copy(chaseA).lerp(c.clone().setY(c.y + 2.3 + 1.1*smooth(3.4,4.4,q.done)),smooth(0,.9,q.done)); fov=mix(68,62,k);}
	else {E.copy(chaseE); A.copy(chaseA);}
	if (q.shake > .01 || q.nitro > .05) {const n=q.shake*.34 + q.nitro*.035; E.y += sin(q.t*71)*n; E.addScaledVector(r,sin(q.t*53)*n);}
	camera.position.copy(E); camera.lookAt(A); camera.fov=fov + q.nitro*13; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); far.position.set(E.x,0,E.z); far.rotation.y=0;
}
function draw(dt) {
	race.update(dt); // the mirrored street, seen from below the road
	const d=V(); camera.getWorldDirection(d); eyeB.copy(camera,false); eyeB.position.y *= -1; eyeB.up.set(0,-1,0); eyeB.lookAt(eyeB.position.x + d.x,eyeB.position.y - d.y,eyeB.position.z + d.z); eyeB.updateMatrixWorld(); eyeB.projectionMatrix.copy(camera.projectionMatrix); eyeB.projectionMatrixInverse.copy(camera.projectionMatrixInverse); seen.vp.value.multiplyMatrices(eyeB.projectionMatrix,eyeB.matrixWorldInverse);
	const hide=[tar,water,sparks,streaks,tag],was=hide.map((o)=>o.visible),sh=race.sun.shadow,sm=renderer.shadowMap; hide.forEach((o)=>o.visible=false); if (sh.map) {sm.autoUpdate=false; const i=sh.intensity; sh.intensity=0; renderer.setRenderTarget(mirror); renderer.render(scene,eyeB); renderer.setRenderTarget(null); sh.intensity=i; sm.autoUpdate=true;} hide.forEach((o,i)=>o.visible=was[i]);
	race.render();
}

// ---------- hands
const keys={ArrowLeft:()=>go(-1),KeyA:()=>go(-1),ArrowRight:()=>go(1),KeyD:()=>go(1),ArrowUp:fire,KeyW:fire,Space:fire};
addEventListener('keydown',(e)=>{if (e.repeat) return; if (mode === 'title' || (mode === 'end' && G0.t - G0.endT > .8)) {if (['Enter','Space','ArrowUp'].includes(e.code)) begin(false); return;} if (keys[e.code]) {e.preventDefault(); act(keys[e.code]);}});
const act=(f)=>{if (mode === 'intro') {if (G0.t > .6) G0.skip=true; return;} auto=false; f();}; let down=null;
stage.addEventListener('pointerdown',(e)=>{down={x:e.clientX,y:e.clientY}; if (e.target.dataset?.go) return; if (mode === 'intro') act(()=>{}); if (mode === 'end' && G0.t - G0.endT > .8) begin(false);});
addEventListener('pointermove',(e)=>{if (!down || mode !== 'race') return; const x=e.clientX - down.x,y=e.clientY - down.y,m=stage.clientWidth*.07; if (abs(x) > m && abs(x) > abs(y)) {down=null; act(()=>go(Math.sign(x)));} else if (y < -m*1.3) {down=null; act(fire);}});
addEventListener('pointerup',()=>{down=null;}); stage.addEventListener('click',(e)=>{const g=e.target.closest?.('[data-go]'); if (g && mode === 'title') begin(g.dataset.go === 'watch');});

// ---------- start
await document.fonts.load('700 40px BarlowC'); fit(); signs(); airport(); cars(); level(); reset(); hud.title(!REC && !query.has('auto'));
const warm=()=>{step(1/60); draw(1/60);}; warm(); reset(); if (REC || query.has('auto')) {begin(true);}
window.game={step(dt,show=true) {step(dt); if (show) draw(dt); else race.update(dt);},get state() {return {mode,auto,t:G0.t,s:G0.s,l:G0.l,saved:G0.saved,meter:G0.meter,v:G0.v,gate:G0.gate,bumps:G0.bumps,tokens:G0.tokens,near:G0.near,ghost:G0.ghost,done:G0.done};},go,fire,begin,renderer,seen,race,level:{GATES,TRAFFIC,TOKENS,START,FINISH},perf:0};
if (!REC) {let last=performance.now(); renderer.setAnimationLoop((now)=>{const dt=min(.05,max(.001,(now - last)/1000)); last=now; window.game.perf=mix(window.game.perf,1/dt,.05); if (mode === 'title') {G0.t += dt; view(dt,road.heading(G0.s)); titleView(dt);} else step(dt); draw(dt);});}
function titleView(dt) {const h=road.heading(G0.s),a=.5 + sin(G0.t*.25)*.25,c=cab.position,f=V(cos(h),0,-sin(h)),r=V(sin(h),0,cos(h)); road.place(cab,G0.s,0,0,.02); road.place(ghost,G0.s + 13,ghostD(G0.s + 13),0,.03); tag.position.copy(ghost.position).y += 2.75; camera.position.copy(c).addScaledVector(f,cos(a)*9.2).addScaledVector(r,sin(a)*9.2).setY(1.7); camera.lookAt(c.x,1.5,c.z); camera.fov=56; camera.updateProjectionMatrix(); camera.updateMatrixWorld();}
window.ready=true;
