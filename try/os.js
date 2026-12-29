// openOS: storage, sync, windows, scenery. Apps register themselves in APPS.
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const pad=n=>String(n).padStart(2,'0');
const APPS={}, bus=new EventTarget(), emit=n=>bus.dispatchEvent(new Event(n));
const osEl=$('#os'), desk=$('#desk');

/* ---------- storage: every file is one record; this device first, then the account ---------- */
const KEY='openos.v1';
let S={files:{},set:{t:0},dirty:{},gone:{},owner:null};
try{Object.assign(S,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{}
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
const WELCOME={id:'welcome',kind:'note',name:'Welcome to openOS',t:0,body:'Welcome to openOS\n\nA few things to try:\n\n- Tap the squares at the top of any app to shrink it into a window. Drag it by its title, and open a second app beside it.\n- Draw something in Paint, then make it your wallpaper in Settings.\n- Open Terminal and type help. It has real folders, and runs Python.\n- Tap the black island at the top for a quick timer. Tap the big clock to lock the screen, and add a passcode in Settings.\n- Swipe down from the top for shortcuts such as brightness, dark mode and a flashlight.\n- Play chess against openOS, or with a friend.\n- Get small apps such as Dice in the App Store.\n\nEverything saves by itself.'};
const FS={
 all(kind){const a=Object.values(S.files);if(!S.files.welcome&&!S.set.noWelcome)a.push(WELCOME);return a.filter(f=>!kind||f.kind===kind).sort((x,y)=>y.t-x.t)},
 get(id){return S.files[id]||(id==='welcome'&&!S.set.noWelcome?WELCOME:null)},
 put(f){f={...f,id:f.id||uid(),t:Date.now()};S.files[f.id]=f;delete S.gone[f.id];mark(f.id);emit('fs');return f},
 del(id,quiet){const f=this.get(id);if(!f)return;delete S.files[id];if(id==='welcome')setting({noWelcome:true});delete S.dirty[id];S.gone[id]=1;keep();later();emit('fs');if(!quiet)toast('Deleted '+f.name,'Undo',()=>FS.put(f))}
};
function setting(o){Object.assign(S.set,o,{t:Date.now()});mark('settings');emit('set')}
function mark(id){S.dirty[id]=1;keep();later()}

let col=null,timer=0,pushing=false,saveState='On this device';
const say=s=>{saveState=s;$('#st-r').textContent=s};
function later(){if(col){say('Saving');clearTimeout(timer);timer=setTimeout(push,900)}}
async function push(){
 if(pushing||!col)return;pushing=true;let ok=true;
 try{
  for(const id of Object.keys(S.gone)){await col.doc(id).delete();delete S.gone[id];keep()}
  for(const id of Object.keys(S.dirty)){
   const f=id==='settings'?{kind:'settings',t:S.set.t,body:JSON.stringify(S.set)}:S.files[id];
   if(f)await col.doc(id).set({...f});
   const cur=id==='settings'?S.set:S.files[id];
   if(!cur||!f||cur.t===f.t)delete S.dirty[id];keep();
  }
 }catch(e){ok=false;console.warn('save',e)}
 pushing=false;
 if(!ok)say('On this device');else if(Object.keys(S.dirty).length||Object.keys(S.gone).length)later();else say('Saved');
}
async function pull(){
 if(!col)return;
 try{
  const snap=await col.get();if(snap.metadata?.fromCache)return;
  const seen={};
  for(const d of snap.docs){const v=d.data();seen[d.id]=1;
   if(d.id==='settings'){if(v.t>S.set.t)try{S.set={...JSON.parse(v.body),t:v.t};delete S.dirty.settings}catch{}continue}
   if(S.gone[d.id])continue;const m=S.files[d.id];if(!m||v.t>m.t){S.files[d.id]={...v,id:d.id};delete S.dirty[d.id]}}
  for(const id in S.files)if(!seen[id]&&!S.dirty[id])delete S.files[id];
  keep();emit('fs');emit('set');say('Saved');push();
 }catch(e){console.warn('load',e);say('On this device')}
}
async function connect(){
 say('On this device');
 try{
  return;
  const db=null,user=null;if(!db||!user)return;
  const id=await user.id();if(!id)return;
  if(S.owner&&S.owner!==id)S={files:{},set:{t:0},dirty:{},gone:{}};
  if(!S.owner)for(const k in S.files)S.dirty[k]=1;
  S.owner=id;keep();
  const base='data/users/'+id;col={get:()=>db.collection(base).get(),doc:i=>db.doc(base+'/'+i)};await pull();
 }catch(e){console.warn('connect',e)}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)push();else{pull();tick()}});

