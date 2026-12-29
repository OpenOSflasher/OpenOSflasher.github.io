// Lock screen, passcode, island, timer and alarm. All of it belongs to the system, not to an app.
// Sys is about this device only, so it is kept apart from what syncs with the account.
const SKEY='openos.sys';
let Sys={tm:{end:0,left:0,total:0},sw:{run:0,acc:0},snooze:0,done:'',seen:0,miss:0,until:0};
try{Object.assign(Sys,JSON.parse(localStorage.getItem(SKEY)||'{}'))}catch{}
const keepSys=()=>{try{localStorage.setItem(SKEY,JSON.stringify(Sys))}catch{}};
const hm=(h,m)=>pad(h)+':'+pad(m);
const hms=s=>{s=Math.max(0,Math.ceil(s));const h=s/3600|0;return (h?h+':':'')+pad((s/60|0)%60)+':'+pad(s%60)};

/* ---------- timer, stopwatch, alarm ---------- */
const timerLeft=()=>Sys.tm.end?Math.max(0,(Sys.tm.end-Date.now())/1000):Sys.tm.left;
function startTimer(s){Sys.tm={total:s,left:0,end:Date.now()+s*1000};keepSys();beat()}
function pauseTimer(){const t=Sys.tm;if(t.end){t.left=timerLeft();t.end=0}else if(t.left){t.end=Date.now()+t.left*1000;t.left=0}keepSys();beat()}
function stopTimer(){Sys.tm={end:0,left:0,total:0};keepSys();beat()}
function addMinute(){const t=Sys.tm;if(t.end)t.end+=6e4;else if(t.left)t.left+=60;else return;t.total+=60;keepSys();beat()}
const swTime=()=>Sys.sw.acc+(Sys.sw.run?Date.now()-Sys.sw.run:0);
function swGo(){const s=Sys.sw;if(s.run){s.acc+=Date.now()-s.run;s.run=0}else s.run=Date.now();keepSys();beat()}
function swReset(){Sys.sw={run:0,acc:0};keepSys();beat()}
const alarmAt=d=>{const a=S.set.alarm;return new Date(d.getFullYear(),d.getMonth(),d.getDate(),a.h,a.m).getTime()};
function nextAlarm(){const a=S.set.alarm;if(!a?.on)return 0;const d=new Date();let t=alarmAt(d);if(t<=Date.now()){d.setDate(d.getDate()+1);t=alarmAt(d)}return t}
function setAlarm(h,m){setting({alarm:{on:true,h,m,t:Date.now()}});beat()}
function alarmOff(){setting({alarm:{...(S.set.alarm||{h:7,m:0}),on:false}});Sys.snooze=0;keepSys();beat()}
function checkTimes(){
 const now=Date.now(),t=Sys.tm;
 if(t.end&&now>=t.end){const late=now-t.end>3e5,d=new Date(t.end);Sys.tm={end:0,left:0,total:0};keepSys();if(late)islandSay('Timer ended at '+hm(d.getHours(),d.getMinutes()));else ring('timer')}
 if(Sys.snooze&&now>=Sys.snooze){const late=now-Sys.snooze>3e5;Sys.snooze=0;keepSys();if(!late)ring('alarm')}
 const a=S.set.alarm;
 if(a?.on){const at=alarmAt(new Date()),key=String(at);if(now>=at&&a.t<at&&Sys.done!==key){const first=!Sys.seen;Sys.done=key;keepSys();if(now-at<3e5)ring('alarm');else if(!first)islandSay('Missed alarm at '+hm(a.h,a.m))}}
 if(now-Sys.seen>6e4){Sys.seen=now;keepSys()}
}

