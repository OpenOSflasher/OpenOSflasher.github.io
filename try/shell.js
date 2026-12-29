// The shell behind Terminal: a real file tree, pipes, redirects, variables, if/for/while,
// scripts, and Python and JavaScript that run in a worker so they can be stopped.
const slug=f=>f.file||f.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')+(f.kind==='note'?'.txt':'.pic');
const V={
 norm(p,cwd='/home'){if(p==='~'||p.startsWith('~/'))p='/home'+p.slice(1);if(p[0]!=='/')p=cwd+'/'+p;const o=[];for(const s of p.split('/'))if(s==='..')o.pop();else if(s&&s!=='.')o.push(s);return '/'+o.join('/')},
 map(){const m=new Map([['/',{dir:1}],['/home',{dir:1}],['/notes',{dir:1}],['/pictures',{dir:1}]]);
  for(const f of FS.all().sort((a,b)=>a.id<b.id?-1:1)){
   if(f.kind==='dir'||f.kind==='file'){let q=f.path;while((q=q.replace(/\/[^/]*$/,''))&&!m.has(q))m.set(q,{dir:1});m.set(f.path,{dir:f.kind==='dir',f});continue}
   const d=f.kind==='note'?'/notes/':'/pictures/',s=slug(f);let p=d+s,n=2;while(m.has(p))p=d+s.replace(/(\.\w+)$/,'-'+n+++'$1');m.set(p,{f})}
  return m},
 get(p){return this.map().get(p)},
 kids(p,m=this.map()){const b=p==='/'?'/':p+'/';return [...m.keys()].filter(k=>k!=='/'&&k.startsWith(b)&&!k.slice(b.length).includes('/')).sort()},
 under(p,m=this.map()){return [...m.keys()].filter(k=>k===p||k.startsWith(p==='/'?'/':p+'/')).sort()},
 read(p){const n=this.get(p);if(!n)throw Error(p+': no such file');if(n.dir)throw Error(p+': is a folder');if(n.f.kind==='picture')throw Error(p+': is a picture, try open');return n.f.body},
 write(p,s){const n=this.get(p),par=p.replace(/\/[^/]*$/,'')||'/';if(n?.dir)throw Error(p+': is a folder');if(!this.get(par)?.dir)throw Error(par+': no such folder');
  if(par==='/pictures')throw Error('pictures can only be made in Paint');if(par==='/')throw Error('/ is read-only, use /home');
  const base=p.split('/').pop();
  if(par==='/notes')FS.put({...(n?.f||{}),kind:'note',file:base,name:(s.trim().split('\n')[0]||base).slice(0,60),body:s});
  else FS.put({...(n?.f||{}),kind:'file',path:p,name:base,body:s})},
 mkdir(p,ok){const n=this.get(p);if(n){if(ok&&n.dir)return;throw Error(p+': already exists')}if(!p.startsWith('/home/'))throw Error('folders can only be made in /home');const par=p.replace(/\/[^/]*$/,'');if(!this.get(par)){if(!ok)throw Error(par+': no such folder');this.mkdir(par,true)}FS.put({kind:'dir',path:p,name:p.split('/').pop(),body:''})},
 rm(p,r){const m=this.map(),n=m.get(p);if(!n)throw Error(p+': no such file');if(n.dir){if(!r)throw Error(p+': is a folder, use rm -r');if(p.split('/').length<3)throw Error(p+': is a system folder')}for(const k of this.under(p,m)){const f=m.get(k).f;if(f)FS.del(f.id,true)}},
 mv(a,b){const m=this.map(),n=m.get(a);if(!n)throw Error(a+': no such file');if(m.get(b)?.dir)b=b+'/'+a.split('/').pop();if(a===b)return;if(b.startsWith(a+'/'))throw Error("can't move a folder into itself");
  if(!n.dir&&n.f.kind==='note'&&b.startsWith('/notes/')){if(m.get(b))this.rm(b);FS.put({...n.f,file:b.split('/').pop()});return}
  if(!n.dir){this.write(b,this.read(a));this.rm(a);return}
  if(a.split('/').length<3)throw Error(a+': is a system folder');if(m.get(b))throw Error(b+': already exists');if(!b.startsWith('/home/')||!m.get(b.replace(/\/[^/]*$/,''))?.dir)throw Error(b+': no such folder');
  for(const k of this.under(a,m)){const f=m.get(k).f;if(f){const q=b+k.slice(a.length);FS.put({...f,path:q,name:q.split('/').pop()})}}if(!m.get(a).f)this.mkdir(b,true)},
 cp(a,b,r){const m=this.map(),n=m.get(a);if(!n)throw Error(a+': no such file');if(m.get(b)?.dir)b=b+'/'+a.split('/').pop();if(!n.dir)return this.write(b,this.read(a));if(!r)throw Error(a+': is a folder, use cp -r');if(b===a||b.startsWith(a+'/'))throw Error("can't copy a folder into itself");
  for(const k of this.under(a,m)){const q=b+k.slice(a.length);if(m.get(k).dir)this.mkdir(q,true);else if(m.get(k).f.kind!=='picture')this.write(q,this.read(k))}}
};

