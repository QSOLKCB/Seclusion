// SPDX-License-Identifier: Apache-2.0
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const axis=n=>Number.isFinite(n)?clamp(n,-1,1):0;
export const PROFILES=Object.freeze(['xbox','playstation','generic']);
export const DEFAULT=Object.freeze({profile:'xbox',deadzone:.2,sensitivity:1,invertY:false,touch:false,vehicleLook:'free',keys:Object.freeze({forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',turnLeft:'ArrowLeft',turnRight:'ArrowRight',lookUp:'KeyI',lookDown:'KeyK',use:'KeyE',brake:'Space',fire:'KeyF',reload:'KeyR',up:'KeyQ',down:'KeyZ'}),buttons:Object.freeze({use:0,brake:2,fire:7,reverse:6,mountedFire:11,reload:3,up:5,down:4,action:1,previous:14,next:15,pause:9})});
const exact=(o,keys)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>Object.hasOwn(Object.getOwnPropertyDescriptor(o,k)??{},'value'));
export function admitProfile(p){
 // Released profiles predate the explicit vehicle camera setting.
 if(exact(p,Object.keys(DEFAULT).filter(k=>k!=='vehicleLook')))p={...p,vehicleLook:'steer'};
 // Released controller profiles assigned the fire trigger to vehicle throttle.
 // Pick a free button when migrating so every existing custom binding survives.
 if(exact(p,Object.keys(DEFAULT))&&exact(p.buttons,Object.keys(DEFAULT.buttons).filter(k=>k!=='mountedFire'))){
  const used=new Set(Object.values(p.buttons));
  const mountedFire=[11,10,8,12,13,16,0,1,2,3,4,5,6,7,9,14,15].find(n=>!used.has(n));
  p={...p,buttons:{...p.buttons,mountedFire}};
 }
 if(!exact(p,Object.keys(DEFAULT))||!['free','steer'].includes(p.vehicleLook)||!PROFILES.includes(p.profile)||!Number.isFinite(p.deadzone)||p.deadzone<.05||p.deadzone>.5||!Number.isFinite(p.sensitivity)||p.sensitivity<.25||p.sensitivity>3||typeof p.invertY!=='boolean'||typeof p.touch!=='boolean'||!exact(p.keys,Object.keys(DEFAULT.keys))||!exact(p.buttons,Object.keys(DEFAULT.buttons)))throw Error('Invalid control profile');
 const keys=Object.values(p.keys),buttons=Object.values(p.buttons);
 if(keys.some(k=>typeof k!=='string'||!/^(Key[A-Z]|Arrow(Left|Right|Up|Down)|Space)$/.test(k)||['KeyH','KeyT','KeyB','KeyN'].includes(k))||new Set(keys).size!==keys.length||buttons.some(n=>!Number.isInteger(n)||n<0||n>16)||new Set(buttons).size!==buttons.length)throw Error('Conflicting or unsupported binding');
 return Object.freeze({...p,keys:Object.freeze({...p.keys}),buttons:Object.freeze({...p.buttons})});
}
export function parseProfile(text){if(typeof text!=='string'||text.length>4096)throw Error('Profile size');return admitProfile(JSON.parse(text));}
export const PROFILE_SLOT='seclusion.controls.v1';
const digital=(n,d)=>Math.abs(n)>d?Math.sign(n):0;
const analog=(n,d)=>Math.abs(n)>d?Math.sign(n)*(Math.abs(n)-d)/(1-d):0;
const actions=new Map([...Array.from({length:7},(_,i)=>['Digit'+(i+1),i+1]),['KeyH',8],['Digit8',9],['Digit9',10],['Digit0',11],['KeyT',12],['KeyB',13],['KeyN',14]]);
export class Input{
 #touchFire=new Set();#mouseFire=false;#camera=[0,0];#p;#keys=new Set();#held=new Set();#touch=new Map();#blockedPointers=new Set();#sticks=new Map();#edges=new Set();#action=0;#selection=1;#mouse=[0,0];#pad=null;#buttons=[];#axes=[0,0,0,0];#armed=false;
 constructor(p=DEFAULT){this.#p=admitProfile(p);}
 get camera(){return this.#camera;}
 get precision(){return [...this.#touch.values()].includes('precision');}
 get profile(){return this.#p;}get selection(){return this.#selection;}get device(){return this.#pad?.id??'';}get ready(){return this.#armed;}
 configure(p){const candidate=admitProfile(p);this.reset();this.#p=candidate;}
 key(code,down,repeat=false){
  const name=Object.keys(this.#p.keys).find(k=>this.#p.keys[k]===code);
  if(!name&&!actions.has(code))return false;
  if(!down){this.#keys.delete(code);this.#held.delete(code);return true;}
  if(repeat||this.#held.has(code))return true;
  this.#held.add(code);this.#keys.add(code);
  if(name==='fire')this.#edges.add('mountedFire');
  if(name==='use'||name==='reload')this.#edges.add(name);
  if(actions.has(code))this.#action=actions.get(code);return true;
 }
 mouse(dx,dy){
  if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
  // Fractions live in command units. Saturate only at the backlog boundary.
  this.#mouse[0]=clamp(this.#mouse[0]-dx*this.#p.sensitivity,-1016,1016);
  this.#mouse[1]=clamp(this.#mouse[1]-dy*this.#p.sensitivity*(this.#p.invertY?-1:1),-1016,1016);
 }
 #consume(axis,continuous){
  const base=clamp(Math.round(continuous),-127,127);
  const admitted=clamp(Math.trunc(this.#mouse[axis]),-127-base,127-base);
  this.#mouse[axis]-=admitted;
  return base+admitted;
 }
 touch(id,name,down){
  if(!down){this.release(id);return;}
  if(this.#blockedPointers.has(id))return;
  if(!['use','reload','brake','fire','up','down','action','precision'].includes(name))return;
  if(this.#touch.has(id))return;this.#touch.set(id,name);
  if(name==='fire'&&id>=0)this.#touchFire.add(id);
  if(name==='use'||name==='reload')this.#edges.add(name);
  if(name==='action')this.#action=this.#selection;
 }
 // Mouse down/up are individual button edges, unlike chorded pointerdown/up.
 // A short click survives until one admitted tick. Holding still repeats normally.
 mouseButton(button,down){
  if(button!==0&&button!==2)return;
  const id=button===0?-1:-2;
  if(!down){this.release(id);return;}
  if(this.#touch.has(id))return;
  // A fresh physical down edge establishes that the previous hold has ended.
  this.#blockedPointers.delete(id);
  this.touch(id,button===0?'fire':'precision',true);
  if(button===0)this.#mouseFire=true;
 }
 cancelMouse(){this.release(-1);this.release(-2);this.#mouseFire=false;}
 stick(id,name,x,y){if(this.#blockedPointers.has(id))return;if(!['move','look'].includes(name))return;this.#sticks.set(id,{name,x:axis(x),y:axis(y)});}
 cancelTouch(id){this.release(id);this.#touchFire.delete(id);}
 release(id){this.#sticks.delete(id);this.#touch.delete(id);this.#blockedPointers.delete(id);}
 select(n){if(Number.isInteger(n)&&n>=1&&n<=14)this.#selection=n;}
 queueAction(n){if(Number.isInteger(n)&&n>=1&&n<=14)this.#action=n;}
 reset({keepHeld=false}={}){if(!keepHeld){this.#held.clear();this.#blockedPointers.clear();}else for(const id of [...this.#sticks.keys(),...this.#touch.keys()])this.#blockedPointers.add(id);this.#keys.clear();this.#touch.clear();this.#touchFire.clear();this.#sticks.clear();this.#edges.clear();this.#action=0;this.#mouseFire=false;this.#mouse=[0,0];this.#camera=[0,0];this.#armed=false;this.#axes=[0,0,0,0];}
 poll(pads){
  const list=Array.from(pads??[]).filter(p=>p&&p.connected!==false&&p.mapping==='standard'&&p.axes?.length>=4&&p.buttons?.length>=17);
  const p=this.#pad?list.find(q=>q.index===this.#pad.index&&q.id===this.#pad.id):list[0];
  if(!p){const lost=Boolean(this.#pad);this.#pad=null;this.#armed=false;this.#axes=[0,0,0,0];this.#buttons=[];return {lost,pause:false};}
  if(!this.#pad){this.#pad={index:p.index,id:p.id};this.#armed=false;}
  const buttons=Array.from(p.buttons,b=>Boolean(b?.pressed||Number.isFinite(b?.value)&&b.value>.5)),axes=Array.from({length:4},(_,i)=>axis(p.axes[i]));
  if(!this.#armed){this.#buttons=buttons;this.#axes=[0,0,0,0];if(buttons.every(b=>!b)&&axes.every(n=>Math.abs(n)<=this.#p.deadzone))this.#armed=true;return {lost:false,pause:false};}
  const edge=name=>buttons[this.#p.buttons[name]]&&!this.#buttons[this.#p.buttons[name]];
  if(edge('use'))this.#edges.add('use');if(edge('reload'))this.#edges.add('reload');
  if(edge('previous'))this.select(this.#selection===1?14:this.#selection-1);
  if(edge('next'))this.select(this.#selection===14?1:this.#selection+1);
  if(edge('action'))this.#action=this.#selection;
  const pause=Boolean(edge('pause'));this.#buttons=buttons;this.#axes=axes;return {lost:false,pause};
 }
 command(mode,mountedWeapons=false,mountedAim=false){
  const p=this.#p,down=k=>this.#keys.has(p.keys[k])||[...this.#touch.values()].includes(k)||(this.#armed&&Boolean(this.#buttons[p.buttons[k]])),difference=(a,b)=>Number(down(a))-Number(down(b));
  const move=[...this.#sticks.values()].find(s=>s.name==='move')??{x:0,y:0},look=[...this.#sticks.values()].find(s=>s.name==='look')??{x:0,y:0};
  const d=p.deadzone,x=clamp(difference('right','left')+digital(this.#axes[0],d)+digital(move.x,d),-1,1),y=clamp(difference('forward','back')-digital(this.#axes[1],d)-digital(move.y,d),-1,1);
  const keyTurn=8*difference('turnLeft','turnRight'),keyPitch=6*difference('lookUp','lookDown');
  const stickTurn=-32*p.sensitivity*(analog(this.#axes[2],d)+analog(look.x,d));
  const stickPitch=-24*p.sensitivity*(analog(this.#axes[3],d)+analog(look.y,d))*(p.invertY?-1:1);
  // Current mounted rules record aim in the authoritative command; historical
  // editions keep their presentation-only free camera unchanged.
  const free=mode!=='ground'&&p.vehicleLook==='free'&&!mountedAim;
  const turn=this.#consume(0,stickTurn+(free?0:keyTurn)),pitch=this.#consume(1,stickPitch+(free?0:keyPitch));
  if(free)this.#camera=[clamp(this.#camera[0]+turn*.004,-1.6,1.6),clamp(this.#camera[1]+pitch*.004,-1.2,1.2)];
  const throttle=mode==='ground'?y:clamp(y+Number(this.#armed&&Boolean(this.#buttons[p.buttons.fire]))-Number(this.#armed&&Boolean(this.#buttons[p.buttons.reverse])),-1,1);
  const handheld=this.#keys.has(p.keys.fire)||[...this.#touch.values()].includes('fire')||this.#mouseFire;
  const fire=mode==='ground'?(down('fire')||this.#mouseFire):
   mountedWeapons&&(handheld||this.#touchFire.size>0||this.#edges.has('mountedFire')||(this.#armed&&this.#buttons[p.buttons.mountedFire]));
  const c=[x,throttle,free?keyTurn:turn,free?keyPitch:pitch,Number(this.#edges.has('use')),Number(down('brake')),Number(Boolean(fire)),Number(this.#edges.has('reload')),difference('up','down'),this.#action];
  this.#edges.clear();this.#touchFire.clear();this.#action=0;this.#mouseFire=false;return c.map(n=>n===0?0:n);
 }
}
