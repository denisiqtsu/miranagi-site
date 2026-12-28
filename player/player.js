(() => {
  'use strict';
  const API = 'https://d5dpfnlgnq45mubvpfup.pzzsjmlr.apigw.yandexcloud.net';
  const ORIGIN = 'https://kodikplayer.com';
  const status = document.getElementById('status');
  const statusText = document.getElementById('status-text');
  const retry = document.getElementById('retry');
  const mount = document.getElementById('frame-container');
  const MAX_EVENTS = 180;
  let frame = null, config = null, generation = 0, pending = null;
  let seq = 0, queue = [], confirmed = null, position = null, duration = null, started = false, inFlight = false;
  const finite = (n,min,max) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
  const int = (n,min,max) => finite(n,min,max) && Number.isInteger(n);
  const scalar = n => n === null || int(n,-999,999999) || (typeof n === 'string' && /^-?\d{1,6}(?:[.-]\d{1,6})?$/.test(n));
  const bounded = (v,n) => typeof v === 'string' && v.length <= n ? v : null;
  function readConfig() {
    if (!location.hash || location.hash.length > 512) return null;
    const params = new URLSearchParams(location.hash.slice(1));
    const allowed = new Set(['recordId','session','season','episode','startFrom']);
    for (const [k] of params) if (!allowed.has(k) || params.getAll(k).length !== 1) return null;
    const recordId=params.get('recordId'), session=params.get('session');
    if (!/^(?:serial|movie)-\d{1,12}$/.test(recordId||'') || !/^[A-Za-z0-9_-]{16,80}$/.test(session||'')) return null;
    const rawSeason=params.get('season'), rawEpisode=params.get('episode'), rawStart=params.get('startFrom');
    if (rawSeason!==null && !/^-?\d{1,3}$/.test(rawSeason)) return null;
    if (rawEpisode!==null && !/^\d{1,6}$/.test(rawEpisode)) return null;
    if (rawStart!==null && !/^\d{1,5}(?:\.\d{1,3})?$/.test(rawStart)) return null;
    const start=rawStart===null?null:Number(rawStart);
    if (start!==null && !finite(start,0,86400)) return null;
    return {recordId,session,season:rawSeason===null?null:Number(rawSeason),episode:rawEpisode===null?null:Number(rawEpisode),startFrom:start};
  }
  function emit(type,key,value) {
    if (!config) return;
    const event={schema:1,type,key,value,session:config.session,recordId:config.recordId,seq:++seq,at:Date.now()};
    queue.push(event); if(queue.length>MAX_EVENTS) queue.shift();
    // Android should inject this object only into the registered HTTPS origin, main frame checked natively.
    try { if (window.MiranagiNative && typeof window.MiranagiNative.postMessage==='function') window.MiranagiNative.postMessage(JSON.stringify(event)); } catch (_) { /* polling still works */ }
  }
  function show(text,canRetry=false) {statusText.textContent=text;status.hidden=false;mount.hidden=true;retry.hidden=!canRetry;}
  function clean() {
    ++generation;if(pending) pending.abort(); pending=null; inFlight=false;
    if(frame) frame.remove(); frame=null;mount.hidden=true;
    seq=0;queue=[];confirmed=null;position=null;duration=null;started=false;
  }
  function validateEmbed(data,c) {
    if(!data || data.schema!==1 || data.stale!==false || data.provider!=='kodik' || data.recordId!==c.recordId || data.playbackMode!=='official_iframe' || data.availability!=='available') return null;
    if(typeof data.embedUrl!=='string' || data.embedUrl.length>1000) return null;
    let url;try{url=new URL(data.embedUrl);}catch(_){return null;}
    if(url.origin!==ORIGIN || url.username || url.password || url.search || url.hash || !/^\/(?:serial|video|season|seria)\/\d+\/[A-Za-z0-9_-]+\/[A-Za-z0-9]+\/?$/.test(url.pathname))return null;
    const series=url.pathname.startsWith('/serial/')||url.pathname.startsWith('/season/');
    if(series && c.season!==null)url.searchParams.set('season',String(c.season));
    if(series && c.episode!==null)url.searchParams.set('episode',String(c.episode));
    // start_from is only a saved position from an explicit Continue action; the provider may ignore it if another episode is selected.
    if(c.startFrom!==null && (!series || (c.season!==null && c.episode!==null)))url.searchParams.set('start_from',String(c.startFrom));
    return url;
  }
  function errorText(code) {
    if (code===451||code===422) return 'Этот вариант сейчас недоступен. Выберите другой доступный вариант в Miranagi.';
    if(code===429)return 'Достигнут лимит тестового сервера. Попробуйте позже.';
    if(code===404)return 'Вариант не найден. Обновите карточку аниме.';
    return 'Не удалось открыть плеер. Проверьте соединение и попробуйте позже.';
  }
  async function open() {
    if(!config||inFlight||frame)return;
    const c=config, g=generation;inFlight=true;pending=new AbortController();const controller=pending;const timeout=setTimeout(()=>controller.abort(),25000);
    show('Подключение к официальному плееру Kodik…');emit('wrapper','loading',null);
    try {
      const endpoint=new URL('/v1/playback',API);endpoint.searchParams.set('recordId',c.recordId);
      // A simple HTTPS GET; no custom headers, credentials, proxy, or duplicate native request.
      const response=await fetch(endpoint.toString(),{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal,referrerPolicy:'strict-origin-when-cross-origin'});
      if(g!==generation)return;
      if(!response.ok){show(errorText(response.status),response.status!==451&&response.status!==422&&response.status!==404&&response.status!==429);emit('wrapper','error',{status:response.status,code:'playback_unavailable'});return;}
      const data=await response.json();if(g!==generation)return;
      const url=validateEmbed(data,c);if(!url){show('Ссылка плеера недоступна или ограничена.');emit('wrapper','error',{status:422,code:'invalid_official_embed'});return;}
      frame=document.createElement('iframe');frame.title='Официальный плеер Kodik';frame.allow='autoplay; fullscreen; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
      frame.addEventListener('load',()=>{if(g===generation)emit('wrapper','frame_loaded',null);});
      frame.src=url.href;mount.replaceChildren(frame);status.hidden=true;mount.hidden=false;emit('wrapper','iframe_mounted',null);
    } catch (e) {if(g===generation){show(errorText(0),true);emit('wrapper','error',{status:0,code:'network_error'});}}
    finally{clearTimeout(timeout);if(g===generation){inFlight=false;pending=null;}}
  }
  const keys=new Set(['kodik_player_play','kodik_player_pause','kodik_player_seek','kodik_player_time_update','kodik_player_time','kodik_player_duration_update','kodik_player_video_started','kodik_player_video_ended','kodik_player_volume_change','kodik_player_current_episode','kodik_player_speed_change','kodik_player_skip_button','kodik_player_enter_pip','kodik_player_exit_pip']);
  function onMessage(event) {
    if(!frame||event.origin!==ORIGIN||event.source!==frame.contentWindow||!event.data||typeof event.data!=='object'||Array.isArray(event.data))return;
    const {key,value}=event.data;if(!keys.has(key))return;
    let v=null;
    if (key==='kodik_player_time_update'||key==='kodik_player_time'||key==='kodik_player_duration_update') {if(!finite(value,0,86400))return;v=value;if(key==='kodik_player_duration_update')duration=value;else position=value;}
    else if(key==='kodik_player_seek'){if(!value||!finite(value.time,0,86400))return;v={time:value.time};position=value.time;}
    else if(key==='kodik_player_current_episode'){
      if(!value||!scalar(value.episode)||!scalar(value.season))return;
      const translation=value.translation||{};v={episode:value.episode,season:value.season,translation:{id:int(translation.id,0,99999999)?translation.id:null,title:bounded(translation.title,160)}};confirmed=v;
    } else if(key==='kodik_player_volume_change'){if(!value||!finite(value.volume,0,1)||typeof value.muted!=='boolean')return;v={volume:value.volume,muted:value.muted};}
    else if(key==='kodik_player_speed_change'){if(!value||!finite(value.speed,.25,2))return;v={speed:value.speed};}
    else if(key==='kodik_player_skip_button'){if(!value||!bounded(value.title,160))return;v={title:value.title};}
    if(key==='kodik_player_video_started')started=true;
    if(key==='kodik_player_video_ended')started=false;
    emit('kodik',key,v);
  }
  window.addEventListener('message',onMessage);
  function command(session,c) {
    if(!config||session!==config.session||!frame||!c||typeof c!=='object'||Array.isArray(c))return false;
    let v={method:c.method};
    switch(c.method){
      case 'play':if(!started)return false;break; // Initial Play must be a real click inside the official player.
      case 'pause': case 'get_time': case 'mute': case 'unmute': case 'exit_pip':break;
      case 'seek':if(!started||!finite(c.seconds,0,86400)||(duration!==null&&c.seconds>duration))return false;v.seconds=c.seconds;break;
      case 'volume':if(!finite(c.volume,0,1))return false;v.volume=c.volume;break;
      case 'speed':if(!finite(c.speed,.25,2))return false;v.speed=c.speed;break;
      case 'change_episode':if(!int(c.episode,0,999999))return false;v.episode=c.episode;if(c.season!==null&&c.season!==undefined){if(!int(c.season,-999,999))return false;v.season=c.season;}if(c.without_reload===true)v.without_reload=true;break;
      default:return false; // No arbitrary JS, URLs, ad commands, or initial autoplay/PiP.
    }
    frame.contentWindow.postMessage({key:'kodik_player_api',value:v},ORIGIN);
    if(v.method==='change_episode'){started=false;position=null;duration=null;confirmed=null;}
    return true;
  }
  window.MiranagiPlayer=Object.freeze({
    schema:1,
    drainEvents(session){if(!config||session!==config.session)return [];const result=queue;queue=[];return result;},
    getState(session){if(!config||session!==config.session)return null;return {schema:1,recordId:config.recordId,session,iframeMounted:!!frame,started,confirmed,position,duration,seq};},
    command
  });
  function navigate(){clean();config=readConfig();if(!config){show('Выберите аниме в приложении Miranagi, чтобы открыть официальный плеер.');return;}open();}
  retry.addEventListener('click',()=>open());window.addEventListener('hashchange',navigate);navigate();
})();
