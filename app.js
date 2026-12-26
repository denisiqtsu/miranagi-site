'use strict';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if ('IntersectionObserver' in window && !reduced) {
  document.documentElement.classList.add('js');
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: .12 });
  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
}
const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
const image = document.querySelector('#gallery-img');
const caption = document.querySelector('#gallery-caption');
const panel = document.querySelector('#gallery-panel');
const lightbox = document.querySelector('#lightbox');
const lightboxImg = document.querySelector('#lightbox-img');
const lightboxCaption = document.querySelector('#lightbox-caption');
function selectTab(tab, focus = false) {
  tabs.forEach(t => { t.setAttribute('aria-selected', String(t === tab)); t.tabIndex = t === tab ? 0 : -1; });
  image.src = '' + tab.dataset.image + '.webp';
  image.alt = 'Иллюстрация интерфейса Miranagi: ' + tab.textContent;
  document.querySelector('.gallery-frame').classList.toggle('reader', tab.dataset.image.startsWith('reader'));
  caption.textContent = tab.dataset.caption;
  panel.setAttribute('aria-labelledby', tab.id);
  if (focus) tab.focus();
}
tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', event => {
    let index = i;
    if (event.key === 'ArrowRight') index = (i + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') index = (i - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = tabs.length - 1;
    else return;
    event.preventDefault(); selectTab(tabs[index], true);
  });
});
document.querySelector('.gallery-frame').addEventListener('click', () => {
  lightboxImg.src = image.src;
  lightboxImg.alt = image.alt;
  lightboxCaption.textContent = caption.textContent;
  if (typeof lightbox.showModal === 'function') lightbox.showModal();
});
lightbox.addEventListener('click', event => { if (event.target === lightbox) lightbox.close(); });