/* ---------- reading the command line ---------- */
function lex(s){
 const T=[];let i=0,w=null;const push=(c,q)=>{w??=[];const l=w[w.length-1];if(l&&l.q===q)l.s+=c;else w.push({s:c,q})},end=()=>{if(w)T.push({w});w=null};
 const dollar=()=>{if(s.startsWith('$(',i)){let d=0,j=i+1;for(;j<s.length;j++){if(s[j]==='(')d++;else if(s[j]===')'&&!--d)break}if(d)throw Error('missing )');const r=s.slice(i,j+1);i=j+1;return r}return s[i++]};
 while(i<s.length){const c=s[i];
  if(c==="'"){const j=s.indexOf("'",i+1);if(j<0)throw Error("missing closing '");push(s.slice(i+1,j),2);i=j+1}
  else if(c==='"'){i++;push('',1);while(s[i]!=='"'){if(i>=s.length)throw Error('missing closing "');if(s[i]==='\\'&&'"\\$`'.includes(s[i+1])){push(s[i+1],2);i+=2}else push(s[i]==='$'?dollar():s[i++],1)}i++}
  else if(c==='\\'){if(s[i+1]==='\n')i+=2;else{push(s[i+1]??'',2);i+=2}}
  else if(c==='$')push(dollar(),0);
  else if(c===' '||c==='\t'){end();i++}
  else if(c==='#'&&!w){while(i<s.length&&s[i]!=='\n')i++}
  else{const m=/^(\n|;|&&|\|\||\||2>&1|2>>|2>|>>|>|<|&)/.exec(s.slice(i));if(m&&!(m[0][0]==='2'&&w)){end();T.push({op:m[0]==='\n'?';':m[0]});i+=m[0].length}else{push(c,0);i++}}}
 end();return T;
}
function parse(src){
 const T=lex(src);let i=0;const word=()=>T[i]?.w?.length===1&&T[i].w[0].q===0?T[i].w[0].s:null;
 const need=k=>{if(word()!==k)throw Object.assign(Error(`missing "${k}"`),{more:i>=T.length});i++},semi=()=>{while(T[i]?.op===';')i++};
 const list=(stop=[])=>{const L=[];for(;;){semi();if(i>=T.length||stop.includes(word()))return{k:'list',L};let n=pipe();while(T[i]?.op==='&&'||T[i]?.op==='||'){const op=T[i++].op;semi();n={k:op,a:n,b:pipe()}}L.push(n);if(i<T.length&&T[i].op!==';')throw Error('did not expect "'+(T[i].op||word()||'that')+'" here')}};
 const pipe=()=>{let neg=false;if(word()==='!'){neg=true;i++}const C=[cmd()];while(T[i]?.op==='|'){i++;semi();C.push(cmd())}const n=C.length>1?{k:'pipe',C}:C[0];return neg?{k:'!',a:n}:n};
 const redirs=n=>{while(T[i]?.op&&/^(2?>>?|<|2>&1)$/.test(T[i].op)){const op=T[i++].op;if(op==='2>&1')n.R.push({op});else{if(!T[i]?.w)throw Error('missing a file name after '+op);n.R.push({op,w:T[i++].w})}}};
 const cmd=()=>{const k=word();let n;
  if(k==='if'){i++;const B=[];let c=list(['then']);need('then');B.push([c,list(['elif','else','fi'])]);while(word()==='elif'){i++;c=list(['then']);need('then');B.push([c,list(['elif','else','fi'])])}let e=null;if(word()==='else'){i++;e=list(['fi'])}need('fi');n={k:'if',B,e,R:[]};redirs(n);return n}
  if(k==='while'||k==='until'){i++;const c=list(['do']);need('do');const b=list(['done']);need('done');n={k,c,b,R:[]};redirs(n);return n}
  if(k==='for'){i++;const v=word();i++;const W=[];if(word()==='in'){i++;while(T[i]?.w)W.push(T[i++].w)}semi();need('do');const b=list(['done']);need('done');n={k,v,W,b,R:[]};redirs(n);return n}
  n={k:'cmd',W:[],R:[]};while(i<T.length){if(T[i].w)n.W.push(T[i++].w);else if(/^(2?>>?|<|2>&1)$/.test(T[i].op))redirs(n);else break}
  if(!n.W.length&&!n.R.length)throw Error('did not expect "'+(T[i]?.op||'the end')+'" here');return n};
 const r=list();if(i<T.length)throw Error('did not expect "'+(word()||T[i].op)+'" here');return r;
}

