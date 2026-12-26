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
const layout = document.querySelector('#layout-stage');
const layoutButtons = Array.from(document.querySelectorAll('[data-mode].segmented button, .segmented [data-mode]'));
const toggleLayout = document.querySelector('#make-book');
function selectLayout(mode) {
  layout.dataset.mode = mode;
  layoutButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
  document.querySelector('#layout-caption').textContent = mode === 'book' ? 'Кадры собраны в последовательный книжный разворот' : 'Все кадры расположены в исходной вертикальной ленте';
  toggleLayout.textContent = mode === 'book' ? 'Показать ленту' : 'Собрать разворот';
}
layoutButtons.forEach(button => button.addEventListener('click', () => selectLayout(button.dataset.mode)));
toggleLayout.addEventListener('click', () => selectLayout(layout.dataset.mode === 'book' ? 'strip' : 'book'));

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
  image.alt = 'Реальный экран Miranagi: ' + tab.textContent;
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
