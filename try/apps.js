// Everyday apps. An app is {n:name, i:icon svg, open(w,arg) -> {arg,key,close}}
const onFs=(w,fn,ev='fs')=>{const f=()=>w.el.isConnected?fn():bus.removeEventListener(ev,f);bus.addEventListener(ev,f)};
const when=t=>{if(!t)return 'Built in';const d=new Date(t);return d.toDateString()===new Date().toDateString()?'Today, '+d.getHours()+':'+pad(d.getMinutes()):d.toLocaleDateString(undefined,{day:'numeric',month:'short'})};

APPS.notes={n:'Notes',i:'<path d="M13 7h15l8 8v26H13zM28 7v8h8M19 24h11M19 31h11"/>',
 open(w,arg){
  let cur=null;
  const list=()=>{cur=null;const l=FS.all('note');w.body.innerHTML=`<div class="tools"><button class="btn go" id="note-new">New note</button></div><div class="pad">${l.map(f=>`<button class="item" data-id="${esc(f.id)}"><span><b>${esc(f.name)}</b><small>${esc((f.body.split('\n').slice(1).join(' ').trim()||'No more text').slice(0,80))}</small></span><small>${when(f.t)}</small></button>`).join('')||'<p class="empty">No notes yet. Tap New note to write one.</p>'}</div>`;
   $('#note-new',w.body).onclick=()=>edit(null);$$('.item',w.body).forEach(b=>b.onclick=()=>edit(b.dataset.id))};
  const edit=id=>{const f=id&&FS.get(id);cur=f?f.id:'new';
   w.body.innerHTML='<div class="tools"><button class="btn" id="note-back">All notes</button><button class="btn" id="note-copy">Copy</button><button class="btn bad" id="note-del">Delete</button></div><textarea id="note-body" aria-label="Note text" placeholder="Start writing"></textarea>';
   const t=$('#note-body',w.body);t.value=f?f.body:'';t.scrollTop=0;if(!f)t.focus();
   t.oninput=()=>{if(cur==='new'&&!t.value.trim())return;const s=FS.put({...(cur!=='new'&&FS.get(cur)||{}),id:cur==='new'?undefined:cur,...(cur!=='new'&&FS.get(cur)?.kind==='file'?{}:{kind:'note',name:(t.value.trim().split('\n')[0]||'Empty note').slice(0,60)}),body:t.value});cur=s.id};
   $('#note-back',w.body).onclick=list;$('#note-del',w.body).onclick=()=>{const i=cur;list();if(i!=='new')FS.del(i)};
   $('#note-copy',w.body).onclick=()=>navigator.clipboard?.writeText(t.value).then(()=>toast('Copied'),()=>toast('Copying was blocked here'))};
  onFs(w,()=>{if(!cur)list();else if(cur!=='new'){const f=FS.get(cur),t=$('#note-body',w.body);if(!f)list();else if(t&&document.activeElement!==t&&t.value!==f.body)t.value=f.body}});
  arg?edit(arg):list();return{arg:a=>edit(a)};
 }};