/* ---------- running it ---------- */
class Stop extends Error{} class Exit extends Error{}
const globRe=s=>new RegExp('^'+s+'$','u');
class Shell{
 constructor(ui){this.ui=ui;this.cwd='/home';this.env={HOME:'/home',USER:(S.set.name||'you').toLowerCase().replace(/\s+/g,'-'),HOSTNAME:'openos',SHELL:'/bin/osh'};this.args=[];this.last=0;this.hist=Array.isArray(S.set.hist)?[...S.set.hist]:[];this.steps=0}
 at(p){return V.norm(p,this.cwd)}
 cancel(){this.stop=true;this.kill?.()}
 async check(){if(this.stop)throw new Stop();if(++this.steps%40===0)await new Promise(r=>setTimeout(r))}
 async sub(src){let o='';await this.exec(parse(src),{in:'',out:s=>o+=s,err:this.ui.err});return o.replace(/\n+$/,'')}
 async vars(s){let o='',i=0;while(i<s.length){if(s[i]!=='$'){o+=s[i++];continue}
   if(s.startsWith('$((',i)&&s.endsWith('))')||/^\$\(\(.*?\)\)/.test(s.slice(i))){const j=s.indexOf('))',i);const e=(await this.vars(s.slice(i+3,j))).replace(/[A-Za-z_]\w*/g,v=>this.env[v]||0);o+=arith(e);i=j+2;continue}
   if(s[i+1]==='('){let d=0,j=i+1;for(;j<s.length;j++){if(s[j]==='(')d++;else if(s[j]===')'&&!--d)break}o+=await this.sub(s.slice(i+2,j));i=j+1;continue}
   const m=/^\$(?:\{(\w+)\}|([A-Za-z_]\w*)|([?#@*0-9]))/.exec(s.slice(i));if(!m){o+=s[i++];continue}
   const v=m[1]||m[2]||m[3];o+=v==='?'?this.last:v==='#'?this.args.length:v==='@'||v==='*'?this.args.join(' '):/^\d$/.test(v)?(v==='0'?'osh':this.args[v-1]??''):v==='PWD'?this.cwd:v==='RANDOM'?Math.random()*32768|0:this.env[v]??'';i+=m[0].length}return o}
 async expand(w){ // one word can become several: splitting, {a,b}, *
  if(w.length===1&&w[0].q===0){const b=/^(.*?)\{([^{}]*)\}(.*)$/s.exec(w[0].s);if(b&&!b[1].endsWith('$')){const r=/^(-?\d+)\.\.(-?\d+)$/.exec(b[2]);let L=null;if(r){L=[];const a=+r[1],z=+r[2],d=a<=z?1:-1;for(let n=a;L.length<5000&&(d>0?n<=z:n>=z);n+=d)L.push(n)}else if(b[2].includes(','))L=b[2].split(',');if(L){const o=[];for(const x of L)o.push(...await this.expand([{s:b[1]+x+b[3],q:0}]));return o}}}
  const F=[];let cur=null;const add=(s,re,g)=>{cur??={s:'',re:'',g:false};cur.s+=s;cur.re+=re;cur.g||=g},lit=s=>add(s,s.replace(/[\\^$.*+?()[\]{}|]/g,'\\$&'),false),flush=()=>{if(cur)F.push(cur);cur=null};
  for(let n=0;n<w.length;n++){let{s,q}=w[n];if(q===2){lit(s);continue}if(q===0&&n===0&&/^~(\/|$)/.test(s))s='/home'+s.slice(1);const raw=!s.includes('$'),v=raw?s:await this.vars(s);if(q===1){lit(v);continue}
   const P=raw?[v]:v.split(/(\s+)/);for(const p of P){if(!raw&&/^\s+$/.test(p)){flush();continue}if(!p)continue;for(const c of p)if(c==='*')add(c,'[^/]*',true);else if(c==='?')add(c,'[^/]',true);else lit(c)}}
  flush();const o=[];for(const f of F){if(!f.g){o.push(f.s);continue}const abs=f.s[0]==='/',re=globRe(f.re),base=this.cwd==='/'?'/':this.cwd+'/';const hit=[...V.map().keys()].map(p=>abs?p:p.startsWith(base)?p.slice(base.length):'').filter(p=>p&&re.test(p)&&(f.s.includes('/.')||f.s[0]==='.'||!/(^|\/)\./.test(p))).sort();o.push(...(hit.length?hit:[f.s]))}return o}
 async redirect(n,io,fn){if(!n.R?.length)return fn(io);const o={...io},W=[];
  for(const r of n.R){if(r.op==='2>&1'){o.err=s=>o.out(s);continue}const f=(await this.expand(r.w)).join(' '),p=this.at(f);if(r.op==='<'){o.in=V.read(p);continue}
   const e=r.op[0]==='2';if(p==='/dev/null'){o[e?'err':'out']=()=>{};continue}const b={p,s:r.op.endsWith('>>')&&V.get(p)?V.read(p):''};V.write(p,b.s);W.push(b);o[e?'err':'out']=s=>{b.s+=s}}
  try{return await fn(o)}finally{for(const b of W)V.write(b.p,b.s)}}
 async exec(n,io){await this.check();
  switch(n.k){
   case'list':for(const x of n.L)await this.exec(x,io);return this.last;
   case'&&':return await this.exec(n.a,io)===0?this.exec(n.b,io):this.last;
   case'||':return await this.exec(n.a,io)!==0?this.exec(n.b,io):this.last;
   case'!':return this.last=await this.exec(n.a,io)?0:1;
   case'pipe':{let s=io.in;for(let i=0;i<n.C.length;i++){let o='';const end=i===n.C.length-1;await this.exec(n.C[i],{in:s,out:end?io.out:x=>o+=x,err:io.err});s=o}return this.last}
   case'if':return this.redirect(n,io,async io=>{for(const[c,b]of n.B)if(await this.exec(c,io)===0)return this.exec(b,io);if(n.e)return this.exec(n.e,io);return this.last=0});
   case'while':case'until':return this.redirect(n,io,async io=>{while((await this.exec(n.c,io)===0)===(n.k==='while'))await this.exec(n.b,io);return this.last=0});
   case'for':return this.redirect(n,io,async io=>{const L=[];for(const w of n.W)L.push(...await this.expand(w));for(const x of L){this.env[n.v]=x;await this.exec(n.b,io)}return this.last});
   case'cmd':try{return this.last=await this.redirect(n,io,async io=>{try{return await this.simple(n,io)}catch(e){if(e instanceof Stop||e instanceof Exit)throw e;io.err(e.message+'\n');return 1}})??0}catch(e){if(e instanceof Stop||e instanceof Exit)throw e;io.err(e.message+'\n');return this.last=1}
  }}
 async simple(n,io){let W=n.W,m;while(W.length&&W[0][0].q===0&&(m=/^([A-Za-z_]\w*)=/.exec(W[0][0].s))){const w=[{s:W[0][0].s.slice(m[0].length),q:0},...W[0].slice(1)];this.env[m[1]]=(await Promise.all(w.map(async p=>p.q===2?p.s:this.vars(p.s)))).join('');W=W.slice(1)}
  if(!W.length)return 0;const a=[];for(const w of W)a.push(...await this.expand(w));if(!a.length)return 0;let c=a.shift();
  if(Object.hasOwn(CMD,c))return CMD[c][1].call(this,a,io);
  if(c.includes('/')){const p=this.at(c),s=V.read(p);return /^#!.*python|^/.exec(s)[0]||p.endsWith('.py')?CMD.python[1].call(this,[p,...a],io):p.endsWith('.js')?CMD.js[1].call(this,[p,...a],io):CMD.sh[1].call(this,[p,...a],io)}
  io.err(c+': command not found. Type help for the list.\n');return 127}
 async run(src,io){this.stop=false;try{await this.exec(parse(src),io)}catch(e){if(e instanceof Stop){io.err('^C\n');this.last=130}else if(e instanceof Exit)return'exit';else{if(e.more)throw e;io.err(e.message+'\n');this.last=2}}}
}
function arith(e){const m=/^(.*?)(<=|>=|==|!=|<|>)(.*)$/.exec(e);if(m){const a=calc(m[1]),b=calc(m[3]);return +({'<=':a<=b,'>=':a>=b,'==':a===b,'!=':a!==b,'<':a<b,'>':a>b}[m[2]])}const d=/^(.*)%\s*(\w+|\(.*\))\s*$/.exec(e);if(d&&d[1].trim()&&!/[+-][^()]*$/.test(d[1]))return calc(d[1])%calc(d[2]);return Math.trunc(calc(e))}

/* ---------- Python and JavaScript, each in its own worker ---------- */
let pyFiles=null;
const pyWorker=async()=>{
 pyFiles??=Promise.all([fetch('micropython.mjs').then(r=>{if(!r.ok)throw Error();return r.text()}),fetch('micropython.wasm').then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()})]).catch(()=>{pyFiles=null;throw Error("Python didn't load. Check your connection and try again.")});
 const[src,wasm]=await pyFiles;
 const glue=`
;const dec=new TextDecoder();let buf=[];const flush=()=>{if(buf.length){postMessage({out:dec.decode(new Uint8Array(buf))});buf=[]}};
onmessage=async e=>{const m=e.data;if(m.wasm){try{const url='micropython.wasm',real=self.fetch;self.fetch=(u,o)=>String(u).endsWith(url)?Promise.resolve(new Response(m.wasm,{headers:{'Content-Type':'application/wasm'}})):real(u,o);self.mp=await loadMicroPython({url,heapsize:16*1024*1024,linebuffer:false,stdout:b=>{for(const x of (b.length===undefined?[b]:b))buf.push(x);if(buf.length>2000||buf[buf.length-1]===10&&buf.length>400)flush()},stdin:()=>4});try{mp.FS.rmdir('/home/web_user')}catch{}postMessage({ready:1})}catch(x){postMessage({fail:String(x)})}return}
 const F=mp.FS,mk=p=>{try{F.mkdir(p)}catch{}},sent={};if(m.files)for(const[p,s]of m.files){let q='';for(const d of p.split('/').slice(1,s===null?undefined:-1)){q+='/'+d;mk(q)}if(s!==null){F.writeFile(p,s);sent[p]=s}}
 let ok=true;
 try{mp.globals.set('__src',m.code);mp.globals.set('__argv',JSON.stringify(m.argv||[]));mp.globals.set('__cwd',m.cwd||'/');mp.globals.set('__stdin',m.stdin||'');
  mp.runPython(m.repl?${JSON.stringify("try:\n __c=compile(__src,'<stdin>','eval')\nexcept SyntaxError:\n __c=None\nif __c is None:\n exec(__src,globals())\nelse:\n __r=eval(__c,globals())\n if __r is not None:\n  _=__r\n  print(repr(__r))")}:${JSON.stringify("import sys,os,json\nos.chdir(__cwd)\nsys.path.insert(0,__cwd)\nsys.argv[:]=json.loads(__argv)\nimport io,builtins\n__in=io.StringIO(__stdin)\ndef input(p=''):\n if p: print(p,end='')\n l=__in.readline()\n if not l: raise EOFError('input() needs text piped in, like: echo Sam | python file.py')\n return l.rstrip('\\n')\nbuiltins.input=input\nclass __Sys:\n stdin=__in\n def __getattr__(self,k): return getattr(__real,k)\n__real=sys\nsys.modules['sys']=__Sys()\n__name__='__main__'\nexec(compile(__src,sys.argv[0] if sys.argv else '<string>','exec'),globals())")})}
 catch(x){flush();const t=String(x.message||x);if(!/SystemExit/.test(t)){ok=false;postMessage({err:t.replace(/^PythonError: /,'').replace(/  File "<stdin>", line \\d+, in <module>\\n/g,'').trimEnd()+'\\n'})}}
 flush();const ch=[];if(m.files){const walk=d=>{for(const n of F.readdir(d)){if(n==='.'||n==='..')continue;const p=d+'/'+n,s=F.stat(p);if(F.isDir(s.mode)){ch.push([p,null]);walk(p)}else{const t=F.readFile(p,{encoding:'utf8'});if(t!==sent[p])ch.push([p,t])}}};walk('/home');walk('/notes');for(const p in sent)try{F.stat(p)}catch{ch.push([p,undefined])}}
 postMessage({done:ok,ch})};`;
 const u=URL.createObjectURL(new Blob([src+glue],{type:'text/javascript'})),w=new Worker(u,{type:'module'});
 await new Promise((res,rej)=>{w.onmessage=e=>e.data.ready?res():rej(Error('Python failed to start: '+e.data.fail));w.onerror=()=>rej(Error("Python can't run in this browser"));w.postMessage({wasm})});return w};
const treeText=()=>{const o=[];for(const[p,n]of V.map())if(p!=='/'&&(n.dir||n.f.kind!=='picture'))o.push([p,n.dir?null:n.f.body]);return o};
function talkTo(sh,w,msg,io){return new Promise((res,rej)=>{sh.kill=()=>{w.terminate();sh.kill=null;rej(new Stop())};w.onerror=e=>{io.err((e.message||'It stopped with an error')+'\n');res(false)};
 w.onmessage=e=>{const d=e.data;if('out'in d)io.out(d.out);if('err'in d)io.err(d.err);if('done'in d){sh.kill=null;const known=V.map();for(const[p,t]of d.ch||[])try{if(t===null){if(!known.has(p))V.mkdir(p,true)}else if(t===undefined)V.rm(p);else V.write(p,t)}catch(x){io.err(x.message+'\n')}res(d.done)}};w.postMessage(msg)})}
const jsRun=async(sh,code,argv,io)=>{
 const mk=body=>`const __s=v=>typeof v==='string'?v:v instanceof Error?v.name+': '+v.message:typeof v==='function'?String(v):typeof v==='bigint'?v+'n':v===undefined?'undefined':(()=>{try{return JSON.stringify(v,null,1)?.replace(/\\n\\s*/g,' ')??String(v)}catch{return String(v)}})();const __o=k=>(...a)=>postMessage({[k]:a.map(__s).join(' ')+'\\n'});console.log=console.info=__o('out');console.error=console.warn=__o('err');const print=console.log;
onmessage=async e=>{const argv=e.data.argv,stdin=e.data.stdin;const __f=Object.fromEntries(e.data.files.filter(f=>f[1]!==null)),__c=[];const readFile=p=>{p=__p(p,e.data.cwd);if(!(p in __f))throw Error(p+': no such file');return __f[p]},writeFile=(p,t)=>{p=__p(p,e.data.cwd);__f[p]=String(t);__c.push([p,String(t)])};let ok=true;try{const r=await(async()=>{${body}
})();if(r!==undefined)postMessage({out:__s(r)+'\\n'})}catch(x){ok=false;postMessage({err:__s(x)+'\\n'})}postMessage({done:ok,ch:__c})};const __p=(p,c)=>{if(p[0]!=='/')p=c+'/'+p;const o=[];for(const s of p.split('/'))s==='..'?o.pop():s&&s!=='.'&&o.push(s);return '/'+o.join('/')};postMessage({ready:1})`;
 const start=b=>new Promise(res=>{const w=new Worker(URL.createObjectURL(new Blob([mk(b)],{type:'text/javascript'})));w.onmessage=()=>res([w]);w.onerror=e=>{e.preventDefault();w.terminate();res([null,e.message])}});
 let[w]=/;|\n|^\s*(const|let|var|for|while|if|function|class|return|throw|try)\b/.test(code.trim())?[null]:await start('return ('+code+'\n)'),m;if(!w)[w,m]=await start(code);if(!w)throw Error(m||'JavaScript could not start');
 const ok=await talkTo(sh,w,{argv,stdin:io.in,cwd:sh.cwd,files:treeText()},io);w.terminate();return ok?0:1};

/* ---------- commands: name -> [help, function(args, io)] ---------- */
const flags=(a,al='')=>{const f={},r=[];let end=false;for(let i=0;i<a.length;i++){const x=a[i];if(x==='--')end=true;else if(!end&&/^-[A-Za-z]/.test(x)){for(let j=1;j<x.length;j++){if(al.includes(x[j])){f[x[j]]=x.slice(j+1)||a[++i];break}f[x[j]]=true}}else if(!end&&/^-\d+$/.test(x)&&al.includes('n'))f.n=x.slice(1);else r.push(x)}return[f,r]};
const lines=s=>{const l=s.split('\n');if(l[l.length-1]==='')l.pop();return l};
const inputs=(sh,files,io)=>files.length?files.map(f=>f==='-'?io.in:V.read(sh.at(f))).join(''):io.in;
const need=(v,u)=>{if(!v||v.length===0)throw Error('usage: '+u);return v};
const columns=(L,w)=>{const m=Math.max(...L.map(s=>s.length))+2,n=Math.max(1,Math.floor(w/m)),r=Math.ceil(L.length/n);return [...Array(r)].map((_,i)=>[...Array(n)].map((_,j)=>(L[j*r+i]||'').padEnd(m)).join('').trimEnd()).join('\n')+'\n'};
const appId=n=>{n=(n||'').toLowerCase();const k=Object.keys(APPS).find(k=>n&&(k===n||APPS[k].n.toLowerCase().startsWith(n)));if(!k)throw Error('no such app. Type apps for the list.');return k};
const openPath=p=>{const n=V.get(p);if(!n)throw Error(p+': no such file');if(n.dir)return openApp('files');const ap=/^\/home\/apps\/([^/]+)\.app$/.exec(p);if(ap&&APPS['app:'+ap[1]])return openApp('app:'+ap[1]);openApp(n.f.kind==='picture'?'paint':'notes',n.f.id)};
const CMD={
 help:['this list, or help NAME',function(a,io){if(a[0]){if(!Object.hasOwn(CMD,a[0]))throw Error('no help for '+a[0]);io.out(a[0]+': '+CMD[a[0]][0]+'\n');return}
  const G={'Files':'ls cd pwd cat mkdir touch cp mv rm rmdir tree find edit open du','Text':'echo printf grep sed sort uniq cut tr head tail wc rev nl tee xargs seq','Programs':'python js sh calc rand','App screens':'big text title pick ask','System':'apps ps kill lock timer alarm web theme date cal sleep history env export alias which clear about fortune exit'};
  for(const g in G)io.out(g+'\n  '+G[g].split(' ').join('  ').replace(/(.{1,44})(  |$)/g,'$1\n  ').trimEnd()+'\n');io.out('\nJoin commands with  |  >  >>  <  &&  ||  ;\nhelp NAME explains one. Try: help grep\n')}],
 ls:['list files. -l details, -a hidden files too',function(a,io){const[f,r]=flags(a),m=V.map();const show=(L,full)=>{L=L.filter(p=>f.a||!/\/\.[^/]*$/.test(p));if(!L.length)return;const nm=p=>(full?p:p.split('/').pop())+(m.get(p).dir?'/':'');if(f.l)for(const p of L){const n=m.get(p);io.out((n.dir?'d ':'- ')+String(n.dir?'-':n.f.body.length).padStart(6)+'  '+(n.f?when(n.f.t):'').padEnd(14)+' '+nm(p)+'\n')}else if(io.tty)io.out(columns(L.map(nm),this.ui.cols()));else io.out(L.map(nm).join('\n')+'\n')};
  const t=(r.length?r:['.']).map(p=>[p,this.at(p)]);for(const[n,p]of t)if(!m.has(p))throw Error(n+': no such file or folder');show(t.filter(x=>!m.get(x[1]).dir).map(x=>x[1]));for(const[n,p]of t)if(m.get(p).dir){if(t.length>1)io.out(n+':\n');show(V.kids(p,m))}}],
 cd:['go to a folder. cd alone goes home, cd .. goes up',function(a){const p=a[0]==='-'?this.prev||this.cwd:this.at(a[0]||'~'),n=V.get(p);if(!n)throw Error(a[0]+': no such folder');if(!n.dir)throw Error(a[0]+': not a folder');this.prev=this.cwd;this.cwd=p}],
 pwd:['show which folder you are in',function(a,io){io.out(this.cwd+'\n')}],
 cat:['show files, one after another',function(a,io){io.out(inputs(this,a,io).replace(/([^\n])$/,io.tty?'$1\n':'$1'))}],
 mkdir:['make a folder. -p makes the ones above it too',function(a){const[f,r]=flags(a);need(r,'mkdir NAME').forEach(p=>V.mkdir(this.at(p),f.p))}],
 rmdir:['remove an empty folder',function(a){need(a,'rmdir NAME').forEach(p=>{const q=this.at(p);if(!V.get(q)?.dir)throw Error(p+': no such folder');if(V.kids(q).length)throw Error(p+': not empty');V.rm(q,true)})}],
 touch:['make an empty file',function(a){need(a,'touch NAME').forEach(p=>{const q=this.at(p);V.write(q,V.get(q)?V.read(q):'')})}],
 cp:['copy. -r for folders',function(a){const[f,r]=flags(a);if(r.length<2)throw Error('usage: cp FROM TO');const to=this.at(r.pop());if(r.length>1&&!V.get(to)?.dir)throw Error('the last name must be a folder');r.forEach(p=>V.cp(this.at(p),to,f.r||f.R))}],
 mv:['move or rename',function(a){const[,r]=flags(a);if(r.length<2)throw Error('usage: mv FROM TO');const to=this.at(r.pop());if(r.length>1&&!V.get(to)?.dir)throw Error('the last name must be a folder');r.forEach(p=>V.mv(this.at(p),to))}],
 rm:['delete for good. -r for folders, -f to ignore missing files',function(a){const[f,r]=flags(a);if(!f.f)need(r,'rm NAME');r.forEach(p=>{const q=this.at(p);if(f.f&&!V.get(q))return;if(this.cwd===q||this.cwd.startsWith(q+'/'))throw Error("you are inside "+p+', cd out first');V.rm(q,f.r||f.R)})}],
 tree:['draw the folders under here',function(a,io){const m=V.map(),top=this.at(a[0]||'.');if(!m.has(top))throw Error(a[0]+': no such folder');io.out(top+'\n');const go=(p,pre)=>{const k=V.kids(p,m);k.forEach((c,i)=>{const l=i===k.length-1;io.out(pre+(l?'`-- ':'|-- ')+c.split('/').pop()+(m.get(c).dir?'/':'')+'\n');if(m.get(c).dir)go(c,pre+(l?'    ':'|   '))})};go(top,'')}],
 find:['find files: find . -name "*.py"',function(a,io){let from='.',nm,ty;for(let i=0;i<a.length;i++)if(a[i]==='-name')nm=a[++i];else if(a[i]==='-type')ty=a[++i];else from=a[i];const m=V.map(),b=this.at(from);if(!m.has(b))throw Error(from+': no such folder');const re=nm&&globRe(nm.replace(/[\\^$.+()[\]{}|]/g,'\\$&').replace(/\*/g,'.*').replace(/\?/g,'.'));for(const p of V.under(b,m)){if(re&&!re.test(p.split('/').pop()))continue;if(ty&&(ty==='d')!==!!m.get(p).dir)continue;io.out((p===b?from:from.replace(/\/$/,'')+(b==='/'?p:p.slice(b.length)))+'\n')}}],
 du:['how much space files take',function(a,io){const m=V.map(),p=this.at(a[0]||'.');let n=0;for(const k of V.under(p,m))n+=m.get(k).f?.body.length||0;io.out((n/1024).toFixed(1)+' KB  '+p+'\n')}],
 edit:['write a file in the editor: edit hello.py',function(a){const p=this.at(need(a[0],'edit NAME'));if(!V.get(p))V.write(p,'');const n=V.get(p);if(n.dir||n.f.kind==='picture')openPath(p);else openApp('notes',n.f.id)}],
 open:['open an app or a file',function(a){need(a[0],'open NAME');if(V.get(this.at(a[0])))openPath(this.at(a[0]));else openApp(appId(a[0]))}],
 echo:['print text. -n skips the new line, -e reads \\n',function(a,io){let n=false,e=false;while(/^-[ne]+$/.test(a[0]||'')){n||=a[0].includes('n');e||=a[0].includes('e');a.shift()}let s=a.join(' ');if(e)s=s.replace(/\\n/g,'\n').replace(/\\t/g,'\t');io.out(s+(n?'':'\n'))}],
 printf:['print with a pattern: printf "%s is %d\\n" Sam 9',function(a,io){let f=need(a.shift(),'printf PATTERN VALUES').replace(/\\n/g,'\n').replace(/\\t/g,'\t');do{io.out(f.replace(/%(-?)(0?)(\d*)(?:\.(\d+))?([sdf%])/g,(_,l,z,w,p,k)=>{if(k==='%')return'%';let v=a.shift()??'';if(k==='d')v=String(Math.trunc(+v||0));if(k==='f')v=(+v||0).toFixed(p??6);return l?v.padEnd(+w):v.padStart(+w,z?'0':' ')}))}while(a.length&&/%[^%]/.test(f))}],
 grep:['find lines: grep word file. -i any case, -n numbers, -v the others, -c count, -r folders',function(a,io){let[f,r]=flags(a);const pat=need(r.shift(),'grep WORD FILE');let re;try{re=new RegExp(pat,f.i?'i':'')}catch{throw Error('that pattern is not valid')}let hit=0;const go=(s,nm)=>{let c=0;lines(s).forEach((l,i)=>{if(re.test(l)!==!!f.v){c++;hit++;if(!f.c)io.out((nm?nm+':':'')+(f.n?i+1+':':'')+l+'\n')}});if(f.c)io.out((nm?nm+':':'')+c+'\n')};
  if(!r.length&&!f.r)go(io.in);else{const m=V.map(),L=[];for(const p of r.length?r:['.']){const q=this.at(p);if(f.r&&m.get(q)?.dir)V.under(q,m).forEach(k=>!m.get(k).dir&&m.get(k).f.kind!=='picture'&&L.push([k,k]));else L.push([p,q])}L.forEach(([n,q])=>go(V.read(q),L.length>1||f.r?n:''))}return hit?0:1}],
 sed:['swap text: sed s/old/new/g file. -i changes the file',function(a,io){const[f,r]=flags(a),e=need(r.shift(),'sed s/old/new/ FILE');let fn;const d=e[1],P=e[0]==='s'?e.slice(2).split(d):null;if(P&&P.length===3){const re=new RegExp(P[0],P[2].replace(/[^gi]/g,'')),to=P[1].replace(/\$/g,'$$$$').replace(/\\(\d)/g,'$$$1').replace(/&/g,'$$&');fn=l=>l.map(x=>x.replace(re,to))}else{const m=/^(\d+)(?:,(\d+))?d$/.exec(e);if(!m)throw Error('sed here knows s/old/new/g and 3d or 2,5d');fn=l=>l.filter((_,i)=>i+1<+m[1]||i+1>+(m[2]||m[1]))}
  if(f.i)r.forEach(p=>V.write(this.at(p),fn(lines(V.read(this.at(p)))).join('\n')+'\n'));else{const l=fn(lines(inputs(this,r,io)));if(l.length)io.out(l.join('\n')+'\n')}}],
 sort:['sort lines. -r backwards, -n by number, -u no repeats',function(a,io){const[f,r]=flags(a);let l=lines(inputs(this,r,io)).sort(f.n?(x,y)=>(parseFloat(x)||0)-(parseFloat(y)||0):(x,y)=>x<y?-1:x>y?1:0);if(f.r)l.reverse();if(f.u)l=[...new Set(l)];if(l.length)io.out(l.join('\n')+'\n')}],
 uniq:['drop repeated lines next to each other. -c counts them',function(a,io){const[f,r]=flags(a),o=[];for(const l of lines(inputs(this,r,io))){const t=o[o.length-1];if(t&&t[0]===l)t[1]++;else o.push([l,1])}o.forEach(([l,n])=>io.out((f.c?String(n).padStart(4)+' ':'')+l+'\n'))}],
 cut:['take columns: cut -d, -f2 file',function(a,io){const[f,r]=flags(a,'dfc');const pick=(L,s)=>s.split(',').flatMap(x=>{const[p,q]=x.split('-');return x.includes('-')?L.slice((+p||1)-1,q?+q:undefined):[L[p-1]??'']});if(!f.f&&!f.c)throw Error('usage: cut -d, -f1 FILE');lines(inputs(this,r,io)).forEach(l=>io.out((f.c?pick([...l],f.c).join(''):pick(l.split(f.d||'\t'),f.f).join(f.d||'\t'))+'\n'))}],
 tr:['swap letters: tr a-z A-Z. -d deletes them',function(a,io){const[f,r]=flags(a),ex=s=>[...(s||'').replace(/\\n/g,'\n').replace(/(.)-(.)/g,(_,x,y)=>{let o='';for(let c=x.charCodeAt(0);c<=y.charCodeAt(0);c++)o+=String.fromCharCode(c);return o})],A=ex(need(r[0],'tr FROM TO')),B=ex(r[1]);io.out([...io.in].map(c=>{const i=A.lastIndexOf(c);return i<0?c:f.d?'':B[Math.min(i,B.length-1)]??c}).join(''))}],
 head:['first lines. -n 5 sets how many',function(a,io){const[f,r]=flags(a,'n');const l=lines(inputs(this,r,io)).slice(0,+(f.n||10));if(l.length)io.out(l.join('\n')+'\n')}],
 tail:['last lines. -n 5 sets how many',function(a,io){const[f,r]=flags(a,'n'),n=+(f.n||10),l=n?lines(inputs(this,r,io)).slice(-n):[];if(l.length)io.out(l.join('\n')+'\n')}],
 wc:['count lines, words and letters. -l -w -c for one',function(a,io){const[f,r]=flags(a),s=inputs(this,r,io),n=[s.split('\n').length-1,s.split(/\s+/).filter(Boolean).length,s.length],o=f.l||f.w||f.c?n.filter((_,i)=>f['lwc'[i]]):n;io.out(o.join(' ')+(r.length===1?' '+r[0]:'')+'\n')}],
 rev:['turn each line backwards',function(a,io){lines(inputs(this,a,io)).forEach(l=>io.out([...l].reverse().join('')+'\n'))}],
 nl:['number the lines',function(a,io){lines(inputs(this,a,io)).forEach((l,i)=>io.out(String(i+1).padStart(4)+'  '+l+'\n'))}],
 tee:['save what passes through: ls | tee list.txt',function(a,io){const[f,r]=flags(a);r.forEach(p=>{const q=this.at(p);V.write(q,(f.a&&V.get(q)?V.read(q):'')+io.in)});io.out(io.in)}],
 xargs:['run a command with the words that come in',async function(a,io){const w=io.in.split(/\s+/).filter(Boolean),[f,r]=flags(a.slice(0,2),'n'),cmd=f.n?a.slice(a[0].length>2?1:2):a,n=+f.n||w.length||1,q=s=>[{s,q:2}];for(let i=0;i<w.length;i+=n)await this.exec({k:'cmd',W:[...cmd,...w.slice(i,i+n)].map(q),R:[]},{...io,in:''});return this.last}],
 seq:['count: seq 1 10',function(a,io){const n=need(a,'seq 1 10').map(Number);if(n.some(isNaN))throw Error('seq needs numbers');const[s,d,e]=n.length===1?[1,1,n[0]]:n.length===2?[n[0],1,n[1]]:n;if(!d||(e-s)/d>1e5)throw Error('that is too many');let o='';for(let i=s;d>0?i<=e:i>=e;i+=d)o+=+i.toFixed(8)+'\n';io.out(o)}],
 python:['run Python. python alone starts it line by line, python file.py, python -c "print(1)"',async function(a,io){let code,argv;if(a[0]==='-c'){code=need(a[1],'python -c CODE');argv=['-c',...a.slice(2)]}else if(a[0]){code=V.read(this.at(a[0]));argv=a}else if(io.in){code=io.in;argv=['-'];io={...io,in:''}}else if(io.tty)return this.ui.python(io);else throw Error('usage: python FILE');
  const slow=setTimeout(()=>io.tty&&this.ui.note('Loading Python...'),400);let w;try{w=await pyWorker()}finally{clearTimeout(slow);this.ui.note('')}if(this.stop){w.terminate();throw new Stop()}const ok=await talkTo(this,w,{code,argv,stdin:io.in,cwd:this.cwd,files:treeText()},io);w.terminate();return ok?0:1}],
 js:['run JavaScript: js file.js or js "2**10". readFile and writeFile work too',async function(a,io){need(a[0]||io.in,'js FILE, or js "CODE"');if(a[0]==='-e')a.shift();const p=a[0]&&this.at(a[0]),n=p&&V.get(p);return jsRun(this,n&&!n.dir?V.read(p):a[0]||io.in,a.slice(1),io)}],
 sh:['run a file of commands: sh setup.sh',async function(a,io){const c=a[0]==='-c',src=c?a[1]:V.read(this.at(need(a[0],'sh FILE'))),old=[this.args,this.cwd];if((this.depth=(this.depth||0)+1)>30){this.depth=0;throw Error('scripts are calling each other too deeply')}this.args=a.slice(c?2:1);try{await this.exec(parse(src),io)}catch(e){if(!(e instanceof Exit))throw e}finally{[this.args,this.cwd]=old;this.depth--}return this.last}],
 calc:['work out a sum: calc "12*(3+4)"',function(a,io){let r;try{r=calc(a.length?a.join(' '):io.in)}catch(e){if(!this.ui.app)throw e;r=e.message}io.out(r+'\n')}],
 test:['check something: test -f file, [ "$x" = yes ], [ 3 -gt 2 ]',function(a){const m=V.map(),neg=a[0]==='!';if(neg)a=a.slice(1);const[x,o,y]=a;let r;if(a.length===2)r={'-f':()=>m.has(this.at(o))&&!m.get(this.at(o)).dir,'-d':()=>!!m.get(this.at(o))?.dir,'-e':()=>m.has(this.at(o)),'-z':()=>!o,'-n':()=>!!o}[x]?.();else if(a.length===3)r={'=':()=>x===y,'==':()=>x===y,'!=':()=>x!==y,'-eq':()=>+x===+y,'-ne':()=>+x!==+y,'-lt':()=>+x<+y,'-le':()=>+x<=+y,'-gt':()=>+x>+y,'-ge':()=>+x>=+y}[o]?.();else r=a.length===1&&!!x;if(r===undefined)throw Error('test does not understand that');return r!==neg?0:1}],
 '[':['same as test',function(a){if(a.pop()!==']')throw Error('missing ]');return CMD.test[1].call(this,a)}],
 true:['always works',()=>0],false:['never works',()=>1],
 apps:['list the apps',(a,io)=>io.out(Object.entries(APPS).map(([k,x])=>k.padEnd(10)+x.n+(wins.has(k)?'  (running)':'')).join('\n')+'\n')],
 ps:['list running apps',(a,io)=>{for(const w of wins.values())io.out(w.id.padEnd(10)+(w.el.hidden?'hidden':'on screen')+'\n')}],
 kill:['close an app: kill clock',(a,io)=>{const k=appId(need(a[0],'kill APP'));if(!wins.has(k))throw Error(APPS[k].n+' is not running');setTimeout(()=>closeApp(k))}],
 timer:['ring in a while: timer 5 for minutes, timer 30s, timer 1m30s. timer off cancels',(a,io)=>{if(a[0]==='off'){stopTimer();return}if(!a.length){io.out(Sys.tm.end||Sys.tm.left?hms(timerLeft())+' left\n':'No timer. Try: timer 5, or timer 30s\n');return}const w=a.join('').toLowerCase(),p=/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(w),t=Math.round(/^\d*\.?\d+$/.test(w)?w*60:p?(p[1]||0)*3600+(p[2]||0)*60+ +(p[3]||0):0);if(!(t>=1&&t<=86400))throw Error('usage: timer 5, timer 30s or timer 1m30s');startTimer(t);io.out('Rings in '+(t%60?hms(t):t/60+' min')+'\n')}],
 theme:['light, dark or auto',a=>{if(!LOOKS.includes(a[0]))throw Error('pick light, dark or auto');setting({look:a[0]})}],
 date:['date and time',(a,io)=>{const d=new Date(),f=a[0]?.[0]==='+'&&a[0].slice(1);io.out((f?f.replace(/%([YmdHMSsF T])/g,(_,c)=>({Y:d.getFullYear(),m:pad(d.getMonth()+1),d:pad(d.getDate()),H:pad(d.getHours()),M:pad(d.getMinutes()),S:pad(d.getSeconds()),s:Math.floor(d/1000),F:d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),T:pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds())}[c]??_)):String(d))+'\n')}],
 cal:['this month',(a,io)=>{const d=new Date(),y=d.getFullYear(),m=d.getMonth(),n=new Date(y,m+1,0).getDate(),s=(new Date(y,m,1).getDay()+6)%7;let o=d.toLocaleDateString(undefined,{month:'long',year:'numeric'})+'\nMo Tu We Th Fr Sa Su\n'+'   '.repeat(s);for(let i=1;i<=n;i++)o+=String(i).padStart(2)+((i+s)%7&&i<n?' ':'\n');io.out(o)}],
 sleep:['wait some seconds',function(a){return new Promise((res,rej)=>{const t=setTimeout(()=>{this.kill=null;res(0)},(+a[0]||0)*1000);this.kill=()=>{clearTimeout(t);this.kill=null;rej(new Stop())}})}],
 history:['what you typed. -c forgets it',function(a,io){if(a[0]==='-c'){this.hist.length=0;setting({hist:[]});return}io.out(this.hist.map((h,i)=>String(i+1).padStart(4)+'  '+h).join('\n')+'\n')}],
 env:['show variables',function(a,io){for(const k in this.env)io.out(k+'='+this.env[k]+'\n')}],
 export:['set a variable: export NAME=Sam',function(a){a.forEach(x=>{const i=x.indexOf('=');if(i>0)this.env[x.slice(0,i)]=x.slice(i+1)})}],
 alias:['make a short name: alias ll="ls -l"',function(a,io){this.al??={...S.set.alias};if(!a.length)for(const k in this.al)io.out(`${k}="${this.al[k]}"\n`);a.forEach(x=>{const i=x.indexOf('=');if(i>0)this.al[x.slice(0,i)]=x.slice(i+1)});if(a.length)setting({alias:{...this.al}})}],
 which:['is that a command?',(a,io)=>{let r=0;for(const x of a)if(Object.hasOwn(CMD,x))io.out('/bin/'+x+'\n');else r=1;return r}],
 whoami:['your name',function(a,io){io.out(this.env.USER+'\n')}],
 uname:['the system name',(a,io)=>io.out('openOS 1.2\n')],
 clear:['clear the screen (Ctrl L)',function(){this.ui.clear()}],
 about:['about this system',function(a,io){io.out(`openOS 1.2\n${Object.keys(APPS).length} apps, ${wins.size} running\n${FS.all().filter(f=>f.kind!=='dir').length} files\n${innerWidth} x ${innerHeight} screen\n${saveState}\n`)}],
 fortune:['a small thought',(a,io)=>io.out(['Less, but better.','Finish one thing.','The simplest version usually works.','Take a short walk first.','Leave some space.'][Math.random()*5|0]+'\n')],
 exit:['close the terminal',()=>{throw new Exit()}]
};
for(const[k,v]of[['python3','python'],['node','js'],['man','help'],['nano','edit'],['bash','sh'],['ll','ls']])CMD[k]=k==='ll'?['ls -l',function(a,io){return CMD.ls[1].call(this,['-l',...a],io)}]:CMD[v];