/* ---------- ringing: the island grows until it fills the screen ---------- */
let rings=[],ringEnd=0,ringNext=0;
function ring(k){if(!rings.includes(k))rings.push(k);if(!$('#ring'))showRing()}
function showRing(){
 $('#ring')?.remove();const k=rings[0];if(k){closeQuick();closeTorch()}if(!k){hush();$('#lock .slide')?.focus({preventScroll:true});return}
 ringEnd=Date.now()+(k==='alarm'?3e5:6e4);ringNext=0;closeIsle();
 const a=S.set.alarm,d=document.createElement('div');d.id='ring';d.setAttribute('role','alertdialog');d.setAttribute('aria-label',k==='alarm'?'Alarm':'Timer finished');
 d.innerHTML=`<span>${k==='alarm'?'Alarm':'Timer'}</span><b>${k==='alarm'?hm(new Date().getHours(),new Date().getMinutes()):'Time’s up'}</b><div><button class="stop">Stop</button>${k==='alarm'?'<button class="later">Snooze 5 min</button>':'<button class="later">1 more minute</button>'}</div>`;
 $('.stop',d).onclick=endRing;$('.later',d).onclick=()=>{if(k==='alarm'){Sys.snooze=Date.now()+3e5;keepSys()}else startTimer(60);endRing()};
 osEl.append(d);hush();$('.stop',d).focus({preventScroll:true});
}
function endRing(){rings.shift();showRing();touched();beat()}
const RINGS={alarm:[[880,0],[880,.18],[880,.36]],timer:[[660,0],[880,.22]]};
function ringBeat(){if(!rings.length)return;const n=Date.now();
 if(n>ringEnd){const k=rings.shift();showRing();islandSay(k==='alarm'?'Missed alarm':'Timer ended');return}
 if(n>=ringNext){ringNext=n+1100;const a=audio();if(a&&a.state==='running')for(const[f,at]of RINGS[rings[0]])blip(f,.16,'triangle',.3,a.currentTime+at+.01,true);navigator.vibrate?.([200,100,200])}}

/* ---------- island ---------- */
const isle=document.createElement('div');isle.id='isle';isle.innerHTML='<button class="pill" aria-expanded="false"><span></span></button><div class="card" hidden></div>';osEl.append(isle);
const pill=$('.pill',isle),card=$('.card',isle);let msg='',msgT=0,cardT=0,drawnIsle='';
function islandSay(t){msg=t;clearTimeout(msgT);msgT=setTimeout(()=>{msg='';drawIsle()},3200);drawIsle()}
function state(){
 const t=Sys.tm,n=Date.now(),a=S.set.alarm;
 if(t.end||t.left)return{k:'timer',n:t.end?'Timer':'Timer paused',v:hms(timerLeft()),b:[['pause',t.end?'Pause':'Resume',1],['cancel','Cancel']],app:'Timer'};
 if(Sys.snooze)return{k:'snooze',n:'Snoozing',v:hms((Sys.snooze-n)/1000),b:[['off','Turn off',1]],app:'Alarm'};
 if(Sys.sw.run||Sys.sw.acc){const x=swTime();if(Sys.sw.run)return{k:'sw',n:'Stopwatch',v:hms(Math.floor(x/1000)),b:[['sw','Stop',1]],app:'Stopwatch'}}
 if(a?.on&&nextAlarm()-n<36e5)return{k:'alarm',n:'Alarm',v:hm(a.h,a.m),b:[['skip','Turn off',1]],app:'Alarm'};
 return{k:'idle',n:'Nothing going on',v:'',b:[['five','5 min timer',1],...(shut()?[]:[['lock','Lock']])]};
}
function drawIsle(){
 const s=state(),open=!card.hidden,txt=msg||s.v,key=[s.k,s.n,txt,open,shut()].join('|');if(key===drawnIsle)return;const same=drawnIsle.split('|');drawnIsle=key;
 isle.className=open?'open':msg?'msg':s.v?'busy':'';
 $('span',pill).textContent=msg||s.v;pill.setAttribute('aria-label',msg||(s.v?s.n+' '+s.v:'Island: '+s.n));pill.setAttribute('aria-expanded',open);
 isle.style.width=msg&&!open?Math.min(osEl.clientWidth-16,textW(msg)+34)+'px':'';
 if(open){if(same[0]===s.k&&same[1]===s.n&&same[3]==='true'&&same[4]===String(shut())){const b=$('b',card);if(b)b.textContent=s.v;return}
  card.innerHTML=`<button class="what"${s.app?'':' disabled'}><small>${s.n}</small>${s.v?`<b>${s.v}</b>`:''}</button>${s.b.map(b=>`<button class="ib${b[2]?' w':''}" data-i="${b[0]}">${b[1]}</button>`).join('')}`}
}
const textW=t=>{const c=textW.c??=document.createElement('canvas').getContext('2d');c.font='500 14px Geist,system-ui,sans-serif';return Math.ceil(c.measureText(t).width)};
function openIsle(){msg='';card.hidden=false;pill.tabIndex=-1;drawIsle();holdIsle()}
function closeIsle(){if(card.hidden)return;card.hidden=true;pill.tabIndex=0;clearTimeout(cardT);drawIsle()}
const holdIsle=()=>{clearTimeout(cardT);cardT=setTimeout(closeIsle,6000)};
pill.onclick=()=>card.hidden?openIsle():closeIsle();
card.onclick=e=>{const b=e.target.closest('button');if(!b)return;holdIsle();const i=b.dataset.i;
 if(!i){const a=state().app;closeIsle();if(a&&!shut())openApp('clock',a);return}
 if(i==='pause')pauseTimer();else if(i==='cancel')stopTimer(),closeIsle();else if(i==='off'){Sys.snooze=0;keepSys();closeIsle()}else if(i==='sw')swGo(),closeIsle();else if(i==='skip')alarmOff(),closeIsle();else if(i==='five')startTimer(300);else if(i==='lock'){closeIsle();lock()}
 beat()};