APPS.calc={n:'Calculator',i:'<rect x="11" y="7" width="26" height="34" rx="4"/><path d="M17 15h14M18 25h.1M24 25h.1M30 25h.1M18 33h.1M24 33h.1M30 33h.1"/>',
 open(w){
  let s='',done=false;w.body.innerHTML=`<div class="cout" aria-live="polite"><span></span><b>0</b></div><div class="keys">${['C','(',')','÷','7','8','9','×','4','5','6','−','1','2','3','+','%','0','.','='].map(k=>`<button class="${'÷×−+'.includes(k)?'op':k==='='?'eq':''}">${k}</button>`).join('')}</div>`;
  const out=$('b',w.body),top=$('span',w.body);
  const show=()=>{out.textContent=s||'0';out.scrollLeft=1e5;let p='';if(!done&&/\d.*[÷×−+%^(]/.test(s))try{p='= '+calc(s)}catch{}if(!done)top.textContent=p};
  const press=k=>{
   if(k==='C')s='',done=false;
   else if(k==='del')s=done?'':s.slice(0,-1),done=false;
   else if(k==='='){if(!s)return;try{const v=String(calc(s)).replace('-','−');top.textContent=s+' =';s=v;done=true}catch(e){top.textContent=e.message;return}}
   else{const op='÷×−+'.includes(k);if(done&&!op&&k!=='%')s='';done=false;if(op&&k!=='−'&&!s)return;if(op&&/[÷×−+]$/.test(s))s=s.slice(0,-1);if(k==='.'&&/\.\d*$/.test(s))return;s+=k}
   show()};
  $('.keys',w.body).onclick=e=>{if(e.target.tagName==='BUTTON')press(e.target.textContent)};
  const b=document.createElement('button');b.className='btn';b.textContent='Delete last';b.style.cssText='position:absolute;left:12px;top:12px';b.onclick=()=>press('del');w.body.append(b);
  return{key:e=>{const k={'/':'÷','*':'×','-':'−',Enter:'=',Backspace:'del',c:'C'}[e.key]||e.key;if(/^([\d.+()%÷×−=C]|del)$/.test(k)){e.preventDefault();press(k)}}};
 }};

/* ---------- paint: pictures are kept as strokes, so they stay small and can be reopened ---------- */
const PW=720,PH=960;
function stroke(g,s){
 const p=s.p,go=m=>{g.save();if(m){g.translate(PW,0);g.scale(-1,1)}
  g.strokeStyle=g.fillStyle=s.c;g.lineWidth=s.w;g.lineCap=g.lineJoin='round';
  if(s.k==='star'){for(let i=0;i<p.length;i+=2){g.beginPath();for(let j=0;j<10;j++){const a=j*Math.PI/5+p[i]*.02,r=(j%2?.45:1)*(s.w+14);g.lineTo(p[i]+Math.sin(a)*r,p[i+1]-Math.cos(a)*r)}g.closePath();g.fill();g.lineWidth=8;g.stroke()}}
  else{g.beginPath();g.moveTo(p[0],p[1]);if(p.length<4)g.lineTo(p[0]+.1,p[1]);for(let i=2;i<p.length-2;i+=2)g.quadraticCurveTo(p[i],p[i+1],(p[i]+p[i+2])/2,(p[i+1]+p[i+3])/2);if(p.length>3)g.lineTo(p[p.length-2],p[p.length-1]);g.stroke()}
  g.restore()};go();if(s.m)go(1);
}
const strokes=f=>{try{return JSON.parse(f.body)}catch{return[]}};
window.renderPicture=(c,f,h)=>{c.height=h;c.width=h*PW/PH;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.scale(h/PH,h/PH);strokes(f).forEach(s=>stroke(g,s))};
APPS.paint={n:'Paint',i:'<path d="M40 8L22 27l-3 11 11-4z" /><path d="M22 27l8 7M8 40h7"/>',
 open(w,arg){
  let id,name,list=[],redo=[],c='#111111',sz=12,k='brush',mir=false,live=null;
  const cols=['#111111','#8c8c8c','#e5341d','#f5a623','#f7d84a','#2f9e5b','#2f6fe0','#8a4fd0','#ffffff'];
  w.body.innerHTML=`<div class="tools">${cols.map(x=>`<button class="sw" data-c="${x}" aria-label="Colour ${x}" style="background:${x}"></button>`).join('')}<input type="color" id="paint-any" value="#e25584" aria-label="Any colour"></div>
  <div class="tools"><button class="btn" data-k="brush">Brush</button><button class="btn" data-k="star">Stars</button><button class="btn" data-mir>Mirror</button><input type="range" id="paint-size" min="3" max="70" value="12" aria-label="Brush size" style="width:110px"></div>
  <div class="stage"><canvas width="${PW}" height="${PH}" aria-label="Drawing area"></canvas></div>
  <div class="tools" style="border:0;border-top:1px solid var(--line)"><button class="btn" data-undo>Undo</button><button class="btn" data-redo>Redo</button><button class="btn" data-new>New</button><button class="btn" data-all>My pictures</button></div>`;
  const cv=$('canvas',w.body),g=cv.getContext('2d'),B=s=>$(`[data-${s}]`,w.body);
  const draw=()=>{g.fillStyle='#fff';g.fillRect(0,0,PW,PH);list.forEach(s=>stroke(g,s));ui()};
  const ui=()=>{$$('.sw',w.body).forEach(b=>b.setAttribute('aria-pressed',b.dataset.c===c));$$('[data-k]',w.body).forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===k));B('mir').setAttribute('aria-pressed',mir);B('undo').disabled=!list.length;B('redo').disabled=!redo.length};
  const save=()=>{const f=FS.put({id,kind:'picture',name,body:JSON.stringify(list)});id=f.id};
  const load=i=>{const f=i&&FS.get(i);id=f?.id;name=f?.name||'Picture '+(FS.all('picture').length+1);list=f?strokes(f):[];redo=[];draw()};
  const r=new ResizeObserver(()=>{const b=cv.parentElement,h=Math.min(b.clientHeight-16,(b.clientWidth-16)*PH/PW);if(h>0){cv.style.height=h+'px';cv.style.width=h*PW/PH+'px'}});r.observe(cv.parentElement);
  const at=e=>{const b=cv.getBoundingClientRect();return[Math.round((e.clientX-b.left)/b.width*PW),Math.round((e.clientY-b.top)/b.height*PH)]};
  cv.onpointerdown=e=>{if(live)return;cv.setPointerCapture(e.pointerId);live={k,c,w:sz,m:mir?1:0,p:at(e),id:e.pointerId};stroke(g,live)};
  cv.onpointermove=e=>{if(!live||e.pointerId!==live.id)return;for(const q of e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e]){const a=at(q),p=live.p,d=Math.hypot(a[0]-p[p.length-2],a[1]-p[p.length-1]);if(d<(live.k==='star'?live.w*2+40:5))continue;p.push(...a);
    if(live.k==='star')stroke(g,{...live,p:a});else stroke(g,{...live,p:p.slice(-6)})}};
  cv.onpointerup=cv.onpointercancel=e=>{if(!live||e.pointerId!==live.id)return;delete live.id;list.push(live);live=null;redo=[];draw();save()};
  w.body.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
   if(d.c)c=d.c;else if(d.k)k=d.k;else if('mir' in d)mir=!mir;
   else if('undo' in d){redo.push(list.pop());draw();save()}else if('redo' in d){list.push(redo.pop());draw();save()}
   else if('new' in d){load();toast('New picture. The last one is in Files.')}else if('all' in d)openApp('files','picture');ui()};
  $('#paint-any',w.body).oninput=e=>{c=e.target.value;ui()};$('#paint-size',w.body).oninput=e=>sz=+e.target.value;
  load(arg);return{arg:load,key:e=>{if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();const b=B(e.shiftKey?'redo':'undo');if(!b.disabled)b.click()}}};
 }};