/* ---------- the window ---------- */
APPS.terminal={n:'Terminal',i:'<path d="M10 14l10 10-10 10M24 35h14"/>',w:520,
 open(w){
  w.body.innerHTML='<div class="term"><pre aria-live="polite"></pre><form autocomplete="off"><span></span><input id="term-in" aria-label="Command" autocapitalize="none" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="send"><button hidden></button></form></div><div class="tkeys">'+[['tab','Tab'],['up','&uarr;','Previous command'],['down','&darr;','Next command'],['stop','Stop'],['|','|'],['/','/'],['-','-'],['~','~'],['"','"'],['$','$'],['>','&gt;'],['*','*']].map(k=>`<button data-k="${k[0].replace('"','&quot;')}" aria-label="${k[2]||k[1]}">${k[1]}</button>`).join('')+'</div>';
  const T=$('.term',w.body),pre=$('pre',w.body),inp=$('input',w.body),ps=$('form span',w.body);let hi=0,busy=false,more='',py=null,q='',qc='',raf=0,noteEl;
  const paint=()=>{raf=0;if(!q)return;let s=q;q='';if(s.length>60000)s='...\n'+s.slice(-60000);const e=document.createElement('span');if(qc)e.className=qc;e.textContent=s;pre.append(e);while(pre.childNodes.length>600)pre.firstChild.remove();T.scrollTop=1e7};
  const out=(s,c='')=>{if(c!==qc){paint();qc=c}q+=s;if(q.length>200000)q=q.slice(-100000);raf||=requestAnimationFrame(paint)};
  const cols=()=>{const m=document.createElement('span');m.textContent='0'.repeat(20);pre.append(m);const c=m.getBoundingClientRect().width/20;m.remove();return Math.floor((T.clientWidth-30)/(c||9))};
  const io=()=>({in:'',tty:true,out:s=>out(s),err:s=>out(s,'er')});
  const sh=new Shell({cols,err:s=>out(s,'er'),clear:()=>{q='';pre.textContent=''},note:s=>{noteEl?.remove();if(s){paint();noteEl=document.createElement('span');noteEl.className='in';noteEl.textContent=s;pre.append(noteEl);T.scrollTop=1e7}},
   python:async()=>{sh.ui.note('Loading Python...');try{py={w:await pyWorker(),buf:''}}finally{sh.ui.note('')}out('MicroPython. Type exit() to leave.\n','in')}});
  hi=sh.hist.length;sh.al={...S.set.alias};
  const prompt=()=>{ps.textContent=busy?'':more?'>':py?(py.buf?'...':'>>>'):sh.cwd.replace(/^\/home/,'~')+' $';T.scrollTop=1e7};
  const enter=async raw=>{const l=raw.replace(/[\u201c\u201d]/g,'"').replace(/[\u2018\u2019]/g,"'").replace(/\u2014/g,'--').replace(/\u00a0/g,' ');
   out((py?(py.buf?'... ':'>>> '):more?'> ':sh.cwd.replace(/^\/home/,'~')+' $ ')+l+'\n','in');
   if(l.trim()&&l!==sh.hist[sh.hist.length-1]){sh.hist.push(l);if(sh.hist.length>100)sh.hist.shift();setting({hist:[...sh.hist]})}hi=sh.hist.length;
   if(py){if(/^(exit|quit)\s*(\(\))?$/.test(l.trim())){py.w.terminate();py=null;return prompt()}
    if(py.buf?l.trim():/:\s*$|^@/.test(l)){py.buf+=l+'\n';return prompt()}const code=py.buf+l;py.buf='';if(!code.trim())return prompt();busy=true;prompt();sh.stop=false;
    try{await talkTo(sh,py.w,{code,repl:true,first:0},io())}catch{out('Stopped. Python was restarted.\n','er');try{py={w:await pyWorker(),buf:''}}catch(e){py=null;out(e.message+'\n','er')}}busy=false;return prompt()}
   let src=more?more+'\n'+l:l;const a=/^\s*(\S+)/.exec(src);if(!more&&a&&Object.hasOwn(sh.al,a[1])&&!src.startsWith('alias'))src=src.replace(a[1],()=>sh.al[a[1]]);more='';if(!src.trim())return prompt();
   busy=true;prompt();try{if(await sh.run(src,io())==='exit')return closeApp('terminal')}catch(e){if(e.more)more=src;else out(e.message+'\n','er')}busy=false;prompt()};
  const stop=()=>{if(busy)sh.cancel();else{out(ps.textContent+' '+inp.value+'^C\n','in');inp.value='';more='';if(py)py.buf='';prompt()}};
  const step=d=>{hi=Math.max(0,Math.min(sh.hist.length,hi+d));inp.value=sh.hist[hi]||'';inp.setSelectionRange(1e4,1e4)};
  const type=s=>{const a=inp.selectionStart??inp.value.length;inp.setRangeText(s,a,inp.selectionEnd??a,'end')};
  const tab=()=>{if(py)return type('    ');const c=inp.selectionStart??inp.value.length,L=inp.value.slice(0,c),wd=/[^\s|;&<>"']*$/.exec(L)[0],first=/(^|[|;&]\s*)$/.test(L.slice(0,L.length-wd.length))&&!wd.includes('/');let O;
   if(first)O=Object.keys(CMD).filter(k=>k.startsWith(wd)).map(k=>k+' ');else{const s=wd.lastIndexOf('/')+1,d=wd.slice(0,s),m=V.map();O=V.kids(sh.at(d||'.'),m).map(p=>p.split('/').pop()+(m.get(p).dir?'/':' ')).filter(n=>n.startsWith(wd.slice(s))).map(n=>d+n)}
   if(!O.length)return;let k=O[0];for(const o of O)while(!o.startsWith(k))k=k.slice(0,-1);if(k.length>wd.length)type(k.slice(wd.length));else if(O.length>1){out(ps.textContent+' '+inp.value+'\n','in');out(columns(O.map(o=>o.trim()),cols()))}};
  $('form',w.body).onsubmit=e=>{e.preventDefault();if(busy)return;const l=inp.value;inp.value='';enter(l)};
  inp.onkeydown=e=>{const c=e.ctrlKey&&e.key.toLowerCase();if(e.key==='ArrowUp'){e.preventDefault();step(-1)}else if(e.key==='ArrowDown'){e.preventDefault();step(1)}else if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();tab()}else if(c==='c'&&inp.selectionStart===inp.selectionEnd){e.preventDefault();stop()}else if(c==='l'){e.preventDefault();sh.ui.clear()}else if(c==='u'){e.preventDefault();inp.value=''}};
  const K=$('.tkeys',w.body);K.onpointerdown=e=>e.preventDefault();K.onmousedown=e=>e.preventDefault();
  K.onclick=e=>{const k=e.target.closest('button')?.dataset.k;if(!k)return;({tab,stop,up:()=>step(-1),down:()=>step(1)}[k]||(()=>type(k)))();if(k!=='stop'&&document.activeElement!==inp)inp.focus()};
  let dn=0;T.onpointerdown=()=>dn=T.scrollTop;T.onclick=()=>{if(!String(getSelection())&&Math.abs(T.scrollTop-dn)<4)inp.focus()};
  new ResizeObserver(()=>T.scrollTop=1e7).observe(T);
  out('openOS 1.2. Type help to see the commands.\n','in');prompt();return{close:()=>{sh.cancel();py?.w.terminate()}};
 }};
