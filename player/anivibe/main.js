(() => {
  'use strict';
  const base='https://anivibe.pro', partner='avp_3v4T32zW5Vu5';
  const byId=id=>document.getElementById(id);
  const title=byId('title'),status=byId('status'),controls=byId('controls'),select=byId('episode'),prev=byId('prev'),next=byId('next'),play=byId('play'),screen=byId('screen'),retry=byId('retry');
  const q=new URLSearchParams(location.hash.slice(1)), raw=q.get('id')||'';
  const valid=location.hash.length<=128 && [...q.keys()].length===1 && /^[1-9]\d{0,8}$/.test(raw);
  let pageFrom=1,nextFrom=null,history=[],busy=false,episodes=[],mountedEpisode=null,controller=null;
  function message(text,retryable=false){status.textContent=text;status.hidden=false;retry.hidden=!retryable;}
  function clear(){screen.replaceChildren();screen.hidden=true;mountedEpisode=null;}
  function updateButtons(){prev.disabled=busy||!history.length;next.disabled=busy||!nextFrom;play.disabled=busy||!episodes.length;select.disabled=busy;}
  async function get(path,signal){
    const res=await fetch(base+path,{credentials:'omit',cache:'no-store',redirect:'error',signal});
    if(!res.ok){const err=new Error('request');err.status=res.status;throw err;}
    return res.json();
  }
  function explain(e){return e.status===429?'Лимит AniVibe. Попробуйте позже.':e.status===404?'Тайтл недоступен в AniVibe.':e.status===451||e.status===403?'Просмотр ограничен поставщиком.':'Не удалось проверить AniVibe. Проверьте соединение.';}
  async function load(from=1,checkTitle=false){
    if(busy||!valid)return;busy=true;updateButtons();retry.hidden=true;message('Проверяем доступные серии…');controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),15000);
    try{
      if(checkTitle){
        const info=(await get('/api/v1/anime/'+raw,controller.signal)).data;
        if(!info||String(info.shikimori_id)!==raw||!info.restriction||info.restriction.restricted!==false){clear();controls.hidden=true;message('Просмотр ограничен поставщиком или доступность не подтверждена.');return;}
        title.textContent=String(info.title_ru||info.title_en||'Miranagi').slice(0,200);
      }
      const result=await get('/api/v1/anime/'+raw+'/episodes?from='+from+'&limit=25',controller.signal);
      if(!result||!Array.isArray(result.data)||result.data.length>5000||String(result.meta?.shikimori_id)!==raw)throw new Error('schema');
      const available=[...new Set(result.data.map(e=>e.episode).filter(e=>Number.isSafeInteger(e)&&e>=from&&e<=999999))].sort((a,b)=>a-b);
      const n=result.meta?.next_from;
      nextFrom=Number.isSafeInteger(n)&&n>from&&n<=999999?n:null;pageFrom=from;episodes=available;
      select.replaceChildren(...available.map(number=>{const el=document.createElement('option');el.value=String(number);el.textContent='Серия '+number;return el;}));
      controls.hidden=false;
      message(available.length?'Выберите серию. Озвучка и качество — в плеере AniVibe.':'На этой странице нет серий AniVibe.');
    }catch(e){episodes=[];nextFrom=null;controls.hidden=true;message(explain(e),e.status!==403&&e.status!==404&&e.status!==451&&e.status!==429);}
    finally{clearTimeout(timeout);busy=false;controller=null;updateButtons();}
  }
  prev.addEventListener('click',()=>{if(!busy&&history.length)load(history.pop());});
  next.addEventListener('click',()=>{if(!busy&&nextFrom){history.push(pageFrom);load(nextFrom);}});
  retry.addEventListener('click',()=>{history=[];load(1,true);});
  play.addEventListener('click',()=>{
    const ep=Number(select.value);if(busy||!episodes.includes(ep))return;
    if(mountedEpisode===ep)return;clear();
    const url=new URL('/partner-player/'+encodeURIComponent(partner)+'/'+raw,base);url.searchParams.set('episode',String(ep));
    const frame=document.createElement('iframe');frame.title='Официальный плеер AniVibe';frame.allow='autoplay; fullscreen; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';frame.src=url.href;
    screen.replaceChildren(frame);screen.hidden=false;mountedEpisode=ep;message('Серия '+ep+' · запуск и просмотр в плеере AniVibe.');
  });
  window.addEventListener('pagehide',()=>{controller?.abort();clear();});
  if(!valid){message('Откройте AniVibe из карточки аниме в Miranagi.');return;}
  load(1,true);
})();
