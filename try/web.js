// Browser, App Store, and the small apps that come from it. A store app is one text file of Terminal commands.

/* ---------- small apps: big words, small words, buttons and a question ---------- */
const needApp=sh=>{if(!sh.ui.app)throw Error('this draws an app screen. Save it in /home/apps/tea.app, then: open tea');return sh.ui.app};
Object.assign(CMD,{
 big:['in an app: show big words',function(a){needApp(this).big(a.join(' '))}],
 text:['in an app: show small words under them',function(a){needApp(this).text(a.join(' ').replace(/\\n/g,'\n'))}],
 title:['in an app: change the name at the top',function(a){needApp(this).title(a.join(' '))}],
 pick:['in an app: show buttons and wait. k=$(pick Yes No)',function(a,io){need(a,'pick YES NO');return needApp(this).wait(this,a.slice(0,9)).then(v=>{io.out(v+'\n');return 0})}],
 ask:['in an app: ask for words and wait. n=$(ask "How many?")',function(a,io){return needApp(this).wait(this,null,a.join(' ')).then(v=>{io.out(v+'\n');return 0})}],
 rand:['a number by chance: rand 1 6',(a,io)=>{let[x,y]=need(a,'rand 1 6').map(Number);if(y===undefined)[x,y]=[1,x];if(isNaN(x)||isNaN(y))throw Error('rand needs numbers');if(x>y)[x,y]=[y,x];io.out(x+Math.floor(Math.random()*(y-x+1))+'\n')}],
 lock:['lock the screen',()=>{setTimeout(lock)}],
 alarm:['ring every day: alarm 7:30, or alarm 7:30 pm. alarm off cancels',(a,io)=>{
  if(a[0]==='off'){alarmOff();io.out('The alarm is off\n');return}
  if(a.length){const m=/^(\d{1,2})[:.](\d\d)\s*(am|pm)?$/i.exec(a.join(' '));let h=m&&+m[1];if(m?.[3]){if(h<1||h>12)h=99;else h=h%12+(/pm/i.test(m[3])?12:0)}if(!m||h>23||+m[2]>59)throw Error('usage: alarm 7:30, or alarm off');setAlarm(h,+m[2])}
  const s=S.set.alarm;io.out(s?.on?`Rings at ${hm(s.h,s.m)} every day while openOS is open\n`:'The alarm is off\n')}],
 web:['search, or open a page: web example.com',a=>{openApp('web',a.join(' '))}]
});
for(const k of['curl','wget','ping','ssh','git'])CMD[k]=['not available: this system runs in a web page that cannot reach other sites',()=>{throw Error(k+": openOS runs inside a web page, and pages here can't reach other sites. Try: web example.com")}];
function runApp(w,path){
 const box=document.createElement('div');box.className='appv';box.innerHTML='<b></b><p aria-live="polite"></p><pre></pre><div class="act"></div>';w.body.append(box);
 const B=$('b',box),P=$('p',box),O=$('pre',box),A=$('.act',box);
 const app={
  big:s=>{B.textContent=s;const n=[...s].length;B.style.fontSize=`min(${n<=3?46:n<=6?27:n<=10?17:11}cqw,${n<=3?210:n<=6?120:n<=10?84:54}px)`},
  text:s=>{P.textContent=s;O.textContent=''},title:s=>{$('.tbar b',w.el).textContent=s},
  wait:(sh,opts,q)=>new Promise((res,rej)=>{
   const end=v=>{A.innerHTML='';sh.kill=null;res(v)};sh.kill=()=>{A.innerHTML='';sh.kill=null;rej(new Stop())};
   if(opts){A.innerHTML='';for(const o of opts){const b=document.createElement('button');b.className='btn'+(o===opts[0]?' go':'');b.textContent=o;b.onclick=()=>end(o);A.append(b)}}
   else{if(q)P.textContent=q;A.innerHTML='<form><input type="text" autocomplete="off"><button class="btn go">OK</button></form>';const i=$('input',A);i.setAttribute('aria-label',q||'Answer');$('form',A).onsubmit=e=>{e.preventDefault();end(i.value.trim())};i.focus()}})};
 const out=s=>{O.textContent=(O.textContent+s).slice(-2000)};
 const sh=new Shell({app,cols:()=>40,err:out,clear:()=>out(''),note:()=>{},python:async()=>{throw Error('python needs a file here')}});
 (async()=>{let src;try{V.mkdir('/home/apps/data',true);sh.cwd='/home/apps/data';src=V.read(path)}catch(e){return out(e.message)}
  try{await sh.run(src,{in:'',out,err:out})}catch(e){out(e.message+'\n')}
  if(box.isConnected){A.innerHTML='<button class="btn">Close</button>';$('button',A).onclick=()=>closeApp(w.id)}})();
 return{close:()=>sh.cancel()};
}
const firstLine=s=>{const m=/^#\s*([^|\n]+?)\s*(?:\|\s*(\d+))?\s*(?:\n|$)/.exec(s);return{n:(m?.[1]||'').replace(/[<>&"']/g,'').slice(0,24),v:+(m?.[2]||0)}};
const ownApps=()=>Object.values(S.files).filter(f=>f.kind==='file'&&/^\/home\/apps\/[^/]+\.app$/.test(f.path)).map(f=>({id:'app:'+f.path.slice(11,-4),path:f.path,f,...firstLine(f.body)})).sort((a,b)=>a.id<b.id?-1:1);
let ownKey='';
// Focus left the store, so a copy that came from it goes too. One that somebody wrote stays.
const dropFocus=()=>{const f=Object.values(S.files).find(f=>f.path==='/home/apps/focus.app'&&f.body.startsWith('# Focus|1\n# starts the timer, so it keeps going when you close this\n'));if(f)FS.del(f.id,true)};
function syncApps(){
 dropFocus();
 const L=ownApps(),key=JSON.stringify(L.map(a=>[a.id,a.n]));if(key===ownKey)return;ownKey=key;
 for(const k of Object.keys(APPS))if(k.startsWith('app:')&&!L.some(a=>a.id===k)){closeApp(k);delete APPS[k]}
 for(const a of L){const n=a.n||a.id.slice(4).replace(/[<>&"']/g,'');APPS[a.id]={n,i:`<text x="24" y="34" text-anchor="middle" font-size="29" font-weight="500" fill="currentColor" stroke="none">${esc([...n][0]||'?').toUpperCase()}</text>`,open:w=>runApp(w,a.path)}}
 drawHome();
}

/* ---------- home screen: pages of eight ---------- */
const ORDER=['calc','clock','notes','paint','web','store','chess','files','settings','terminal'];
function drawHome(){
 const l=[...ORDER,...Object.keys(APPS).filter(k=>k.startsWith('app:'))],g=$('#grid'),P=$('#pages'),x=g.scrollLeft,n=Math.ceil(l.length/8);
 g.innerHTML=Array.from({length:n},(_,p)=>`<div class="pg">${l.slice(p*8,p*8+8).map(id=>`<button class="app" data-app="${esc(id)}">${pebble(APPS[id])}<span>${esc(APPS[id].n)}</span></button>`).join('')}</div>`).join('');
 P.innerHTML=Array.from({length:n},(_,p)=>`<button aria-label="Page ${p+1}"><i></i></button>`).join('');g.scrollLeft=x;
 const mark=()=>{const p=Math.round(g.scrollLeft/(g.clientWidth||1));$$('button',P).forEach((b,i)=>b.setAttribute('aria-current',i===p))};
 g.onscroll=mark;$$('button',P).forEach((b,i)=>b.onclick=()=>g.scrollTo({left:i*g.clientWidth,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'}));mark();
}

/* ---------- App Store ---------- */
let shelf=null;
APPS.store={n:'App Store',i:'<path d="M10 16h28l-2 24H12zM17 20v-6a7 7 0 0 1 14 0v6"/>',
 open(w){
  let err='',busy='';
  const load=async()=>{err='';if(!shelf)w.body.innerHTML='<p class="empty">Loading the list</p>';try{const r=await fetch('apps/index.txt');if(!r.ok)throw 0;shelf=(await r.text()).split('\n').map(l=>l.trim().split('|')).filter(p=>p.length>=4&&/^[a-z0-9-]{1,20}$/.test(p[0])).map(([id,v,n,about])=>({id,v:+v,n,about}))}catch{err=shelf?'':'The list did not load. Check your connection.'}draw()};
  const draw=()=>{if(!w.el.isConnected)return;if(err){w.body.innerHTML=`<div class="empty"><p>${err}</p><button class="btn go">Try again</button></div>`;$('button',w.body).onclick=load;return}if(!shelf)return;
   const own=ownApps(),mine=own.filter(a=>!shelf.some(s=>'app:'+s.id===a.id)),y=$('.pad',w.body)?.scrollTop||0;
   const row=(id,n,about,b)=>`<div class="item">${pebble(APPS['app:'+id]||{i:`<text x="24" y="34" text-anchor="middle" font-size="29" font-weight="500" fill="currentColor" stroke="none">${esc([...n][0])}</text>`},'')}<span><b>${esc(n)}</b><small>${esc(about)}</small></span>${b}</div>`;
   w.body.innerHTML=`<div class="pad">${shelf.map(s=>{const o=own.find(a=>a.id==='app:'+s.id);return row(s.id,s.n,s.about,(o?`<button class="btn bad" data-del="${s.id}" aria-label="Delete ${esc(s.n)}">Delete</button>`:'')+(o&&o.v>=s.v?`<button class="btn" data-open="${s.id}" aria-label="Open ${esc(s.n)}">Open</button>`:`<button class="btn go" data-get="${s.id}" aria-label="${o?'Update':'Get'} ${esc(s.n)}" ${busy===s.id?'disabled':''}>${o?'Update':'Get'}</button>`))}).join('')}${mine.length?'<h3>Your own</h3>'+mine.map(a=>row(a.id.slice(4),APPS[a.id]?.n||a.n,a.path,`<button class="btn bad" data-del="${esc(a.id.slice(4))}">Delete</button><button class="btn" data-open="${esc(a.id.slice(4))}">Open</button>`)).join(''):''}<p><small>Apps are small files of Terminal commands. To write your own, save one in /home/apps with a name like tea.app.</small></p></div>`;$('.pad',w.body).scrollTop=y};
  w.body.onclick=async e=>{const d=e.target.closest('button')?.dataset;if(!d)return;
   if(d.open)openApp('app:'+d.open);
   else if(d.del){const p=`/home/apps/${d.del}.app`,n=V.get(p);if(n)FS.del(n.f.id)}
   else if(d.get){const s=shelf.find(x=>x.id===d.get);busy=s.id;draw();try{const r=await fetch(`apps/${s.id}.txt`),t=r.ok?await r.text():'';if(!/\n# end\s*$/.test(t))throw 0;V.mkdir('/home/apps',true);V.write(`/home/apps/${s.id}.app`,t);toast(s.n+' is on your home screen')}catch{islandSay(s.n+' did not download')}busy='';draw()}};
  onFs(w,draw);load();return{};
 }};

/* ---------- Browser. A page here can't show another site inside it, so results are read here and sites open outside ---------- */
const MARKS=[['Wikipedia','https://www.wikipedia.org/'],['BBC News','https://www.bbc.com/news'],['Hacker News','https://news.ycombinator.com/'],['openOS','https://openosflasher.github.io/']];
const host=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch{return ''}};
const asUrl=s=>{s=s.trim();if(/\s/.test(s)||!s)return '';if(!/^https?:\/\//i.test(s)){if(!/^[^\s/:?#]+\.[a-z]{2,}(:\d+)?([/?#].*)?$/i.test(s))return '';s='https://'+s}try{return new URL(s).href}catch{return ''}};
APPS.web={n:'Browser',i:'<circle cx="24" cy="24" r="17"/><path d="M7 24h34M24 7c6 5 8 11 8 17s-2 12-8 17c-6-5-8-11-8-17s2-12 8-17z"/>',
 open(w,arg){
  let past=[],cur=null,ctl=null;
  w.body.innerHTML='<form class="tools" style="overflow:visible"><button type="button" class="btn" id="web-back" aria-label="Back">&larr;</button><input type="text" id="web-in" inputmode="search" enterkeyhint="go" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="Search or type an address" aria-label="Search or type an address" style="flex:1"><button class="btn go" id="web-go">Go</button></form><div class="pad page"></div>';
  const P=$('.pad',w.body),I=$('#web-in',w.body);
  const out=(u,t,s)=>`<a class="item" href="${esc(u)}" target="_blank" rel="noopener noreferrer"><span><b>${esc(t)}</b><small>${esc(s)}</small></span><small aria-hidden="true">&nearr;</small></a>`;
  const ddg=q=>'https://duckduckgo.com/?q='+encodeURIComponent(q);
  const draw=()=>{$('#web-back',w.body).disabled=!cur;I.value=cur?cur.q:'';
   if(!cur){P.innerHTML=`<h3>Bookmarks</h3>${MARKS.map(m=>out(m[1],m[0],host(m[1]))).join('')}<p><small>Search results show here as text. Sites open in your phone’s own browser, because this page can’t show another site inside it.</small></p>`;return}
   if(cur.u){P.innerHTML=`<h2>${esc(host(cur.u))}</h2>${out(cur.u,'Open this site',cur.u)}<p><small>It opens in your phone’s own browser.</small></p><button class="btn" id="web-about">Search about it here</button>`;$('#web-about',P).onclick=()=>go(host(cur.u),true);return}
   P.innerHTML=`<h2>${esc(cur.q)}</h2>${cur.text?cur.text.split(/\n{2,}/).map(t=>`<p>${esc(t)}</p>`).join(''):cur.done?'':'<p role="status">Searching the web</p>'}${cur.err?`<p>${esc(cur.err)}</p>`:''}${cur.src?.length?'<h3>Pages</h3>'+cur.src.map(s=>out(s.url,s.title||host(s.url),host(s.url))).join(''):''}${cur.done?`${cur.text?`<p><small>${cur.src?.length?'Written by AI from these pages.':'Written by AI from memory, without checking the web.'} It can be wrong.</small></p>`:''}${out(ddg(cur.q),'More results','duckduckgo.com')}`:''}`};
  const go=async(s,search)=>{s=s.trim();if(!s)return;I.blur();ctl?.abort();const u=!search&&asUrl(s);if(cur)past.push(cur);const me=cur=u?{q:s,u}:{q:s};draw();P.scrollTop=0;if(u)return;
   const mine=ctl=new AbortController();
   try{const sample=null;if(!sample){me.err='Search inside openOS isn’t available here. The link below opens the results.';return}
    const lim=await sample.limits?.().catch(()=>null);
    const r=await sample(`Someone typed this into the search box of a small phone browser:\n\n${s.slice(0,300)}\n\nSearch the web and write what they most likely want to know. Use at most 130 words of plain text in short paragraphs separated by blank lines. No headings, lists, Markdown, links or citation marks. Start with the answer.`,{signal:mine.signal,modelTier:'default',...(lim?.webSearch?{webSearch:true}:{}),onText:({text})=>{if(text!=='Thinking...'){me.text=clean(text);if(cur===me)draw()}}});
    me.text=clean(r.text);const seen={};me.src=(r.sources||[]).filter(x=>/^https?:\/\//.test(x.url)&&!seen[x.url]&&(seen[x.url]=1)).slice(0,8)}
   catch(e){if(mine.signal.aborted)return;me.err=e?.code==='rate_limited'?'Too many searches for now. Try again later.':'The search did not work. The link below opens the results.'}
   finally{me.done=true;if(cur===me&&w.el.isConnected)draw()}};
  const clean=t=>String(t||'').replace(/\*\*|__|^#+\s*/gm,'').trim();
  $('form',w.body).onsubmit=e=>{e.preventDefault();go(I.value)};$('#web-back',w.body).onclick=()=>{ctl?.abort();cur=past.pop()||null;if(cur&&!cur.u&&!cur.done){cur.done=true;cur.err='This search was stopped.'}draw()};
  draw();if(arg)go(arg);return{arg:a=>a&&go(a),close:()=>ctl?.abort()};
 }};
