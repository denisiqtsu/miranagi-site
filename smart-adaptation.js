'use strict';
/* Original illustration of the adapted-layout principle, not the app's panel-detector. */
function smartGeometry(w,h,ratios){
  const wide=w>=740, pad=wide?26:14, innerH=h-64, sourceGap=wide?9:8;
  const total=ratios.reduce((sum,r)=>sum+1/r,0);
  const sw=Math.min(w*(wide?.24:.58), (innerH-5*sourceGap-12)/total, 190);
  const sc=wide?w*.205:w/2, sy=(h-(sw*total+5*sourceGap))/2+5;
  let y=sy;
  const source=ratios.map(r=>{const box={x:sc-sw/2,y,w:sw,h:sw/r};y+=box.h+sourceGap;return box;});
  const maxSpread=wide?w*.68-2*pad:w-2*pad, spine=wide?7:4;
  const pageH=Math.min(innerH-20,(maxSpread-spine)/2/.70);
  const pageW=pageH*.70, bc=wide?w*.64:w/2, py=(h-pageH)/2+7;
  const paper=[{x:bc-spine/2-pageW,y:py,w:pageW,h:pageH},{x:bc+spine/2,y:py,w:pageW,h:pageH}];
  const margin=wide?13:7, between=wide?8:5, bottom=wide?22:14;
  const book=[];
  for(let page=0;page<2;page++){
    const sub=ratios.slice(page*3,page*3+3), sheet=paper[page];
    const ww=Math.min(pageW-2*margin,(pageH-margin-bottom-2*between)/sub.reduce((a,r)=>a+1/r,0));
    const totalH=sub.reduce((a,r)=>a+ww/r,0)+2*between;
    let yy=sheet.y+margin+(pageH-margin-bottom-totalH)/2;
    for(const ratio of sub){
      const box={x:sheet.x+(pageW-ww)/2,y:yy,w:ww,h:ww/ratio};book.push(box);yy+=box.h+between;
    }
  }
  return {wide,w,h,source,book,paper,sc,bc,sy,sw,sourceGap};
}
function drawSmart(ctx,geom,images,phase,scan=0,pack=0){
  const {w,h,wide,source,book,paper,sc,bc,sy,sw,sourceGap}=geom;
  const mint='#b6f1e7', ink='#dceae3', muted='#91ada2', line='#a6ebd066';
  const rounded=(x,y,w,h,r=8)=>{ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);};
  const text=(s,x,y,color=muted,size=12,weight='400',align='center')=>{ctx.fillStyle=color;ctx.font=weight+' '+size+'px Arial, sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(s,x,y);};
  const mix=(a,b,t)=>a+(b-a)*t, ease=t=>1-Math.pow(1-Math.max(0,Math.min(1,t)),3);
  const bg=ctx.createRadialGradient(w*.52,h*.46,15,w*.52,h*.46,Math.max(w,h)*.75);
  bg.addColorStop(0,'#2b4240');bg.addColorStop(1,'#111f22');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  ctx.save();ctx.globalAlpha=.22;ctx.fillStyle='#82a99c';for(let x=10;x<w;x+=22)for(let y=10;y<h;y+=22)ctx.fillRect(x,y,1,1);ctx.restore();
  const topLabel=(s,x,on)=>text(s,x,21,on?mint:muted,wide?12:11,'700');
  if(wide){topLabel('ИСХОДНАЯ ЛЕНТА',sc,phase==='strip'||phase==='scan');topLabel('КНИЖНЫЙ РАЗВОРОТ',bc,phase==='pack'||phase==='book');}
  else topLabel(phase==='book'||phase==='pack'?'КНИЖНЫЙ РАЗВОРОТ':'ИСХОДНАЯ ЛЕНТА',w/2,true);
  const stripHeight=source.at(-1).y+source.at(-1).h-source[0].y, stripX=source[0].x-7,stripY=source[0].y-7;
  const alphaBook=phase==='book'?1:phase==='pack'?ease(pack):0;
  if(phase==='strip'||phase==='scan'||wide){
    ctx.save();ctx.globalAlpha=phase==='book'?.53:phase==='pack'?mix(1,.53,pack):1;
    rounded(stripX,stripY,sw+14,stripHeight+14,5);ctx.fillStyle='#d2c8b3';ctx.fill();
    ctx.restore();
  }
  if(wide||phase==='pack'||phase==='book'){
    ctx.save();ctx.globalAlpha=wide?Math.max(.26,alphaBook):alphaBook;
    for(let i=0;i<2;i++){
      const box=paper[i];rounded(box.x,box.y,box.w,box.h,5);
      if(alphaBook<.12){ctx.setLineDash([6,7]);ctx.strokeStyle='#88c8b8';ctx.lineWidth=1.2;ctx.stroke();ctx.setLineDash([]);}
      else{
        const grad=ctx.createLinearGradient(box.x,0,box.x+box.w,0);
        if(i===0){grad.addColorStop(0,'#e1d3b9');grad.addColorStop(.9,'#f4ead6');grad.addColorStop(1,'#aa9c7f');}
        else {grad.addColorStop(0,'#b3a68a');grad.addColorStop(.11,'#f4ead6');grad.addColorStop(1,'#dfd0b6');}
        ctx.fillStyle=grad;ctx.shadowColor='#0309088a';ctx.shadowBlur=15;ctx.shadowOffsetY=8;ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
        text(String(i+1),box.x+box.w/2,box.y+box.h-(wide?10:7),'#665e4e',wide?12:10,'400');
      }
    }
    if(alphaBook<.12&&wide)text('Место для разворота',bc,h/2,'#a9c8bd',13,'400');
    ctx.restore();
  }
  function panel(img,b,i,alpha=1,mark=true){
    if(!img||alpha<.005)return;
    ctx.save();ctx.globalAlpha=alpha;
    ctx.shadowColor='#0007';ctx.shadowBlur=phase==='pack'?7:2;ctx.shadowOffsetY=phase==='pack'?3:1;
    ctx.fillStyle='#171d1b';ctx.fillRect(b.x-1,b.y-1,b.w+2,b.h+2);ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    ctx.drawImage(img,b.x,b.y,b.w,b.h);
    if(mark){const size=Math.min(19,b.h*.38,b.w*.18);if(size>8){
      rounded(b.x+4,b.y+4,size+2,size+1,4);ctx.fillStyle='#102a29de';ctx.fill();text(String(i+1).padStart(2,'0'),b.x+4+(size+2)/2,b.y+4+(size+1)/2,'#d7f0e9',Math.min(10,size*.59),'700');}}
    ctx.restore();
  }
  if(phase==='strip'||phase==='scan')source.forEach((box,i)=>panel(images[i],box,i));
  if(phase==='pack'||phase==='book'){
    if(wide){const alpha=phase==='book'?.48:Math.max(0,(pack-.72)/.28)*.48;source.forEach((box,i)=>panel(images[i],box,i,alpha,false));}
    if(wide){text('→',w*.385,h*.5,mint,31,'400');}
    book.forEach((box,i)=>{
      const t=phase==='book'?1:ease(Math.max(0,Math.min(1,(pack-i*.045)/.775)));
      const a=source[i],lift=phase==='pack'?Math.sin(t*Math.PI)*(wide?11:7):0;
      const b={x:mix(a.x,box.x,t),y:mix(a.y,box.y,t)-lift,w:mix(a.w,box.w,t),h:mix(a.h,box.h,t)};
      panel(images[i],b,i);
    });
  }
  if(phase==='scan'||phase==='strip'){
    const scanY=sy+stripHeight*scan;
    for(let i=0;i<source.length-1;i++){
      const y=source[i].y+source[i].h+sourceGap/2;
      if(phase==='scan'&&scanY>=y){
        ctx.save();ctx.setLineDash([4,3]);ctx.lineWidth=1.5;ctx.strokeStyle=mint;
        ctx.beginPath();ctx.moveTo(stripX-11,y);ctx.lineTo(stripX+sw+25,y);ctx.stroke();ctx.setLineDash([]);
        ctx.fillStyle=mint;ctx.beginPath();ctx.arc(stripX+sw+25,y,3,0,Math.PI*2);ctx.fill();ctx.restore();
      }
    }
    if(phase==='scan'){
      const glow=ctx.createLinearGradient(0,scanY-17,0,scanY+17);glow.addColorStop(0,'#a7f2df00');glow.addColorStop(.5,'#a7f2df44');glow.addColorStop(1,'#a7f2df00');
      ctx.fillStyle=glow;ctx.fillRect(stripX-10,scanY-17,sw+34,34);
      ctx.strokeStyle='#b6f1e7';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(stripX-10,scanY);ctx.lineTo(stripX+sw+24,scanY);ctx.stroke();
      const detected=source.slice(0,-1).filter(b=>b.y+b.h+sourceGap/2<=scanY).length;
      const label=detected+' / 5 границ';
      if(wide){rounded(sc+sw/2+21,Math.min(h-53,Math.max(35,scanY-12)),100,25,6);ctx.fillStyle='#163332';ctx.fill();text(label,sc+sw/2+71,Math.min(h-53,Math.max(35,scanY-12))+12,mint,11,'700');}
      else text(label,w/2,h-16,mint,12,'700');
    }else if(wide){text('6 фрагментов',sc,h-17,'#b9d1c7',12,'400');}
  }
  if(phase==='book'){if(wide)text('6 фрагментов',sc,h-16,'#a2b9ae',12,'400');text('2 страницы · без искажения',bc,h-17,mint,wide?13:12,'700');}
}
(function setupSmartDemo(){
  const canvas=document.querySelector('#smart-canvas');
  if(!canvas)return;
  const ctx=canvas.getContext('2d'), stage=document.querySelector('#smart-demo'), caption=document.querySelector('#smart-caption');
  const strip=document.querySelector('#mode-strip'),book=document.querySelector('#mode-book'), replay=document.querySelector('#make-book');
  const steps=[...stage.querySelectorAll('[data-smart-step]')], reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shots=[],ratios=[],geometry=null,phase='strip',scan=0,pack=0,handle=0,started=false,manual=false,visible=false;
  const applyStep=n=>steps.forEach((el,i)=>{el.classList.toggle('selected',i===n);el.classList.toggle('done',i<n);});
  function state(which){
    phase=which;
    strip.setAttribute('aria-pressed',String(which==='strip'||which==='scan'));
    book.setAttribute('aria-pressed',String(which==='pack'||which==='book'));
    applyStep(which==='strip'?0:which==='scan'?1:2);
    caption.textContent={
      strip:'Исходная лента · 6 фрагментов разной высоты',
      scan:'Анализ свободных промежутков между кадрами',
      pack:'Подбор размеров и компоновка книжных страниц',
      book:'6 фрагментов → 2 страницы · пропорции сохранены'
    }[which];
    replay.textContent=which==='strip'?'Запустить анализ':which==='book'?'Повторить анализ':'Перезапустить';
  }
  function paint(){if(!geometry||shots.length!==6)return;drawSmart(ctx,geometry,shots,phase,scan,pack);}
  function resize(){
    const r=canvas.getBoundingClientRect();if(r.width<10||r.height<10)return;
    const dpr=Math.min(devicePixelRatio||1,2), w=Math.floor(r.width),h=Math.floor(r.height);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
    geometry=smartGeometry(w,h,ratios);paint();
  }
  function cancel(){cancelAnimationFrame(handle);handle=0;}
  function showStrip(){cancel();scan=0;pack=0;state('strip');paint();}
  function start(){
    if(shots.length!==6)return;
    cancel();started=true;scan=0;pack=0;
    if(reduced){state('book');scan=1;pack=1;paint();return;}
    state('scan');
    const began=performance.now(),scanTime=1500, pause=280, moveTime=1450;
    function frame(now){
      const t=now-began;
      if(t<scanTime+pause){scan=Math.min(1,t/scanTime);paint();}
      else if(t<scanTime+pause+moveTime){if(phase!=='pack'){state('pack');}pack=(t-scanTime-pause)/moveTime;paint();}
      else {pack=1;state('book');paint();handle=0;return;}
      handle=requestAnimationFrame(frame);
    }
    handle=requestAnimationFrame(frame);
  }
  strip.addEventListener('click',()=>{manual=true;showStrip();});
  book.addEventListener('click',()=>{manual=true;if(phase!=='book')start();});
  replay.addEventListener('click',()=>{manual=true;start();});
  function load(n){return new Promise((ok,fail)=>{const a=new Image();a.onload=()=>ok(a);a.onerror=fail;a.src='adapt-panel-'+String(n).padStart(2,'0')+'.webp';});}
  Promise.all([1,2,3,4,5,6].map(load)).then(imgs=>{
    shots=imgs;ratios=imgs.map(i=>i.naturalWidth/i.naturalHeight);resize();
    if('ResizeObserver'in window)new ResizeObserver(resize).observe(canvas);else window.addEventListener('resize',resize);
    if('IntersectionObserver'in window){
      new IntersectionObserver(entries=>{
        visible=entries[0].isIntersecting;
        if(visible&&!started&&!manual){start();}
        if(!visible&&handle){cancel();if(phase==='scan'||phase==='pack'){pack=1;state('book');paint();}}
      },{threshold:.35}).observe(canvas);
    }
  }).catch(()=>{caption.textContent='Не удалось загрузить иллюстрации.';replay.disabled=true;});
})();