/* ---------- small system services ---------- */
let toastT;
function toast(text,label,fn){
 if(!label&&window.islandSay)return islandSay(text);
 $('#toast')?.remove();const d=document.createElement('div');d.id='toast';d.setAttribute('role','status');d.innerHTML='<span></span><button></button>';
 d.firstChild.textContent=text;const b=d.lastChild;b.textContent=label||'OK';b.onclick=()=>{d.remove();fn?.()};osEl.append(d);clearTimeout(toastT);toastT=setTimeout(()=>d.remove(),6000);
}
function dialog({title,text='',value,ok='OK',bad}){return new Promise(res=>{
 const d=document.createElement('div');d.id='dlg';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
 d.innerHTML=`<form class="panel"><h3>${esc(title)}</h3><p style="margin:0 0 14px">${esc(text)}</p>${value!=null?`<input type="text" id="dlg-in" maxlength="60" aria-label="${esc(title)}" value="${esc(value)}" style="margin-bottom:14px">`:''}<div class="row" style="justify-content:flex-end"><button type="button" class="btn">Cancel</button><button class="btn ${bad?'bad':'go'}">${esc(ok)}</button></div></form>`;
 const end=v=>{d.remove();res(v)};$('button',d).onclick=()=>end(null);
 $('form',d).onsubmit=e=>{e.preventDefault();end(value!=null?$('input',d).value.trim():true)};
 d.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape')end(null)};osEl.append(d);($('input',d)||$$('button',d)[1]).focus();
})}
let ac;
function audio(){try{ac??=new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume()}catch{}return ac}
function blip(f=660,len=.12,type='sine',vol=.15,at=0,always=false){if(S.set.mute&&!always)return;const loud=(Sys.vol??50)/50;vol=Math.max(.002,vol*(always?Math.max(.6,loud):loud));const a=audio();if(!a)return;const t=at||a.currentTime,o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(a.destination);o.start(t);o.stop(t+len)}
// arithmetic without eval: + - x / ^ % brackets
function calc(src){
 const s=src.replace(/\s/g,'').replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-');let i=0;
 const num=()=>{const m=/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/.exec(s.slice(i));if(!m)throw Error('Check the sum');i+=m[0].length;return +m[0]};
 const atom=()=>{let v;if(s[i]==='('){i++;v=sum();if(s[i]===')')i++;else if(i<s.length)throw Error('Check the sum')}else v=num();while(s[i]==='%'){i++;v/=100}return v};
 const pow=()=>{const b=atom();if(s[i]==='^'){i++;return b**un()}return b};
 const un=()=>s[i]==='-'?(i++,-un()):s[i]==='+'?(i++,un()):pow();
 const mul=()=>{let v=un();while(s[i]==='*'||s[i]==='/'||s[i]==='('){const o=s[i];if(o!=='(')i++;const w=un();if(o==='/'&&w===0)throw Error("Can't divide by zero");v=o==='/'?v/w:v*w}return v};
 const sum=()=>{let v=mul();while(s[i]==='+'||s[i]==='-'){const o=s[i++],w=mul();v=o==='+'?v+w:v-w}return v};
 const v=sum();if(i<s.length)throw Error('Check the sum');if(!isFinite(v))throw Error('Too big');return +v.toPrecision(12);
}

