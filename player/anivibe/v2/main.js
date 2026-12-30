(() => {
  'use strict';
  const base='https://anivibe.pro', partner='avp_3v4T32zW5Vu5';
  const screen=document.getElementById('screen'), message=document.getElementById('status');
  const q=new URLSearchParams(location.hash.slice(1)), raw=q.get('id')||'';
  const valid=location.hash.length<=128 && [...q.keys()].length===1 && /^[1-9]\d{0,8}$/.test(raw);
  let pageFrom=1,nextFrom=null,history=[],busy=false,episodes=[],mountedEpisode=null,controller=null,frameTimer=null;
  let phase='loading',detail='Проверяем доступность AniVibe…';
  function state(p,text){phase=p;detail=text;message.textContent=text;message.hidden=p==='ready';}
  function clear(){clearTimeout(frameTimer);screen.replaceChildren();mountedEpisode=null;}
  async function get(path,signal){
    const res=await fetch(base+path,{credentials:'omit',cache:'no-store',redirect:'error',signal});
    if(!res.ok){const err=new Error('request');err.status=res.status;throw err;}
    return res.json();
  }
  function explain(e){return e.status===429?'Лимит AniVibe. Попробуйте позже.':e.status===404?'Тайтл недоступен в AniVibe.':e.status===451||e.status===403?'Просмотр ограничен поставщиком.':'Не удалось проверить AniVibe. Повторите попытку.';}
  function mount(ep){
    if(busy||!episodes.includes(ep))return false;
    if(mountedEpisode===ep)return true;
    clear();mountedEpisode=ep;state('frame','Подключаем плеер AniVibe…');
    const url=new URL('/partner-player/'+encodeURIComponent(partner)+'/'+raw,base);url.searchParams.set('episode',String(ep));
    const frame=document.createElement('iframe');frame.title='Официальный плеер AniVibe';frame.allow='autoplay; fullscreen; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
    frame.addEventListener('load',()=>{if(screen.contains(frame)){clearTimeout(frameTimer);state('ready','Плеер загружен. Запуск видео — в AniVibe.');}},{once:true});
    frame.addEventListener('error',()=>{if(screen.contains(frame)){clearTimeout(frameTimer);state('error','Не удалось загрузить плеер AniVibe.');}},{once:true});
    frameTimer=setTimeout(()=>{if(screen.contains(frame)&&phase==='frame')state('error','Плеер не ответил вовремя. Повторите загрузку.');},20000);
    frame.src=url.href;screen.append(frame);return true;
  }
  async function load(from=1,auto=false){
    if(busy||!valid)return;busy=true;state('loading','Проверяем доступные серии…');controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),15000);
    try{
      const info=(await get('/api/v1/anime/'+raw,controller.signal)).data;
      if(!info||String(info.shikimori_id)!==raw||!info.restriction||info.restriction.restricted!==false){
        clear();episodes=[];nextFrom=null;state('error','Просмотр ограничен поставщиком или доступность не подтверждена.');return;
      }
      const result=await get('/api/v1/anime/'+raw+'/episodes?from='+from+'&limit=25',controller.signal);
      if(!result||!Array.isArray(result.data)||result.data.length>5000||String(result.meta?.shikimori_id)!==raw)throw new Error('schema');
      const available=[...new Set(result.data.map(e=>e.episode).filter(e=>Number.isSafeInteger(e)&&e>=from&&e<=999999))].sort((a,b)=>a-b);
      const n=result.meta?.next_from;
      nextFrom=Number.isSafeInteger(n)&&n>from&&n<=999999?n:null;pageFrom=from;episodes=available;
      if(!available.length){clear();state('error','На этой странице нет серий AniVibe.');return;}
      if(auto){busy=false;mount(available[0]);}
      else state('ready','Выберите серию.');
    }catch(e){episodes=[];nextFrom=null;clear();state('error',explain(e));}
    finally{clearTimeout(timeout);busy=false;controller=null;}
  }
  window.MiranagiAniVibe=Object.freeze({
    schema:1,
    snapshot:()=>({schema:1,phase,message:detail,episodes:[...episodes],episode:mountedEpisode,next:nextFrom!==null,previous:history.length>0,busy}),
    choose:ep=>mount(ep),
    next:()=>{if(!busy&&nextFrom!==null){history.push(pageFrom);load(nextFrom);}},
    previous:()=>{if(!busy&&history.length)load(history.pop());},
  });
  window.addEventListener('pagehide',()=>{controller?.abort();clear();});
  if(!valid){state('error','Откройте AniVibe из карточки аниме в Miranagi.');return;}
  load(1,true);
})();
