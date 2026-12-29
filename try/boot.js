// Start-up: icons on the home screen, the lock screen, then the saved session.
{
 drawHome();syncApps();
 $('#home').onclick=e=>{const b=e.target.closest('[data-app]');if(b)openApp(b.dataset.app)};
 $('#now').onclick=lock;$('#b-home').onclick=goHome;$('#b-run').onclick=switcher;
 bus.addEventListener('set',tick);bus.addEventListener('fs',()=>{tick();syncApps()});
 tick();setInterval(tick,5000);addEventListener('resize',()=>tick());
 setTimeout(()=>$('#boot')?.remove(),1300);
 const start=d=>{for(const id of d?.open||[])if(APPS[id])openApp(id);beat();if(S.set.pin||(idleMin()&&!d?.open))lock()};
 const hot=null;
 hot?.snapshot?.(()=>({open:[...wins.values()].filter(w=>!w.el.hidden).sort((a,b)=>a.el.style.zIndex-b.el.style.zIndex).map(w=>w.id)}));
 hot?.ready?hot.ready(start):start(hot?.data);
 connect();
}