/* ---------- passcode: four digits, kept as a salted hash ---------- */
async function hashPin(pin,salt){
 try{const e=new TextEncoder(),k=await crypto.subtle.importKey('raw',e.encode(pin),'PBKDF2',false,['deriveBits']);const b=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:e.encode(salt),iterations:100000},k,256);return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
 catch{throw Error("This browser can't check a passcode")}}
const waits=[30,60,300,900];
async function tryPin(pin){
 if(Date.now()<Sys.until)return false;const p=S.set.pin;if(!p)return true;
 if(await hashPin(pin,p.s)===p.h){Sys.miss=0;Sys.until=0;keepSys();return true}
 Sys.miss++;if(Sys.miss>=5)Sys.until=Date.now()+waits[Math.min(3,Sys.miss-5)]*1000;keepSys();return false}
let myPin=S.set.pin?.h||'';
async function savePin(pin){const s=uid()+uid(),h=await hashPin(pin,s);myPin=h;setting({pin:{s,h}})}
// keypad(where, title, use(pin) -> message or nothing when it is finished, cancel)
let padKey=null;
function keypad(box,title,use,cancel,forgot){
 let v='',busy=false,t=0;
 box.innerHTML=`<div class="padbox"><p role="status"></p><div class="dots">${'<i></i>'.repeat(4)}</div><div class="nums">${[1,2,3,4,5,6,7,8,9,'Cancel',0,'Delete'].map(k=>`<button class="${isNaN(k)?'wd':''}" data-n="${k}">${k}</button>`).join('')}</div><button class="forgot" hidden>Forgot it?</button></div>`;
 const p=$('p',box),f=$('.forgot',box);let say=title;
 const show=()=>{const w=Math.ceil((Sys.until-Date.now())/1000);p.textContent=w>0?'Wait '+hms(w):say;$$('.dots i',box).forEach((d,i)=>d.classList.toggle('on',i<v.length));$$('[data-n]',box).forEach(b=>b.disabled=w>0&&b.dataset.n!=='Cancel');f.hidden=!forgot||Sys.miss<5};
 const stop=()=>{clearInterval(t);if(padKey===press)padKey=null};
 const press=async k=>{if(k==='Cancel'){stop();return cancel()}if(busy||Date.now()<Sys.until)return;if(k==='Delete')v=v.slice(0,-1);else if(v.length<4)v+=k;show();if(v.length<4)return;
  busy=true;await new Promise(r=>setTimeout(r,120));let m;try{m=await use(v)}catch(e){m=e.message}if(!p.isConnected||m===undefined){stop();return}busy=false;v='';say=m||title;if(m){$('.dots',box).classList.remove('no');void box.offsetWidth;$('.dots',box).classList.add('no')}show()};
 $('.nums',box).onclick=e=>{const b=e.target.closest('button');if(b&&!b.disabled)press(b.dataset.n)};f.onclick=()=>forgot?.();
 padKey=press;t=setInterval(()=>{if(!p.isConnected)return stop();show()},500);show();
}
addEventListener('keydown',e=>{if(!padKey||$('#dlg')||$('#ring'))return;const k=/^\d$/.test(e.key)?e.key:e.key==='Backspace'?'Delete':e.key==='Escape'?'Cancel':null;if(k){e.preventDefault();e.stopImmediatePropagation();padKey(k)}},true);
// Settings > Passcode: 'set', 'change' or 'off'
function pinSheet(what){
 const d=document.createElement('div');d.id='pinsheet';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label','Passcode');osEl.append(d);hush();
 const end=()=>{d.remove();hush()};let first='';
 const again=()=>keypad(d,'Type them again',async v=>{if(v!==first){first='';fresh('They were different. Choose 4 digits');return ''}await savePin(v);end();toast('Passcode is on')},end);
 const fresh=t=>keypad(d,t||'Choose 4 digits',v=>{first=v;setTimeout(again);return ''},end);
 if(what==='set')return fresh();
 keypad(d,'Type your passcode',async v=>{if(!await tryPin(v))return 'Wrong passcode';if(what==='off'){myPin='';setting({pin:null});end();toast('Passcode is off');return}setTimeout(fresh);return ''},end);
}

