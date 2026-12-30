// Shortcuts: swipe down from the top, or tap the top right corner. Everything in here does something.
const QI={bell:'<path d="M13 33V22a11 11 0 0 1 22 0v11l3 3H10zM20 41h8"/>',sun:'<circle cx="24" cy="24" r="7"/><path d="M24 7v4M24 37v4M7 24h4M37 24h4M12 12l3 3M33 33l3 3M36 12l-3 3M15 33l-3 3"/>',moon:'<path d="M39 28A16 16 0 1 1 20 9a13 13 0 0 0 19 19z"/>',sound:'<path d="M9 19v10h6l9 8V11l-9 8zM30 19a7 7 0 0 1 0 10M34 14a14 14 0 0 1 0 20"/>',torch:'<path d="M16 7h16v7l-4 6v21h-8V20l-4-6zM16 14h16M24 26v4"/>',lock:'<rect x="12" y="21" width="24" height="20" rx="4"/><path d="M17 21v-5a7 7 0 0 1 14 0v5"/>',timer:'<circle cx="24" cy="27" r="14"/><path d="M24 27l5-6M20 7h8"/>'};
let closeQuick,openQuick,closeTorch;
{
 const svg=i=>`<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${i}</svg>`;
 const dimEl=document.createElement('div');dimEl.id='dim';osEl.append(dimEl);
 const bright=()=>Sys.bright??100,loud=()=>Sys.vol??50,setDim=()=>dimEl.style.opacity=(100-bright())*.0075;setDim();
 const isDark=()=>{const l=S.set.look||'auto';return l==='auto'?(document.documentElement.dataset.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'))==='dark':l==='dark'};
 let q=null,tick_=0,light=null,busy=0,tap=null; // busy: the finger that opened the panel is still down, or only just lifted
 closeQuick=()=>{if(!q)return;const had=q.contains(document.activeElement);q.remove();q=null;clearInterval(tick_);osEl.classList.remove('quick');if(had)$('#b-quick').focus({preventScroll:true})};
 closeTorch=()=>{if(!light)return;light.remove();light=null;setDim()};
 const torch=()=>{light=document.createElement('button');light.id='torch';light.textContent='Tap to turn off';dimEl.style.opacity=0;light.onclick=closeTorch;osEl.append(light);light.focus({preventScroll:true})};
 const T={dark:['Dark',QI.moon,isDark,()=>setting({look:isDark()?'light':'dark'})],sound:['Sound',QI.sound,()=>!S.set.mute,()=>{setting({mute:!S.set.mute});blip()}],torch:['Flashlight',QI.torch,null,()=>{closeQuick();torch()}],lock:['Lock',QI.lock,null,()=>{closeQuick();lock()}]};
 for(const k of['calc','chess','notes','settings'])T[k]=[APPS[k].n,APPS[k].i,null,()=>{closeQuick();openApp(k)}];
 const paint=()=>{if(!q)return;const t=Sys.tm,on=t.end||t.left,a=S.set.alarm,put=(k,s,p)=>{const b=$(`[data-q="${k}"]`,q),m=$('small',b);if(m.textContent!==s)m.textContent=s;b.setAttribute('aria-pressed',p)};
  put('timer',on?hms(timerLeft())+(t.end?'':' paused'):'Start 5 min',!!on);put('alarm',a?.on?hm(a.h,a.m):a?hm(a.h,a.m)+', off':'Set one',!!a?.on);
  for(const k of['dark','sound'])$(`[data-q="${k}"]`,q).setAttribute('aria-pressed',T[k][2]());
  for(const[k,v]of[['bright',bright()],['vol',loud()]]){const s=$(`[data-v="${k}"]`,q);s.style.setProperty('--v',v+'%');s.setAttribute('aria-valuenow',v)}};
 const set=(k,v)=>{Sys[k]=Math.round(Math.max(k==='bright'?10:0,Math.min(100,v)));keepSys();setDim();paint()};
 openQuick=()=>{if(q||light||shut()||$('#ring')||$('#pinsheet')||$('#dlg')||$('#sheet'))return;closeIsle();document.activeElement?.blur?.();
  q=document.createElement('section');q.id='quick';q.setAttribute('role','dialog');q.setAttribute('aria-label','Shortcuts');
  const wide=(k,n,i)=>`<button class="qw" data-q="${k}">${svg(i)}<span><b>${n}</b><small></small></span></button>`,slide=(k,n,i)=>`<div class="qs" data-v="${k}" role="slider" tabindex="0" aria-label="${n}" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100"><i></i>${svg(i)}</div>`;
  q.innerHTML=`<div class="qg">${wide('timer','Timer',QI.timer)}${slide('bright','Brightness',QI.sun)}${slide('vol','Volume',QI.sound)}${wide('alarm','Alarm',QI.bell)}${Object.entries(T).map(([k,t])=>`<button class="qb" data-q="${k}"${t[2]?' aria-pressed="false"':''}><i>${svg(t[1])}</i>${t[0]}</button>`).join('')}</div>`;
  q.onclick=e=>{if(performance.now()<busy||tap?.moved)return;const b=e.target.closest('[data-q]');if(!b){if(!e.target.closest('.qs'))closeQuick();return}const k=b.dataset.q;audio();
   if(k==='timer'){if(Sys.tm.end||Sys.tm.left){closeQuick();openApp('clock','Timer')}else startTimer(300)}
   else if(k==='alarm'){const a=S.set.alarm;if(a?.on)alarmOff();else if(a)setAlarm(a.h,a.m);else{closeQuick();openApp('clock','Alarm')}}
   else T[k][3]();paint()};
  for(const s of $$('.qs',q)){const k=s.dataset.v,at=e=>{const r=s.getBoundingClientRect();set(k,(r.bottom-e.clientY)/r.height*100)};let on=false;
   s.onpointerdown=e=>{on=true;s.setPointerCapture(e.pointerId);at(e)};s.onpointermove=e=>{if(on)at(e)};s.onpointerup=s.onpointercancel=()=>{if(on&&k==='vol')blip();on=false};
   s.onkeydown=e=>{const d={ArrowUp:10,ArrowRight:10,ArrowDown:-10,ArrowLeft:-10}[e.key];if(d){e.preventDefault();set(k,(k==='vol'?loud():bright())+d)}}}
  let y0=null;tap=null;q.addEventListener('pointerdown',e=>{if(!e.isPrimary)return;tap={x:e.clientX,y:e.clientY,moved:false};y0=e.target.closest('.qs')?null:e.clientY});q.addEventListener('pointerup',e=>{if(e.isPrimary&&y0!==null&&y0-e.clientY>50)closeQuick()});
  q.addEventListener('pointermove',e=>{if(tap&&e.isPrimary&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>16)tap.moved=true});q.addEventListener('pointercancel',()=>{if(tap)tap.moved=true});q.addEventListener('keydown',()=>{tap=null},true);
  osEl.append(q);osEl.classList.add('quick');paint();tick_=setInterval(paint,300)};
 bus.addEventListener('set',()=>{setDim();paint()});
 $('#b-quick').onclick=()=>q?closeQuick():openQuick();
 let from=null;osEl.addEventListener('pointerdown',e=>{from=!q&&e.clientY-osEl.getBoundingClientRect().top<34?e.clientY:null},true);
 addEventListener('pointermove',e=>{if(from!==null&&e.clientY-from>36){from=null;openQuick();busy=Infinity}},true);
 // keep the browser from scrolling or cancelling a swipe that starts at the top
 osEl.addEventListener('touchmove',e=>{if((from!==null||busy===Infinity)&&e.cancelable)e.preventDefault()},{passive:false});
 for(const e of['pointerup','pointercancel'])addEventListener(e,()=>{from=null;if(busy===Infinity)busy=performance.now()+250},true);
 addEventListener('keydown',e=>{if(e.key!=='Escape'||!(light||q))return;e.stopPropagation();light?closeTorch():closeQuick()},true);
}
