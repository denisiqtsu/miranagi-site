'use strict';
(() => {
  const ID=116275720, KEY='miranagi.analytics.consent.v1', TTL=180*24*60*60*1000;
  const banner=document.getElementById('analytics-consent');
  if(!banner)return;
  const close=banner.querySelector('[data-analytics-close]'), status=document.getElementById('analytics-status');
  const settings=[...document.querySelectorAll('[data-analytics-settings]')];
  let active=false, loaded=false, script=null, decision=readChoice();
  function readChoice(){
    try {
      const x=JSON.parse(localStorage.getItem(KEY) || 'null');
      return x && ['allow','deny'].includes(x.choice) && Number.isFinite(x.expiresAt) && x.expiresAt>Date.now() ? x.choice : null;
    }catch(_){return null;}
  }
  function writeChoice(choice){
    try{localStorage.setItem(KEY,JSON.stringify({choice,expiresAt:Date.now()+TTL}));}catch(_){}
  }
  function safeReferrer(){
    try{const u=new URL(document.referrer);return ['http:','https:'].includes(u.protocol)?u.origin+u.pathname:'';}catch(_){return '';}
  }
  function start(){
    if(active||decision!=='allow')return;
    active=true;
    window.ym=window.ym||function(){(window.ym.a=window.ym.a||[]).push(arguments);};
    window.ym.l=+new Date();
    script=document.createElement('script');
    script.async=true;script.src='https://mc.yandex.ru/metrika/tag.js?id='+ID;
    script.addEventListener('load',()=>{if(active)loaded=true;},{once:true});
    script.addEventListener('error',()=>{loaded=false;},{once:true});
    document.head.appendChild(script);
    window.ym(ID,'init',{ssr:true,clickmap:false,webvisor:false,trackLinks:false,referrer:safeReferrer(),url:location.origin+location.pathname,accurateTrackBounce:true});
  }
  function clearIdentifiers(){
    try{
      const names=document.cookie.split(';').map(x=>x.split('=')[0].trim()).filter(n=>n.startsWith('_ym_'));
      for(const name of names){document.cookie=name+'=; Max-Age=0; Path=/; SameSite=Lax; Secure';document.cookie=name+'=; Max-Age=0; Path=/; Domain='+location.hostname+'; SameSite=Lax; Secure';}
    }catch(_){}
    for(const storage of [()=>localStorage,()=>sessionStorage]){
      try{const s=storage();for(const key of Object.keys(s))if(key.startsWith('_ym_'))s.removeItem(key);}catch(_){}
    }
  }
  function revoke(){
    const wasActive=active;
    active=loaded=false;
    if(script){script.remove();script=null;}
    try{
      const counter=window['yaCounter'+ID];
      if(counter&&typeof counter.destruct==='function')counter.destruct();
    }catch(_){}
    clearIdentifiers();
    if(wasActive)location.reload();
  }
  function render(open){
    banner.hidden=!open;close.hidden=decision===null;
    status.textContent=decision==='allow'?'Текущий выбор: разрешено.':decision==='deny'?'Текущий выбор: отклонено.':'';
  }
  for(const b of settings){b.hidden=false;b.addEventListener('click',()=>{render(true);banner.querySelector('[data-analytics-choice="allow"]').focus();});}
  close.addEventListener('click',()=>{render(false);});
  for(const b of banner.querySelectorAll('[data-analytics-choice]')){
    b.addEventListener('click',()=>{
      decision=b.dataset.analyticsChoice;writeChoice(decision);render(false);
      if(decision==='allow')start();else revoke();
    });
  }
  window.addEventListener('storage',e=>{
    if(e.key!==KEY&&e.key!==null)return;
    decision=readChoice();if(decision==='allow'){render(false);start();}
    else{revoke();render(decision===null);}
  });
  document.addEventListener('click',e=>{
    if(!active||decision!=='allow'||readChoice()==='deny'||typeof window.ym!=='function'||e.defaultPrevented)return;
    const a=e.target.closest?.('a[href]');if(!a)return;
    let u;try{u=new URL(a.href);}catch(_){return;}
    if(u.origin!=='https://github.com'||!/^\/denisiqtsu\/miranagi-releases\/releases\/download\/v[0-9.]+\/Miranagi-[0-9.]+\.apk$/i.test(u.pathname))return;
    // Delay only an ordinary same-tab click and never block a download indefinitely.
    if(loaded&&e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&(!a.target||a.target==='_self')&&!a.hasAttribute('download')){
      e.preventDefault();let done=false;const go=()=>{if(!done){done=true;location.href=a.href;}};
      setTimeout(go,250);
      try{window.ym(ID,'reachGoal','apk_download',{},go);}catch(_){go();}
    }else{try{window.ym(ID,'reachGoal','apk_download');}catch(_){}}
  });
  render(decision===null);
  if(decision==='allow')start();
})();