/* ---------- lock screen ---------- */
const shut=()=>!!$('#lock');
const idleMin=()=>S.set.idle??5;
let lastTouch=Date.now();const touched=()=>lastTouch=Date.now();
for(const e of['pointerdown','keydown','input'])addEventListener(e,()=>{touched();if(ac?.state==='suspended')ac.resume().catch(()=>{})},true);
addEventListener('pointerdown',()=>audio(),{once:true,capture:true});
addEventListener('pointerdown',e=>{if(!e.target.closest?.('#isle'))closeIsle()},true);
// nothing behind the lock, a ring or the passcode sheet can be reached
function hush(){const l=$('#lock'),r=$('#ring'),p=$('#pinsheet');for(const e of osEl.children){if(e===r||e.id==='boot')continue;if(e.id==='dlg'){e.inert=!!r;if(!r&&document.activeElement===document.body)$('button',e)?.focus();continue}e.inert=!!r||(l?e!==l&&e!==isle:p?e!==p&&e!==isle:false)}if(!r&&!l&&!p)chrome()}
function lock(){
 if(shut())return;closeQuick();closeTorch();$('#pinsheet')?.remove();$('#dlg .btn')?.click();$('#sheet')?.remove();$('#toast')?.remove();document.activeElement?.blur?.();
 const d=document.createElement('section');d.id='lock';d.setAttribute('aria-label','Lock screen');osEl.append(d);face();hush();chrome();
}
function face(){const d=$('#lock');if(!d)return;d.innerHTML='<div class="pin-b"><b></b><span></span><em></em><button class="slide" aria-label="Slide to open"><span>Slide to open</span><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></i></button></div>';slideOpen($('.slide',d),()=>S.set.pin?askPin():unlock());lockTime()}
// A tap does nothing but show the way. Enter, and the click of a screen reader, still open it.
function slideOpen(s,done){
 const k=$('i',s);let x0=null,x=0;const end=()=>s.clientWidth-k.offsetWidth-8,put=v=>{x=v;s.style.setProperty('--x',v+'px');s.style.setProperty('--o',Math.max(0,1-v/end()*1.6))};
 s.onpointerdown=e=>{s.classList.remove('hint');const r=k.getBoundingClientRect();if(e.clientX>r.right+14){void s.offsetWidth;s.classList.add('hint');return}x0=e.clientX;s.setPointerCapture(e.pointerId);s.classList.add('held')};
 s.onpointermove=e=>{if(x0!==null)put(Math.max(0,Math.min(end(),e.clientX-x0)))};
 s.onpointerup=s.onpointercancel=e=>{if(x0===null)return;x0=null;s.classList.remove('held');if(e.type==='pointerup'&&x>=end()*.85)return done();if(x<4)s.classList.add('hint');put(0)};
 s.onclick=e=>{if(e.detail===0)done()};
}
function lockTime(){const b=$('#lock .pin-b b');if(!b)return;const d=new Date(),a=S.set.alarm,put=(q,t)=>{const e=$('#lock '+q);if(e.textContent!==t)e.textContent=t};put('b',hm(d.getHours(),d.getMinutes()));put('span',d.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'}));put('em',a?.on?'Alarm '+hm(a.h,a.m):'')}
function askPin(){keypad($('#lock'),'Type your passcode',async v=>{if(!await tryPin(v))return 'Wrong passcode';unlock()},face,async()=>{
 if(await dialog({title:'Erase everything?',text:'openOS can’t show you the passcode. Erasing deletes every note, picture, app and setting, and then it opens without one. It cannot be undone.',ok:'Erase',bad:true})){wipeAll();unlock()}})}
function unlock(){$('#lock')?.remove();padKey=null;touched();hush();drawIsle()}
function wipeAll(){for(const i in S.files)S.gone[i]=1;S.files={};S.dirty={};S.set={t:0};myPin='';Sys={tm:{end:0,left:0,total:0},sw:{run:0,acc:0},snooze:0,done:'',seen:0,miss:0,until:0};keepSys();setting({});[...wins.keys()].forEach(closeApp);emit('fs')}
// a passcode that arrives from another device counts at once
bus.addEventListener('set',()=>{const h=S.set.pin?.h||'';if(h!==myPin){myPin=h;if(h)lock()}lockTime();drawIsle()});
function idle(){const m=idleMin();if(m&&!shut()&&!rings.length&&Date.now()-lastTouch>m*6e4)lock()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){idle();beat()}});
function beat(){checkTimes();ringBeat();drawIsle();lockTime()}
setInterval(()=>{beat();idle()},250);