/* Independent illustrative cylindrical paper mesh. It does not imitate app internals. */
const canvas = document.querySelector('#book-canvas');
const ctx = canvas.getContext('2d');
const range = document.querySelector('#flip-range');
const flip = document.querySelector('#flip-btn');
const reset = document.querySelector('#flip-reset');
const state = document.querySelector('#flip-state');
const story = new Image();
story.src = 'story.webp';
const W = 960, H = 540, PW = 342, PH = 345, CX = 480, CY = 270, STRIPS = 48;
let progress = 0, animation = 0, drag = null, pages = null;
const makeTexture = (list, number) => {
  const page = document.createElement('canvas');
  page.width = 684; page.height = 690;
  const c = page.getContext('2d');
  c.fillStyle = '#ede0c7'; c.fillRect(0,0,page.width,page.height);
  c.fillStyle = '#d6c6ab'; c.fillRect(8,8,2,674);
  list.forEach((n, i) => {
    const sh = story.naturalHeight / 6;
    const x = 20, y = 33 + i*201, w = 644, h = 183;
    c.drawImage(story, 8, n*sh + 7, story.naturalWidth-16, sh-13,x,y,w,h);
  });
  c.fillStyle='#594d3d';c.font='15px Georgia';c.textAlign='center';c.fillText(String(number).padStart(2,'0'),342,670);
  return page;
};
const basePage = (page, x) => {
  ctx.drawImage(page,x,CY-PH/2,PW,PH);
  const grad=ctx.createLinearGradient(x,0,x+PW,0);
  if(x<CX){grad.addColorStop(0,'rgba(45,34,24,.10)');grad.addColorStop(.9,'rgba(0,0,0,0)');grad.addColorStop(1,'rgba(42,35,20,.23)');}
  else {grad.addColorStop(0,'rgba(42,35,20,.23)');grad.addColorStop(.1,'rgba(0,0,0,0)');grad.addColorStop(1,'rgba(45,34,24,.07)');}
  ctx.fillStyle=grad;ctx.fillRect(x,CY-PH/2,PW,PH);
};
function triangle(img, src, dst) {
  const [a,b,c]=src, [p,q,r]=dst;
  const det=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  if(Math.abs(det)<.001)return;
  const A=((q.x-p.x)*(c.y-a.y)-(r.x-p.x)*(b.y-a.y))/det;
  const B=((q.y-p.y)*(c.y-a.y)-(r.y-p.y)*(b.y-a.y))/det;
  const C=((b.x-a.x)*(r.x-p.x)-(c.x-a.x)*(q.x-p.x))/det;
  const D=((b.x-a.x)*(r.y-p.y)-(c.x-a.x)*(q.y-p.y))/det;
  const center = {x:(p.x+q.x+r.x)/3,y:(p.y+q.y+r.y)/3};
  const expand = point => {
    const vx=point.x-center.x,vy=point.y-center.y, length=Math.hypot(vx,vy)||1;
    return {x:point.x+vx*.65/length,y:point.y+vy*.65/length};
  };
  const ep=expand(p),eq=expand(q),er=expand(r);
  ctx.save();ctx.beginPath();ctx.moveTo(ep.x,ep.y);ctx.lineTo(eq.x,eq.y);ctx.lineTo(er.x,er.y);ctx.closePath();ctx.clip();
  ctx.transform(A,B,C,D,p.x-A*a.x-C*a.y,p.y-B*a.x-D*a.y);
  ctx.drawImage(img,0,0);ctx.restore();
}
function render() {
  ctx.clearRect(0,0,W,H);
  const backdrop=ctx.createRadialGradient(CX, CY, 40,CX,CY,540);
  backdrop.addColorStop(0,'#3b5750');backdrop.addColorStop(1,'#0e1e21');ctx.fillStyle=backdrop;ctx.fillRect(0,0,W,H);
  if(!pages)return;
  ctx.save();ctx.shadowColor='#0009';ctx.shadowBlur=27;ctx.shadowOffsetY=14;
  ctx.fillStyle='#142a29';ctx.fillRect(CX-PW-6,CY-PH/2-5,PW*2+12,PH+10);ctx.restore();
  basePage(pages[0],CX-PW);basePage(pages[3],CX);
  if(progress<.002){basePage(pages[1],CX);return;}
  if(progress>.998){basePage(pages[2],CX-PW);return;}
  const points=[{x:0,z:0}], dx=PW/STRIPS;
  let xx=0,zz=0;
  for(let i=0;i<STRIPS;i++){
    const u=(i+.5)/STRIPS;
    const theta=Math.PI*progress + 1.65*Math.sin(Math.PI*progress)*(u-.43);
    xx+=Math.cos(theta)*dx; zz+=Math.sin(theta)*dx;
    points.push({x:xx,z:zz,theta});
  }
  const project=(point,y)=>{
    const perspective=1120/(1120-point.z*.58);
    return {x:CX+point.x*perspective, y:CY+(y-CY)*perspective-point.z*.11};
  };
  const slices=[];
  for(let i=0;i<STRIPS;i++){
    const p0=points[i],p1=points[i+1];
    const top=CY-PH/2, bottom=CY+PH/2;
    const quad=[project(p0,top),project(p1,top),project(p1,bottom),project(p0,bottom)];
    const front=(p1.x-p0.x)>=0;
    slices.push({i,quad,front,z:(p0.z+p1.z)/2,theta:p1.theta});
  }
  const separation=Math.sin(Math.PI*progress);
  ctx.save();ctx.globalAlpha=.2*separation;ctx.fillStyle='#000';ctx.filter='blur(12px)';
  ctx.beginPath();ctx.moveTo(CX,CY-PH/2);ctx.lineTo(CX+xx,CY-PH/2+zz*.13);ctx.lineTo(CX+xx,CY+PH/2+zz*.13);ctx.lineTo(CX,CY+PH/2);ctx.closePath();ctx.fill();ctx.restore();
  slices.sort((a,b)=>a.z-b.z);
  for(const s of slices){
    const t=s.front?pages[1]:pages[2], tw=t.width, th=t.height;
    const a=tw*s.i/STRIPS, b=tw*(s.i+1)/STRIPS;
    const x0=s.front?a:tw-a,x1=s.front?b:tw-b;
    const [p,q,r,v]=s.quad;
    triangle(t,[{x:x0,y:0},{x:x1,y:0},{x:x1,y:th}],[p,q,r]);
    triangle(t,[{x:x0,y:0},{x:x1,y:th},{x:x0,y:th}],[p,r,v]);
    ctx.save();ctx.fillStyle='rgba(28,32,28,'+(0.04+0.12*Math.abs(Math.sin(s.theta)))+')';
    ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.lineTo(r.x,r.y);ctx.lineTo(v.x,v.y);ctx.closePath();ctx.fill();
    ctx.restore();
  }
}
function setProgress(value) {
  progress=Math.max(0,Math.min(1,value));
  range.value=Math.round(progress*100);
  state.textContent=progress===0?'Лист 1':progress===1?'Лист 2':'Перелистывание · '+Math.round(progress*100)+'%';
  flip.textContent=progress===1?'Перелистнуть назад':'Перелистнуть';
  render();
}
function animateTo(target) {
  cancelAnimationFrame(animation);
  if(reduced){setProgress(target);return;}
  const from=progress,start=performance.now(),duration=850*Math.max(.2,Math.abs(target-from));
  function step(now){
    const t=Math.min(1,(now-start)/duration);
    const ease=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
    setProgress(from+(target-from)*ease);
    if(t<1)animation=requestAnimationFrame(step);
  }
  animation=requestAnimationFrame(step);
}
story.addEventListener('load',()=>{
  pages=[makeTexture([0,1,2],1),makeTexture([3,4,5],2),makeTexture([1,2,3],3),makeTexture([4,5,0],4)];
  render();
});
if(story.complete&&story.naturalWidth){pages=[makeTexture([0,1,2],1),makeTexture([3,4,5],2),makeTexture([1,2,3],3),makeTexture([4,5,0],4)];render();}
range.addEventListener('input',()=>{cancelAnimationFrame(animation);setProgress(range.value/100);});
flip.addEventListener('click',()=>animateTo(progress>.5?0:1));
reset.addEventListener('click',()=>animateTo(0));
canvas.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  cancelAnimationFrame(animation);drag={x:event.clientX,y:event.clientY,p:progress,id:event.pointerId};
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove',event=>{
  if(!drag||drag.id!==event.pointerId)return;
  const dx=drag.x-event.clientX, dy=drag.y-event.clientY;
  if(Math.abs(dx)>Math.abs(dy)*.8) setProgress(drag.p+dx/(canvas.getBoundingClientRect().width*.65));
});
function endDrag(event){
  if(!drag||drag.id!==event.pointerId)return;
  drag=null;animateTo(progress>=.5?1:0);
}
canvas.addEventListener('pointerup',endDrag);
canvas.addEventListener('pointercancel',endDrag);