APPS.files={n:'Files',i:'<path d="M7 12h12l4 5h18v22H7z"/>',
 open(w,arg){
  let tab=arg||'';
  const draw=()=>{const l=FS.all(tab).filter(f=>f.kind!=="dir"),b=new Blob([JSON.stringify(S.files)]).size;
   w.body.innerHTML=`<div class="tools">${[['','All'],['note','Notes'],['picture','Pictures'],['file','Other']].map(t=>`<button class="btn" data-t="${t[0]}" aria-pressed="${tab===t[0]}">${t[1]}</button>`).join('')}</div><div class="pad">${l.map(f=>`<div class="item"><button class="main row" data-o="${esc(f.id)}" style="flex-wrap:nowrap;gap:12px;min-height:44px"><span class="th" style="flex:none;width:42px;height:46px;display:grid;place-items:center"></span><span style="flex:1"><b>${esc(f.name)}</b><small>${f.path?esc(f.path)+', ':''}${when(f.t)}</small></span></button>${f.kind==='picture'?`<button class="btn" data-r="${esc(f.id)}">Rename</button>`:''}<button class="btn bad" data-d="${esc(f.id)}">Delete</button></div>`).join('')||'<p class="empty">Nothing here yet. Notes and drawings appear as you make them.</p>'}<p><small>${l.length} ${l.length===1?'file':'files'} shown, ${(b/1024).toFixed(1)} KB used in total.</small></p></div>`;
   $$('.th',w.body).forEach((t,i)=>{const f=l[i];if(f.kind==='picture'){const c=document.createElement('canvas');renderPicture(c,f,92);c.style.cssText='height:46px;border-radius:5px;box-shadow:0 0 0 1px var(--line)';t.append(c)}else t.innerHTML=pebble(APPS.notes,'s')})};
  w.body.onclick=async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if('t' in d){tab=d.t;draw()}else if(d.o)openApp(FS.get(d.o).kind==='picture'?'paint':'notes',d.o);else if(d.d)FS.del(d.d);else if(d.r){const f=FS.get(d.r),n=await dialog({title:'Rename picture',value:f.name,ok:'Rename'});if(n)FS.put({...FS.get(d.r),name:n})}};
  onFs(w,draw);draw();return{arg:a=>{tab=a;draw()}};
 }};

