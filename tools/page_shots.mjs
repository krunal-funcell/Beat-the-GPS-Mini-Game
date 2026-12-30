// The README pictures. node tools/page_shots.mjs folder on|off name=second,name=second...
// "off" = the same autopilot run with every skill effect switched off. The game code is not touched.
import {chrome} from './cdp.mjs'; import {mkdirSync,writeFileSync} from 'node:fs';
const [dir,look,list]=process.argv.slice(2),items=list.split(',').map((q)=>q.split('=')).map(([n,t])=>[n,+t]).sort((a,b)=>a[1] - b[1]),dt=1/60;
const c=await chrome({port:9400 + Math.floor(Math.random()*200)}); mkdirSync(dir,{recursive:true});
if (!await c.open('http://127.0.0.1:8126/?rec=1')) throw new Error(c.logs.join('\n'));
if (look === 'off') await c.run(`(async()=>{const race=await import('/game/race.js'),car=await import('/game/car.js'),{UnrealBloomPass:B}=await import('three/addons/postprocessing/UnrealBloomPass.js');
	for (const s of [race.on,car.on]) for (const k in s) s[k].value=0; game.seen.on.value=0; const old=B.prototype.render; B.prototype.render=function (...a) {this.strength=0; return old.apply(this,a);};
	return JSON.stringify([race.on,car.on]);})()`).then((s)=>console.log('off:',s));
let now=0; for (const [name,t] of items) {const n=Math.round(t/dt) - now; now += n; const s=await c.run(`for(let i=0;i<${n};i++)game.step(${dt},i>${n - 26});game.renderer.getContext().finish();JSON.stringify(game.state)`); writeFileSync(`${dir}/${name}.png`,await c.shot({format:'png',quality:undefined})); console.log(name,t,s);}
console.log(c.logs.filter((x)=>!/X3595|X4122/.test(x)).join('\n') || 'no console errors'); await c.close();