/* Hero: continuous, time-based, two-sided paper mesh; no two-frame crossfade. */
(function setupHero(){
  const target=document.querySelector('#hero-book'), fallback=document.querySelector('.hero-reader');
  if(!target||!fallback||reduced)return;
  const g=target.getContext('2d',{alpha:false});
  if(!g)return;
  const N=84, width=1536, height=1160, cx=768, gap=14, pw=716, ph=1070, top=75;
  let frames=[], active=false, ready=false, start=0, frameHandle=0, pageIndex=0, lastPhase=-1, lastPage=-1;
  const scale=target.width/width;
  function load(src){return new Promise((resolve,reject)=>{const a=new Image();a.onload=()=>resolve(a);a.onerror=reject;a.src=src;});}
  function crop(im,x){const c=document.createElement('canvas');c.width=pw;c.height=ph;c.getContext('2d').drawImage(im,x,top,pw,ph,0,0,pw,ph);return c;}
  function draw(idx,t){
    const current=frames[idx], next=frames[(idx+1)%frames.length];
    g.setTransform(scale,0,0,scale,0,0);
    if(t<=0.00001){g.drawImage(current.image,0,0);return;}
    if(t>=0.99999){g.drawImage(next.image,0,0);return;}
    g.drawImage(current.image,0,0);
    g.drawImage(next.right,cx+gap,top);
    const wave=Math.sin(Math.PI*t),origin=cx+gap*Math.cos(Math.PI*t);
    const pts=[{x:0,z:0}], du=pw/N;
    let x=0,z=0;
    for(let i=0;i<N;i++){
      const u=(i+.5)/N;
      const theta=Math.PI*t+1.6*wave*(u-.48)+.22*wave*Math.sin(Math.PI*u);
      x+=Math.cos(theta)*du;z+=Math.sin(theta)*du;
      pts.push({x,z,theta});
    }
    const project=(point,y)=>{
      const perspective=2200/(2200-point.z*.26);
      return{x:origin+point.x*perspective,y:top+ph/2+(y-ph/2)*perspective-point.z*.03};
    };
    g.save();
    const shadow=g.createLinearGradient(origin-120,0,origin+210,0);
    shadow.addColorStop(0,'rgba(0,0,0,0)');shadow.addColorStop(.5,'rgba(0,0,0,'+(.35*wave)+')');shadow.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=shadow;g.fillRect(origin-120,top,330,ph);g.restore();
    const strips=[];
    for(let i=0;i<N;i++){
      const a=pts[i],b=pts[i+1];
      strips.push({i,z:(a.z+b.z)/2,front:b.x>=a.x,theta:b.theta,quad:[project(a,0),project(b,0),project(b,ph),project(a,ph)]});
    }
    strips.sort((a,b)=>a.z-b.z);
    for(const s of strips){
      const texture=s.front?current.right:next.left;
      const a=pw*s.i/N,b=pw*(s.i+1)/N;
      const sourceX=s.front?a:pw-b;
      const [p,q,r,w]=s.quad;
      const left=Math.min(p.x,q.x), band=Math.abs(q.x-p.x);
      const y=(p.y+q.y)/2, h=(r.y+w.y)/2-y;
      if(band<.14||h<=0)continue;
      // A subpixel-overlapped affine image strip eliminates triangle seams.
      g.drawImage(texture,sourceX,0,b-a,ph,left-.3,y,band+.6,h);
      g.fillStyle='rgba(12,21,20,'+(.10*Math.sin(s.theta)**2)+')';
      g.fillRect(left-.3,y,band+.6,h);

    }
  }
  const cycle=5100, hold=2450, turn=1750;
  function tick(now){
    if(!active||!ready)return;
    if(!start)start=now;
    let elapsed=now-start;
    if(elapsed>=cycle){pageIndex=(pageIndex+1)%frames.length;start=now;elapsed=0;}
    const raw=Math.max(0,Math.min(1,(elapsed-hold)/turn));
    const t=raw*raw*(3-2*raw);
    if(t!==lastPhase||pageIndex!==lastPage){draw(pageIndex,t);lastPhase=t;lastPage=pageIndex;}
    frameHandle=requestAnimationFrame(tick);
  }
  function toggle(value){if(value===active)return;active=value;if(active){start=0;frameHandle=requestAnimationFrame(tick);}else cancelAnimationFrame(frameHandle);}
  Promise.all(['reader-book.webp','reader-book-2.webp','reader-book-3.webp'].map(load)).then(images=>{
    frames=images.map(image=>({image,left:crop(image,38),right:crop(image,782)}));
    ready=true;draw(0,0);target.hidden=false;fallback.hidden=true;
    if('IntersectionObserver'in window){new IntersectionObserver(es=>toggle(es[0].isIntersecting&&!document.hidden),{threshold:.12}).observe(target);}
    else toggle(true);
    document.addEventListener('visibilitychange',()=>toggle(!document.hidden&&target.getBoundingClientRect().bottom>0&&target.getBoundingClientRect().top<innerHeight));
  }).catch(()=>{target.hidden=true;fallback.hidden=false;});
})();