/* ---------- clock: the timer belongs to the system, so it rings with the app closed ---------- */
APPS.clock={n:'Clock',i:'<circle cx="24" cy="24" r="17"/><path d="M24 14v10l7 4"/>',
 open(w,arg){
  let tab=arg||'Clock';
  const Z=[['Los Angeles','America/Los_Angeles'],['New York','America/New_York'],['London','Europe/London'],['Dubai','Asia/Dubai'],['Tokyo','Asia/Tokyo'],['Sydney','Australia/Sydney']];
  const draw=()=>{const bt=(i,t,c='')=>`<button class="btn ${c}" id="${i}">${t}</button>`;
   w.body.innerHTML=`<div class="tools">${['Clock','Alarm','Timer','Stopwatch'].map(t=>`<button class="btn" data-t="${t}" aria-pressed="${t===tab}">${t}</button>`).join('')}</div><div class="pad">${tab==='Clock'?`<svg id="face" viewBox="-100 -100 200 200" style="display:block;width:min(62%,230px);margin:4px auto 14px"><circle r="95" fill="none" stroke="var(--line)" stroke-width="2"/>${[...Array(12)].map((_,i)=>`<path d="M0-86V${i%3?-80:-74}" transform="rotate(${i*30})" stroke="${i%3?'var(--mid)':'var(--ink)'}" stroke-width="2" stroke-linecap="round"/>`).join('')}<path id="hh" d="M0 8V-42" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/><path id="mm" d="M0 8V-64" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/><path id="ss" d="M0 16V-68" stroke="var(--red)" stroke-width="1.500"/><circle r="4" fill="var(--red)"/></svg>${Z.map(z=>`<div class="item"><span><b>${z[0]}</b></span><b data-z="${z[1]}"></b></div>`).join('')}`:
   tab==='Alarm'?`<input type="time" id="al-t" class="big" aria-label="Alarm time" value="${hm(S.set.alarm?.h??7,S.set.alarm?.m??0)}"><p id="al-s" style="text-align:center;margin:0 0 16px;color:var(--mid)"></p><div class="row" style="justify-content:center">${bt('al-go','Turn on','go')}</div><p style="margin:24px auto 0;max-width:36ch;text-align:center"><small>It rings every day while openOS is open on your screen. A web page can’t ring after you close it.</small></p>`:
   tab==='Timer'?`<div class="big" id="tm"></div><div id="tbar"><i></i></div><div class="row" style="justify-content:center;margin-bottom:20px">${bt('t-go','Pause','go')}${bt('t-1','+1 min')}${bt('t-x','Cancel')}</div><h3>Start a timer</h3><div class="row">${[10,30,45].map(s=>`<button class="btn" data-m="${s}">${s} sec</button>`).join('')}${[1,3,5,10,15,25,60].map(m=>`<button class="btn" data-m="${m*60}">${m} min</button>`).join('')}</div><h3>Choose your own</h3><form class="row tset"><label><input type="text" inputmode="numeric" id="t-min" placeholder="0" maxlength="4" autocomplete="off">min</label><label><input type="text" inputmode="numeric" id="t-sec" placeholder="0" maxlength="4" autocomplete="off">sec</label><button class="btn go">Start</button></form>`:
   `<div class="big" id="sw"></div><div class="row" style="justify-content:center">${bt('s-go','Start','go')}${bt('s-x','Reset')}</div>`}</div>`;
   $$('[data-t]',w.body).forEach(b=>b.onclick=()=>{tab=b.dataset.t;draw()});$$('[data-m]',w.body).forEach(b=>b.onclick=()=>{audio();startTimer(+b.dataset.m)});
   const f=$('form',w.body);if(f){f.onsubmit=e=>{e.preventDefault();const I=$$('input',f),[m,s]=I.map(i=>+(i.value.trim().replace(',','.')||0)),t=Math.round(m*60+s);if(m>=0&&s>=0&&t>=1&&t<=86400){audio();startTimer(t);I.forEach(i=>{i.value='';i.blur()})}else toast(t>86400?'The longest timer is 24 hours':'Type how many minutes or seconds')};
    $('#t-go',w.body).onclick=pauseTimer;$('#t-1',w.body).onclick=addMinute;$('#t-x',w.body).onclick=stopTimer}
   if(tab==='Alarm'){const t=$('#al-t',w.body),rd=()=>t.value.split(':').map(Number);t.onchange=()=>{if(S.set.alarm?.on&&t.value)setAlarm(...rd())};$('#al-go',w.body).onclick=()=>{audio();if(S.set.alarm?.on)alarmOff();else if(t.value)setAlarm(...rd());else toast('Choose a time first')}}
   if(tab==='Stopwatch'){$('#s-go',w.body).onclick=swGo;$('#s-x',w.body).onclick=swReset}
  };
  const put=(q,t)=>{const e=$(q,w.body);if(e&&e.textContent!==t)e.textContent=t};
  loop(w,()=>{const d=new Date();
   if(tab==='Clock'){const s=d.getSeconds(),m=d.getMinutes()+s/60;for(const[i,a]of[['#ss',s*6],['#mm',m*6],['#hh',(d.getHours()%12+m/60)*30]])$(i,w.body)?.setAttribute('transform',`rotate(${a})`);$$('[data-z]',w.body).forEach(b=>{const t=d.toLocaleTimeString(undefined,{timeZone:b.dataset.z,hour:'numeric',minute:'2-digit'});if(b.textContent!==t)b.textContent=t})}
   else if(tab==='Timer'){const T=Sys.tm,on=T.end||T.left;put('#tm',hms(timerLeft()));put('#t-go',T.end||!T.left?'Pause':'Resume');for(const q of['#t-go','#t-1','#t-x'])$(q,w.body).disabled=!on;$('#tbar i',w.body).style.width=(on&&T.total?timerLeft()/T.total*100:0)+'%'}
   else if(tab==='Alarm'){const a=S.set.alarm,n=nextAlarm(),m=Math.ceil((n-Date.now())/6e4);put('#al-go',a?.on?'Turn off':'Turn on');put('#al-s',a?.on?`Rings in ${m>=60?(m/60|0)+' h ':''}${m%60} min`:'The alarm is off')}
   else{const x=swTime();put('#sw',`${pad(x/60000|0)}:${pad((x/1000|0)%60)}.${x/100%10|0}`);put('#s-go',Sys.sw.run?'Stop':'Start')}});
  draw();return{arg:t=>{tab=t;draw()}};
 }};

