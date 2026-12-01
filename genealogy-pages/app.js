const el=id=>document.getElementById(id);
const W=600,H=894;
let images=[],seed=1903,rand,request=0,active='home';
function randomSource(value){return ()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296}}
function sheet(){const c=document.createElement('canvas');c.width=W;c.height=H;return c}
function loadImage(url){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=url})}
const effects=['부분 확대','흑백 복사','듀오톤 색 변형','망점 인쇄','좌우 반전','농도 조절','음화 반전','판 어긋남','픽셀 확대','띠 교차합성'];
function transform(src,method){
 const out=sheet(),ctx=out.getContext('2d'),v=rand();
 ctx.drawImage(src,0,0);
 if(method===0){
  const scale=.34+.32*v;ctx.drawImage(src,rand()*W*(1-scale),rand()*H*(1-scale),W*scale,H*scale,0,0,W,H);
 }else if(method===4){
  ctx.translate(W,0);ctx.scale(-1,1);ctx.drawImage(src,0,0);
 }else if(method===8){
  const mini=document.createElement('canvas');mini.width=10+Math.floor(v*12);mini.height=Math.round(mini.width*H/W);
  mini.getContext('2d').drawImage(src,0,0,mini.width,mini.height);ctx.imageSmoothingEnabled=false;ctx.drawImage(mini,0,0,W,H);
 }else if(method===9){
  const step=12+Math.floor(v*25);
  ctx.translate(W,0);ctx.scale(-1,1);
  for(let y=0;y<H;y+=step*2){const h=Math.min(step,H-y);ctx.drawImage(src,0,y,W,h,0,y,W,h)}
 }else{
  const data=ctx.getImageData(0,0,W,H),d=data.data;
  if(method===3){
   ctx.fillStyle='#faf9ee';ctx.fillRect(0,0,W,H);ctx.fillStyle='#171717';
   const step=5+Math.floor(v*5);
   for(let y=0;y<H;y+=step)for(let x=0;x<W;x+=step){const i=4*(y*W+x),l=(.3*d[i]+.59*d[i+1]+.11*d[i+2])/255;ctx.beginPath();ctx.arc(x,y,step*.68*Math.sqrt(1-l),0,Math.PI*2);ctx.fill()}
  }else{
   const palettes=[[[27,13,136],[255,132,32]],[[126,0,83],[181,255,160]],[[0,45,99],[255,224,16]]];
   const [lo,hi]=palettes[Math.floor(v*palettes.length)];
   const old=method===7?d.slice():null,shift=8+Math.floor(v*15);
   let mean=0;
   if(method===5){for(let i=0;i<d.length;i+=4)mean+=(d[i]*.3+d[i+1]*.59+d[i+2]*.11)/(W*H)}
   for(let i=0;i<d.length;i+=4){
    const l=(d[i]*.3+d[i+1]*.59+d[i+2]*.11)/255;
    if(method===1){d[i]=d[i+1]=d[i+2]=Math.round(255*l)}
    if(method===2){for(let k=0;k<3;k++)d[i+k]=lo[k]+(hi[k]-lo[k])*l}
    if(method===5){const lighten=mean<127;const level=lighten?105+150*Math.sqrt(l):150*l*l;d[i]=d[i+1]=d[i+2]=level}
    if(method===6){for(let k=0;k<3;k++)d[i+k]=255-d[i+k]}
    if(method===7){const x=(i/4)%W;d[i]=old[i+4*(Math.min(W-1,x+shift)-x)];d[i+2]=old[i+4*(Math.max(0,x-shift)-x)+2]}
   }
   ctx.putImageData(data,0,0);
  }
 }
 return out;
}
async function generate(im,token,nextSeed){
 const random=randomSource(nextSeed),tree=growTree(random),next=[];
 const root=sheet(),ctx=root.getContext('2d');ctx.fillStyle='#eee';ctx.fillRect(0,0,W,H);
 const ratio=Math.min(W/im.width,H/im.height);ctx.drawImage(im,(W-im.width*ratio)/2,(H-im.height*ratio)/2,im.width*ratio,im.height*ratio);
 for(const [id,node] of tree.entries()){
  let canvas=root,method=-1,title='출발 도판',url,ext='png';
  if(node.branch==='save'){
   const previous=next[node.parent].canvas;
   const png=random()<.25,quality=.05+.70*random();
   ext=png?'png':'jpg';
   url=previous.toDataURL(png?'image/png':'image/jpeg',quality);
   const decoded=await loadImage(url);
   if(token!==request)return false;
   canvas=sheet();canvas.getContext('2d').drawImage(decoded,0,0);
   title=png?'PNG 무손실 저장':'JPEG 저장 · 품질 '+Math.round(quality*100)+'%';
  }else if(id){
   const parent=next[node.parent],used=parent.children.filter(i=>next[i]).map(i=>next[i].method);
   const choices=effects.map((_,i)=>i).filter(i=>i!==parent.method&&!used.includes(i));
   method=choices[Math.floor(random()*choices.length)];rand=random;canvas=transform(parent.canvas,method);title=effects[method];
  }
  if(node.branch==='save' && node.parent>0){const old=next[node.parent].canvas;old.width=1;old.height=1;next[node.parent].canvas=null}
  next.push({...node,id,canvas,method,parents:id?[node.parent]:[],title,ext,url:url||canvas.toDataURL('image/png')});
 }
 for(const n of next){if(n.canvas){n.canvas.width=1;n.canvas.height=1;n.canvas=null}}
 images=next;return true;
}
let ready=false,overview=true,plotWidth=0,plotHeight=0;
const freshSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
function notice(text){el('status').hidden=!text;el('status').textContent=text}
function actions(branch){const a=document.createElement('aside');a.className='actions';a.innerHTML=`<button data-download="${branch}">전체 족보 다운로드</button><button data-new="${branch}">새로운 족보 만들기</button>`;return a}
function showTree(){
 const strip=el('strip');strip.replaceChildren();
 for(const im of images.filter(n=>n.branch!=='digital')){
 const b=document.createElement('button');b.className='saveNode';b.innerHTML='<img alt=""><small></small>';b.firstChild.src=im.url;b.firstChild.alt=im.id?im.depth+'회 저장한 모나리자':'원본 모나리자';b.lastChild.textContent=im.id?im.depth+' / 100 · '+im.title:'원본';b.onclick=()=>select(im.id);strip.append(b)
 }strip.append(actions('save'));render();strip.scrollLeft=0;syncStripNav();
}
function render(resetCamera=true){
 const digital=images.filter(n=>n.branch==='digital');const root={...images[0],row:digital[0].row};const all=[root,...digital];
 plotWidth=80+Math.max(...all.map(n=>n.depth))*270+150;plotHeight=80+(1+Math.max(...all.map(n=>n.row)))*290;
 el('plot').style.width=plotWidth+'px';el('plot').style.height=plotHeight+'px';el('nodes').replaceChildren();el('lines').replaceChildren();el('lines').setAttribute('width',plotWidth);el('lines').setAttribute('height',plotHeight);
 all.forEach(n=>{n.x=35+n.depth*270;n.y=30+n.row*290});
 for(const im of all){if(im.id){const par=im.parent===0?root:images[im.parent],path=document.createElementNS('http://www.w3.org/2000/svg','path');const x=par.x+150,y=par.y+112,tx=im.x,ty=im.y+112,m=(x+tx)/2;path.setAttribute('d',`M${x} ${y} H${m} V${ty} H${tx}`);path.setAttribute('fill','none');path.setAttribute('stroke','black');path.setAttribute('stroke-width','2');path.dataset.child=im.id;el('lines').append(path)}
 const b=document.createElement('button');b.className='node';b.style.left=im.x+'px';b.style.top=im.y+'px';b.dataset.id=im.id;b.innerHTML='<img alt=""><small></small>';b.firstChild.src=im.url;b.firstChild.alt=im.title;b.lastChild.textContent=im.id?im.depth+'세대 · '+im.title:'출발 도판';b.onclick=()=>select(im.id);el('nodes').append(b);
 }if(resetCamera)fit();else drawCamera();
}
let scale=1, offsetX=0, offsetY=0;
function cameraBounds(size, extent){
 const margin=size*.5;
 return {min:size-extent*scale-margin,max:margin};
}
function cameraAxis(id,size,extent,offset){
 const bounds=cameraBounds(size,extent);
 if(bounds.min>=bounds.max){bounds.min=(size-extent*scale)/2-size*.25;bounds.max=bounds.min+size*.5}
 const pos=Math.max(bounds.min,Math.min(bounds.max,offset)), input=el(id);
 input.value=Math.round(1000*(bounds.max-pos)/(bounds.max-bounds.min));
 return {pos,bounds};
}
function drawCamera(){
 const v=el('viewport');
 if(!v.clientWidth || !v.clientHeight)return;
 offsetX=cameraAxis('mapX',v.clientWidth,plotWidth,offsetX).pos;
 offsetY=cameraAxis('mapY',v.clientHeight,plotHeight,offsetY).pos;
 el('plot').style.transform='translate('+offsetX+'px,'+offsetY+'px) scale('+scale+')';
}
function fit(all=false){
 if(active!=='digital'||!plotWidth)return;
 const v=el('viewport'), w=v.clientWidth,h=v.clientHeight;
 const root=el('nodes').firstElementChild;
 if(all){
   scale=Math.min((w-20)/plotWidth,(h-20)/plotHeight);
   offsetX=(w-plotWidth*scale)/2;offsetY=(h-plotHeight*scale)/2;
 }else{
   scale=Math.min(w/330,h/255);
   offsetX=w- (305+36)*scale;
   offsetX=Math.min(18,offsetX);
   offsetY=h/2-(parseFloat(root.style.top)+112)*scale;
 }
 drawCamera();
}
function zoomAt(factor,x,y){
 const next=Math.min(8,Math.max(.08,scale*factor)),ratio=next/scale;
 offsetX=x-(x-offsetX)*ratio;offsetY=y-(y-offsetY)*ratio;scale=next;drawCamera();
}
function bytes(url){
 const raw=atob(url.slice(url.indexOf(',')+1)), data=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i);
 return data;
}
let singleUrl='';
function select(id){const im=images[id];el('detailImg').src=im.url;el('parentFigure').hidden=!id;if(id)el('parentImg').src=images[im.parent].url;el('detailTitle').textContent=im.title;if(singleUrl)URL.revokeObjectURL(singleUrl);singleUrl=URL.createObjectURL(new Blob([bytes(im.url)],{type:im.ext==='jpg'?'image/jpeg':'image/png'}));el('singleDownload').href=singleUrl;el('singleDownload').download=`mona-${seed}-${String(id).padStart(3,'0')}.${im.ext}`;el('detail').showModal()}
function route(){active=location.hash.slice(1);if(!['save','digital'].includes(active))active='home';el('home').hidden=active!=='home';el('savePage').hidden=active!=='save';el('digitalPage').hidden=active!=='digital';if(ready)fit();syncStripNav()}
async function start(s){ready=false;paused=false;syncGrowthButton();notice('계보를 만드는 중…');document.querySelectorAll('[data-new],[data-download]').forEach(b=>b.disabled=true);try{const token=++request,im=await loadImage('origin.jpg');if(!await generate(im,token,s))return;seed=s;growthRandom=randomSource(seed);ready=true;syncGrowthButton();showTree();prepareArchives();try{localStorage.setItem('mona-genealogy-v2',String(seed))}catch{}notice('')}catch(e){notice('이미지를 불러오지 못했어요. 새로고침해 주세요.')}finally{document.querySelectorAll('[data-new],[data-download]').forEach(b=>b.disabled=false)}}
// Uncompressed ZIP preserves the exact encoded JPEG/PNG bytes.
const crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function crc32(a){let c=0xffffffff;for(const b of a)c=crcTable[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0}
function zip(files){const chunks=[],central=[];let offset=0;const enc=new TextEncoder();for(const [name,data]of files){const n=enc.encode(name),crc=crc32(data),h=new Uint8Array(30+n.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,n.length,true);h.set(n,30);chunks.push(h,data);const c=new Uint8Array(46+n.length),d=new DataView(c.buffer);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint32(16,crc,true);d.setUint32(20,data.length,true);d.setUint32(24,data.length,true);d.setUint16(28,n.length,true);d.setUint32(42,offset,true);c.set(n,46);central.push(c);offset+=h.length+data.length}const size=central.reduce((s,c)=>s+c.length,0),end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);return new Blob([...chunks,...central,end],{type:'application/zip'})}
function download(branch){if(!ready)return;const nodes=images.filter(n=>!n.id||n.branch===branch),enc=new TextEncoder(),files=[];nodes.forEach((n,i)=>files.push([`images/${String(i).padStart(3,'0')}.${n.ext}`,bytes(n.url)]));
 let svg;if(branch==='save'){svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${nodes.length*W}" height="${H}" viewBox="0 0 ${nodes.length*W} ${H}">`+nodes.map((n,i)=>`<image x="${i*W}" y="0" width="${W}" height="${H}" href="${n.url}"/>`).join('')+'</svg>'}else{svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${plotWidth}" height="${plotHeight}" viewBox="0 0 ${plotWidth} ${plotHeight}"><rect width="100%" height="100%" fill="white"/>`+el('lines').innerHTML;for(const b of el('nodes').children){const n=images[Number(b.dataset.id)],x=parseFloat(b.style.left),y=parseFloat(b.style.top);svg+=`<image x="${x}" y="${y}" width="150" height="224" href="${n.url}"/><text x="${x}" y="${y+243}" font-family="SM JGothic Std, SMJGothicStd-Regular, sans-serif" font-size="12">${n.title}</text>`}svg+='</svg>'}
 files.push(['genealogy.svg',enc.encode(svg)],['genealogy.json',enc.encode(JSON.stringify({seed,width:W,height:H,branch,nodes:nodes.map(({id,parent,depth,title,ext})=>({id,parent,depth,title,ext}))},null,2))],['README.txt',enc.encode('복제본들의 족보\nimages: 원본 및 생성 이미지. 파일명은 감상 순서입니다.\ngenealogy.svg: 전체 계보 지도\ngenealogy.json: 부모 관계 및 변형 기록\n이미지 크기: 600 × 894 px. 인쇄 시 크기와 해상도를 확인해 주세요.\n저장 계보는 원본 + 100회 저장, 총 101장입니다.\n')]);return URL.createObjectURL(zip(files))}
const archiveUrls={};
function prepareArchives(branches=['save','digital']){
 for(const branch of branches){
  const old=archiveUrls[branch];archiveUrls[branch]=download(branch);
  if(old)setTimeout(()=>URL.revokeObjectURL(old),60000);
  const action=document.querySelector('[data-download="'+branch+'"]');
  const link=document.createElement('a');link.dataset.download=branch;
  link.href=archiveUrls[branch];
  if(branch==='digital')link.addEventListener('click',()=>{
    const previous=archiveUrls.digital;
    link.href=archiveUrls.digital=download('digital');
    setTimeout(()=>URL.revokeObjectURL(previous),60000);
  });
  link.download='mona-'+branch+'-'+seed+'.zip';
  link.textContent='전체 족보 다운로드';action.replaceWith(link);
 }
}
let growing=false, paused=false, growthRandom;
const pauseButton=el('pauseGrowth');
function syncGrowthButton(){
 const complete=ready && !images.some(node=>node.pending);
 pauseButton.disabled=!ready || complete;
 pauseButton.dataset.state=complete?'complete':paused?'paused':'active';
 pauseButton.textContent=complete?'족보 생성 완료':paused?'족보 생성 이어가기':'족보 생성 멈추기';
}
pauseButton.onclick=()=>{
 paused=!paused;
 syncGrowthButton();
};
async function growVisibleBranch(){
 if(growing||paused||!ready||active!=='digital'||document.hidden)return;
 const parent=images.find(n=>n.pending);
 if(!parent)return;
 const token=request, base=images;
 growing=true;
 try {
  const next=base.slice();
  {
   const rng=randomSource((seed^Math.imul(parent.id,2654435761))>>>0);
   const source=await loadImage(parent.url);
   if(token!==request||paused||active!=='digital'||document.hidden)return;
   const roll=growthRandom(), count=roll<.23?0:roll<.61?1:2;
   const children=[];
   next[parent.id]={...parent,children,pending:false};
   if(!count){images[parent.id].pending=false;syncGrowthButton();return;}
   const choices=effects.map((_,i)=>i).filter(i=>i!==parent.method);
   for(let i=0;i<count;i++){
    const method=choices.splice(Math.floor(rng()*choices.length),1)[0];
    rand=rng;
    const canvas=transform(source,method), id=next.length;
    next.push({id,depth:parent.depth+1,parent:parent.id,parents:[parent.id],children:[],branch:'digital',method,title:effects[method],url:canvas.toDataURL('image/png'),ext:'png',pending:true});
    children.push(id);canvas.width=canvas.height=1;
   }
  }
  if(token!==request)return;
  const first=next.find(n=>n.branch==='digital').id;
  const previousRow=base[first].row;
  positionDigitalRows(next,first);
  offsetY+=(previousRow-next[first].row)*290*scale;
  images=next;render(false);

 }catch{notice('다음 세대를 열지 못했어요. 다시 시도해 주세요.')}
 finally{growing=false}
}
setInterval(growVisibleBranch,700);
document.addEventListener('click',e=>{if(e.target.closest('[data-new]'))start(freshSeed())});
el('close').onclick=()=>el('detail').close();el('detail').addEventListener('click',e=>{if(e.target===el('detail'))el('detail').close()});const view=el('viewport'),strip=el('strip'),ruler=el('ruler');
for(const [id,horizontal] of [['mapX',true],['mapY',false]]){
 const input=el(id);
 input.oninput=()=>{
  const fraction=input.valueAsNumber/1000;
  const {bounds}=cameraAxis(id,horizontal?view.clientWidth:view.clientHeight,horizontal?plotWidth:plotHeight,horizontal?offsetX:offsetY);
  const pos=bounds.max-fraction*(bounds.max-bounds.min);
  if(horizontal)offsetX=pos;else offsetY=pos;
  drawCamera();
 };
}
el('zoom').onclick=()=>fit(true);
for(const [id,factor] of [['zoomIn',1.3],['zoomOut',1/1.3]])el(id).onclick=()=>zoomAt(factor,view.clientWidth/2,view.clientHeight/2);
view.addEventListener('wheel',e=>{e.preventDefault();const b=view.getBoundingClientRect();zoomAt(Math.exp(-Math.sign(e.deltaY)*.12),e.clientX-b.left,e.clientY-b.top)},{passive:false});
let drag=null,suppressClick=false;
view.onpointerdown=e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,ox:offsetX,oy:offsetY};suppressClick=false};
view.onpointermove=e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)<4&&!suppressClick)return;suppressClick=true;view.setPointerCapture(e.pointerId);offsetX=drag.ox+dx;offsetY=drag.oy+dy;drawCamera()};
view.onpointerup=view.onpointercancel=()=>{drag=null};
view.addEventListener('click',e=>{if(suppressClick){e.stopPropagation();suppressClick=false}},true);
view.ondragstart=e=>e.preventDefault();
ruler.oninput=()=>{strip.scrollLeft=ruler.value/1000*(strip.scrollWidth-strip.clientWidth)};
function syncStripNav(){
 const max=Math.max(0,strip.scrollWidth-strip.clientWidth);
 const position=Math.max(0,Math.min(max,strip.scrollLeft));
 el('toStart').hidden=position<=1;
 el('toEnd').hidden=max-position<=1;
 ruler.value=max ? 1000*position/max : 0;
}
strip.onscroll=syncStripNav;
new ResizeObserver(syncStripNav).observe(strip);
el('toStart').onclick=()=>strip.scrollTo({left:0,behavior:'smooth'});
el('toEnd').onclick=()=>el('strip').scrollTo({left:el('strip').scrollWidth,behavior:'smooth'});el('strip').addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();el('strip').scrollLeft+=e.deltaY}},{passive:false});window.addEventListener('hashchange',route);window.addEventListener('resize',()=>fit());route();let saved;try{saved=Number(localStorage.getItem('mona-genealogy-v2'))}catch{}start(saved||1903);

// Show the introduction on the first visit to the home screen in this tab.
let introductionSeen=false;
function showIntroduction(){
 if(active!=='home'||introductionSeen)return;
 try{if(sessionStorage.getItem('genealogy-intro-seen'))return}catch{}
 el('introDialog').showModal();
 introductionSeen=true;
 try{sessionStorage.setItem('genealogy-intro-seen','1')}catch{}
}
window.addEventListener('hashchange',showIntroduction);
showIntroduction();