/* ---------- windows ---------- */
const wins=new Map();let z=10,casc=0;
const ICO={max:'<rect x="4" y="4" width="16" height="16" rx="3"/>',min:'<rect x="3" y="9" width="12" height="12" rx="3"/><path d="M9 5V3h12v12h-2"/>',x:'<path d="M5 5l14 14M19 5L5 19"/>'};
const ico=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICO[n]}</svg>`;
const pebble=(a,s='')=>`<span class="peb ${s}"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${a.i}</svg></span>`;
const top_=()=>[...wins.values()].filter(w=>!w.el.hidden).sort((a,b)=>b.el.style.zIndex-a.el.style.zIndex)[0];
function openApp(id,arg){
 const a=APPS[id];if(!a)return;let w=wins.get(id);
 if(!w){
  const el=document.createElement('section');el.className='win';el.setAttribute('aria-label',a.n);
  el.innerHTML=`<div class="tbar">${''}<b>${a.n}</b><button class="m"></button><button class="x" aria-label="Close ${a.n}">${ico('x')}</button></div><div class="body"></div><div class="grab"></div>`;
  const W=desk.clientWidth,H=desk.clientHeight,ph=W<760,k=casc++%5;
  const ww=Math.min(a.w||390,W*(ph?.86:1)),hh=Math.min(a.h||560,H*(ph?.62:.86));
  Object.assign(el.style,{width:ww+'px',height:hh+'px',left:Math.min(W-ww,(ph?10:W*.3)+k*(ph?12:34))+'px',top:Math.min(H-hh,14+k*(ph?34:26))+'px'});
  w={id,a,el,body:$('.body',el)};wins.set(id,w);
  setMax(w,ph);$('.m',el).onclick=()=>setMax(w,!w.max);$('.x',el).onclick=()=>closeApp(id);
  el.addEventListener('pointerdown',()=>front(w),true);
  drag($('.tbar',el),w,(x,y,o)=>{el.style.left=Math.max(60-o.w,Math.min(desk.clientWidth-60,o.l+x))+'px';el.style.top=Math.max(0,Math.min(desk.clientHeight-48,o.t+y))+'px'});
  $('.tbar',el).ondblclick=e=>{if(!e.target.closest('button'))setMax(w,!w.max)};
  drag($('.grab',el),w,(x,y,o)=>{el.style.width=Math.max(270,o.w+x)+'px';el.style.height=Math.max(260,o.h+y)+'px'});
  desk.append(el);w.api=a.open(w,arg)||{};
 }else if(arg!==undefined)w.api.arg?.(arg);
 w.el.hidden=false;front(w);
}
function setMax(w,m){w.max=m;w.el.classList.toggle('max',m);const b=$('.m',w.el);b.innerHTML=ico(m?'min':'max');b.setAttribute('aria-label',m?'Shrink to a window':'Fill the screen')}
function front(w){if(+w.el.style.zIndex!==z||z===10)w.el.style.zIndex=++z;chrome()}
function closeApp(id){const w=wins.get(id);if(!w)return;w.api.close?.();w.el.remove();wins.delete(id);chrome()}
function goHome(){$('#sheet')?.remove();for(const w of wins.values())w.el.hidden=true;document.activeElement?.blur();chrome()}
function drag(h,w,fn){h.addEventListener('pointerdown',e=>{
 if(w.max||e.target.closest('button'))return;const s=w.el,o={l:s.offsetLeft,t:s.offsetTop,w:s.offsetWidth,h:s.offsetHeight},x=e.clientX,y=e.clientY;h.setPointerCapture(e.pointerId);
 const mv=e=>fn(e.clientX-x,e.clientY-y,o),up=()=>{h.removeEventListener('pointermove',mv);h.removeEventListener('pointerup',up);h.removeEventListener('pointercancel',up)};
 h.addEventListener('pointermove',mv);h.addEventListener('pointerup',up);h.addEventListener('pointercancel',up)})}
function chrome(){const t=[...wins.values()].some(w=>!w.el.hidden&&w.max);osEl.classList.toggle('inapp',t);$('#home').inert=t;$('#b-run span').textContent=wins.size?`Open apps (${wins.size})`:'Open apps';tick()}
function switcher(){
 if($('#sheet'))return $('#sheet').remove();
 const d=document.createElement('div');d.id='sheet';const draw=()=>{
  const l=[...wins.values()].sort((a,b)=>b.el.style.zIndex-a.el.style.zIndex);
  d.innerHTML=`<div class="panel"><h3>Open apps</h3>${l.map(w=>`<div class="item"><button class="main row" data-go="${w.id}" style="flex-wrap:nowrap;min-height:44px">${pebble(w.a,'s')}<b>${w.a.n}</b></button><button class="btn" data-x="${w.id}">Close</button></div>`).join('')||'<p style="margin:0">Nothing is open. Tap an app on the home screen to start it.</p>'}<div class="row" style="margin-top:14px;justify-content:flex-end">${l.length>1?'<button class="btn" data-all>Close all</button>':''}<button class="btn go" data-done>Done</button></div></div>`};
 draw();d.onclick=e=>{const t=e.target.closest('button');if(!t){if(e.target===d)d.remove();return}
  if(t.dataset.go){d.remove();openApp(t.dataset.go)}else if(t.dataset.x){closeApp(t.dataset.x);draw()}else{if('all' in t.dataset)[...wins.keys()].forEach(closeApp);d.remove()}};
 osEl.append(d);
}
// animation that rests while its window is out of sight
function loop(w,fn){let last=0;const f=t=>{if(!w.el.isConnected)return;requestAnimationFrame(f);if(w.el.hidden||document.hidden){last=0;return}const dt=last?Math.min(.05,(t-last)/1000):.016;last=t;fn(dt,t/1000)};requestAnimationFrame(f)}
addEventListener('keydown',e=>{if($('#lock,#ring,#pinsheet'))return;if(e.key==='Escape'){if($('#sheet'))return $('#sheet').remove();const t=top_();if(t)t.el.hidden=true,chrome();return}if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;top_()?.api?.key?.(e)});

/* ---------- look: plain background, or the person's own picture ---------- */
const LOOKS=['auto','light','dark'];
let drawn='';
function paintWall(){
 osEl.dataset.look=S.set.look||'auto';
 const pic=S.set.wall&&FS.get(S.set.wall),key=pic?pic.id+pic.t:'';osEl.classList.toggle('pic',!!pic);if(key===drawn)return;drawn=key;
 if(!pic){$('#wall').style.backgroundImage='';return}
 const c=document.createElement('canvas');renderPicture(c,pic,900);const g=c.getContext('2d');g.fillStyle='#00000080';g.fillRect(0,0,c.width,c.height);$('#wall').style.backgroundImage=`url(${c.toDataURL('image/jpeg',.85)})`;
}
function tick(){
 const d=new Date(),t=pad(d.getHours())+':'+pad(d.getMinutes());$('#now b').textContent=t;
 $('#now span').textContent=d.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'});
 $('#st-l').textContent=osEl.classList.contains('inapp')?t:(S.set.name?S.set.name+"'s openOS":'openOS');paintWall();
}

addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){try{Object.assign(S,JSON.parse(e.newValue))}catch{return}emit('fs');emit('set')}});