APPS.settings={n:'Settings',i:'<path d="M7 16h20M35 16h6M7 32h6M21 32h20"/><circle cx="31" cy="16" r="4"/><circle cx="17" cy="32" r="4"/>',
 open(w){
  const draw=()=>{const look=S.set.look||'auto',pics=FS.all('picture');
   w.body.innerHTML=`<div class="pad"><h3>Your name</h3><form class="row" style="flex-wrap:nowrap"><input type="text" id="set-name" maxlength="20" aria-label="Your name" placeholder="Shown on the home screen" value="${esc(S.set.name||'')}"><button class="btn go">Save</button></form>
   <h3>Theme</h3><div class="row">${[['auto','Same as phone'],['light','Light'],['dark','Dark']].map(o=>`<button class="btn" data-s="${o[0]}" aria-pressed="${o[0]===look}">${o[1]}</button>`).join('')}</div>
   <h3>Your picture as wallpaper</h3>${pics.length?`<div class="row" style="flex-wrap:nowrap;overflow-x:auto;padding:4px">${pics.map(p=>`<button data-w="${esc(p.id)}" aria-label="${esc(p.name)}" style="flex:none;border-radius:10px;overflow:hidden;${p.id===S.set.wall?'box-shadow:0 0 0 4px var(--red)':'box-shadow:0 0 0 1px var(--line)'}"></button>`).join('')}</div>`:'<button class="btn" data-paint>Draw one in Paint</button>'}${S.set.wall?'<button class="btn" data-plain style="margin-top:10px">Use plain background</button>':''}
   <h3>Lock screen after</h3><div class="row">${[[1,'1 min'],[5,'5 min'],[15,'15 min'],[0,'Never']].map(o=>`<button class="btn" data-idle="${o[0]}" aria-pressed="${o[0]===idleMin()}">${o[1]}</button>`).join('')}</div>
   <h3>Passcode</h3><div class="row">${S.set.pin?'<button class="btn" data-pin="change">Change passcode</button><button class="btn" data-pin="off">Turn off</button>':'<button class="btn" data-pin="set">Turn on passcode</button>'}</div><p style="margin:8px 0 0"><small>It stops people tapping around in openOS. It does not encrypt your notes.</small></p>
   <h3>Sound</h3><button class="btn" data-mute aria-pressed="${!S.set.mute}">${S.set.mute?'Sound is off':'Sound is on'}</button><p style="margin:8px 0 0"><small>Timers and alarms ring either way.</small></p>
   <h3>Your data</h3><p style="margin:0 0 10px">${col?'Notes and pictures save to your account, so they follow you to other devices. Only you can see them.':'Notes and pictures are saved on this device.'}</p><button class="btn bad" data-wipe>Erase everything</button>
   <h3>About</h3><p style="margin:0">openOS 1.2. ${Object.keys(APPS).length} apps.</p></div>`;
   $$('[data-w]',w.body).forEach((b,i)=>{const c=document.createElement('canvas');renderPicture(c,pics[i],220);c.style.cssText='height:110px';b.append(c)});
   $('form',w.body).onsubmit=e=>{e.preventDefault();$('#set-name',w.body).blur();setting({name:$('#set-name',w.body).value.trim()});toast('Saved')}};
  w.body.onclick=async e=>{const d=e.target.closest('button')?.dataset;if(!d)return;
   if(d.s)setting({look:d.s});else if(d.idle)setting({idle:+d.idle});else if(d.pin)pinSheet(d.pin);else if('plain' in d)setting({wall:''});else if(d.w)setting({wall:d.w});else if('mute' in d)setting({mute:!S.set.mute});else if('paint' in d)openApp('paint');
   else if('wipe' in d&&await dialog({title:'Erase everything?',text:'This deletes every note, picture, app and setting. It cannot be undone.',ok:'Erase',bad:true})){wipeAll();toast('Everything is erased')}};
  const soft=()=>{if(document.activeElement?.id!=='set-name')draw()};onFs(w,soft,'set');onFs(w,soft);draw();return{};
 }};
