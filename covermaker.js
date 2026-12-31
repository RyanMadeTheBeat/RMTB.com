/* Cover art maker in the Studio: the Puzzle disc, photos and text, in three shapes. Nothing reaches the store before a question is answered. */
const COVER_DESIGNS=[['disc','Whole disc'],['edge','Big disc'],['piece','Last piece'],['picture','Photo on disc'],['photo','Photo'],['split','Photo and text'],['grooves','Grooves'],['type','Only text']];
const COVER_COLOURS=[['#0b0b0c','Black'],['#26272b','Graphite'],['#c9ccd2','Silver'],['#f3f3f1','White'],['#c8322b','Red'],['#e8622c','Orange'],['#e5b53a','Yellow'],['#1f6b4c','Green'],['#2646c9','Blue'],['#5b3aa8','Violet'],['#e79bb4','Pink']];
const COVER_LOOKS=[['plain','Original'],['mono','Black & white'],['hard','High contrast'],['dots','Dots'],['tone','Two colours'],['film','Film grain'],['soft','Blurred']];
const COVER_FONTS={modern:['Modern',600,'"Instrument Sans"',1.02,-.045],condensed:['Condensed',900,'"Barlow Condensed"',.88,-.005],serif:['Serif',400,'"Instrument Serif"',.98,-.025]};
const COVER_SHAPES={square:['Square cover',3000,3000],wide:['YouTube, 16:9',2560,1440],tall:['Story, 9:16',1440,2560]};
const coverParts={};
function loadCoverParts(){return coverParts.ready??=Promise.all(['metal','seams','base','piece'].map(async n=>{const i=new Image();i.src=`assets/brand/disc-${n}-cover.webp?v=1`;await i.decode();const c=document.createElement('canvas');c.width=c.height=1000;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(i,0,0,1000,1000);coverParts[n]={big:i,small:c}})).catch(e=>{coverParts.ready=undefined;throw e})}
const newCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const rgbOf=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),brightness=h=>{const [r,g,b]=rgbOf(h);return (r*.3+g*.59+b*.11)/255};
const inkOn=h=>brightness(h)>.52?'#0b0b0c':'#ffffff';
function seededCover(n){return()=>{n=(n*1664525+1013904223)%4294967296;return n/4294967296}}
/* The photo, cut to its place and with the chosen look. */
function coverPhoto(o,w,h){
 const c=newCanvas(w,h),x=c.getContext('2d',{willReadFrequently:true}),iw=o.image.width,ih=o.image.height,k=Math.max(c.width/iw,c.height/ih)*o.zoom;w=c.width;h=c.height;x.imageSmoothingQuality='high';
 const put=(t,W,H)=>{const s=k*W/w;t.drawImage(o.image,(W-iw*s)*o.x,(H-ih*s)*o.y,iw*s,ih*s)};
 if(o.look==='soft'){const n=28,t=newCanvas(n,n*h/w),y=t.getContext('2d');y.imageSmoothingQuality='high';put(y,t.width,t.height);const m=newCanvas(n*6,n*6*h/w),z=m.getContext('2d');z.imageSmoothingQuality='high';z.drawImage(t,0,0,m.width,m.height);x.drawImage(m,-w*.04,-h*.04,w*1.08,h*1.08);return c}
 put(x,w,h);if(o.look==='plain')return c;
 const dark=brightness(o.colour)<.52?rgbOf(o.colour):[11,11,12],light=brightness(o.colour)<.52?[246,246,244]:rgbOf(o.colour);
 if(o.look==='dots'){
  const n=Math.round(104*w/Math.min(w,h)),t=newCanvas(n,n*h/w),y=t.getContext('2d');y.drawImage(c,0,0,t.width,t.height);const p=y.getImageData(0,0,t.width,t.height).data,s=w/t.width;
  x.fillStyle=`rgb(${dark})`;x.fillRect(0,0,w,h);x.fillStyle=`rgb(${light})`;x.beginPath();
  for(let b=0;b<t.height;b++)for(let a=0;a<t.width;a++){const i=(b*t.width+a)*4,l=(p[i]*.3+p[i+1]*.59+p[i+2]*.11)/255,r=Math.sqrt(l)*s*.62;if(r<s*.09)continue;const X=(a+(b%2?.75:.25))*s,Y=(b+.5)*s;x.moveTo(X+r,Y);x.arc(X,Y,r,0,7)}
  x.fill();return c
 }
 const im=x.getImageData(0,0,w,h),p=im.data,rnd=seededCover(5),cell=Math.max(1,Math.round(w/1100)),grain=o.look==='film'?Float32Array.from({length:Math.ceil(w/cell)*Math.ceil(h/cell)},()=>(rnd()-.5)*52):null,gw=Math.ceil(w/cell);
 for(let i=0,n=0;i<p.length;i+=4,n++){let l=(p[i]*.3+p[i+1]*.59+p[i+2]*.11)/255;
  if(o.look==='tone'){l=Math.min(1,Math.max(0,(l-.5)*1.25+.5));for(let j=0;j<3;j++)p[i+j]=dark[j]+(light[j]-dark[j])*l;continue}
  let v=l*255;if(o.look==='hard')v=((l-.5)*1.9+.46)*255;if(grain)v=(l-.5)*265+122+grain[Math.floor((n/w|0)/cell)*gw+Math.floor((n%w)/cell)];p[i]=p[i+1]=p[i+2]=v}
 x.putImageData(im,0,0);return c
}
/* The disc, already coloured. The record itself is 80 % of the picture. The label always stays silver so the name can be read. */
function coverDisc(o,d){
 const size=d/.8,c=newCanvas(size,size),x=c.getContext('2d'),s=c.width,use=s>1100?'big':'small',part=(t,n)=>t.drawImage(coverParts[n][use],0,0,s,s);x.imageSmoothingQuality='high';
 const colour=(t,only)=>{
  if(o.finish==='silver'&&!only)return;t.save();t.globalCompositeOperation='source-atop';t.beginPath();t.rect(0,0,s,s);t.moveTo(s/2+s*.4*.362,s/2);t.arc(s/2,s/2,s*.4*.362,0,7,true);t.clip('evenodd');
  if(only){t.drawImage(only,s*.1,s*.1,s*.8,s*.8);t.globalCompositeOperation='overlay';t.globalAlpha=.34;part(t,'metal');t.restore();return}
  t.globalCompositeOperation='multiply';t.fillStyle=o.finish==='black'?'#303136':o.discColour;t.fillRect(0,0,s,s);t.restore()
 };
 const photo=o.design==='picture'&&o.image?coverPhoto(o,s*.8,s*.8):null,turn=o.turn*Math.PI/180;
 if(o.design==='piece'){
  const layer=n=>{const l=newCanvas(s,s),t=l.getContext('2d');t.imageSmoothingQuality='high';part(t,n);if(o.finish!=='silver'){const keep=newCanvas(s,s),k=keep.getContext('2d');k.drawImage(l,0,0);colour(t);t.globalCompositeOperation='destination-in';t.drawImage(keep,0,0)}return l};
  x.translate(s/2,s/2);x.rotate(turn);x.translate(-s/2,-s/2);x.drawImage(layer('base'),0,0);x.translate(s*.054,-s*.054);x.translate(s/2,s/2);x.rotate(5*Math.PI/180);x.translate(-s/2,-s/2);x.drawImage(layer('piece'),0,0);return c
 }
 part(x,'metal');if(photo||o.finish!=='silver'){colour(x,photo);const keep=newCanvas(s,s),k=keep.getContext('2d');part(k,'metal');x.globalCompositeOperation='destination-in';x.drawImage(keep,0,0);x.globalCompositeOperation='source-over'}
 x.translate(s/2,s/2);x.rotate(turn);x.translate(-s/2,-s/2);part(x,'seams');return c
}
/* Where everything goes. The text box and the disc never share the same place. */
function coverPlan(o,W,H){
 const S=Math.min(W,H),m=S*.075,wide=W>H*1.2,tall=H>W*1.2,high=tall?S*.36:S*.21,p={m,S,box:{x:m,y:H-m-high,w:W-2*m,h:high}};
 if(o.design==='disc'||o.design==='piece'||o.design==='picture'){
  if(wide)Object.assign(p,{disc:{x:W-H*.52,y:H*.5,d:H*.76},box:{x:m,y:H*.5-S*.24,w:W-H*1.0-m,h:S*.48},middle:true});
  else p.disc={x:W/2,y:tall?H*.4:S*.385,d:tall?W*.84:S*.6};
 }else if(o.design==='edge'){
  if(wide)Object.assign(p,{disc:{x:W*.9,y:H*.5,d:H*1.22},box:{x:m,y:H*.5-S*.24,w:W*.5-m,h:S*.48},middle:true});
  else p.disc={x:W*(tall?.86:.9),y:tall?H*.3:H*.28,d:tall?W*1.2:S*.92};
 }else if(o.design==='split')p.photo=wide?{x:W*.5,y:0,w:W*.5,h:H}:{x:0,y:0,w:W,h:tall?H*.7:H*.68};
 else if(o.design==='type')p.box={x:m,y:m,w:W-2*m,h:H-2*m-S*.02};
 else if(o.design==='photo'||o.design==='grooves')p.box={x:m,y:H-m-S*.4,w:W-2*m,h:S*.4};
 if(o.design==='split'&&wide){p.box={x:m,y:H*.5-S*.28,w:W*.5-2*m,h:S*.56};p.middle=true}
 /* Text on top: everything trades places. */
 if(o.pos==='top'&&!p.middle&&o.design!=='type'){p.box={...p.box,y:H-p.box.y-p.box.h};if(p.disc)p.disc.y=H-p.disc.y;if(p.photo)p.photo.y=H-p.photo.h}
 if(p.disc){p.disc.d*=o.size;p.disc.x+=o.dx*S;p.disc.y+=o.dy*S}
 return p
}
function coverText(x,o,p,ink){
 const [,weight,face,lead,track]=COVER_FONTS[o.font],small=p.S*.034*Math.min(1.25,Math.max(.85,o.text)),artist=o.caps?o.artist.trim().toUpperCase():o.artist.trim(),title=(o.caps?o.title.toUpperCase():o.title).trim(),b=p.box,room=b.h-(artist?small*2:0),words=title.split(/\s+/).filter(Boolean);
 const set=(n,w=weight,f=face,t=track)=>{x.font=`${w} ${n}px ${f}, sans-serif`;if('letterSpacing' in x)x.letterSpacing=(n*t).toFixed(2)+'px'};
 let fs=Math.min(p.S*(o.design==='type'?.42:.2),room/lead*(o.text>1?o.text:1))*(o.design==='type'?1:o.text),lines=[];
 for(;fs>p.S*.022;fs*=.97){set(fs);lines=[];let line='';for(const w of words){const next=line?line+' '+w:w;if(line&&x.measureText(next).width>b.w){lines.push(line);line=w}else line=next}if(line)lines.push(line);if(lines.length<=(o.design==='type'?6:3)&&lines.length*fs*lead<=Math.max(room,fs*lead)&&lines.every(l=>x.measureText(l).width<=b.w))break}
 if(o.design==='type')fs*=Math.min(1,o.text),set(fs);
 const block=lines.length*fs*lead+(artist&&lines.length?small*.9:0)+(artist?small:0),top=p.middle?b.y+(b.h-block)/2:o.pos==='top'?b.y:b.y+b.h-block,X=o.align==='center'?b.x+b.w/2:b.x;
 x.fillStyle=ink;x.textAlign=o.align==='center'?'center':'left';x.textBaseline='alphabetic';let y=top+fs*(face.includes('Barlow')?.76:.8);
 for(const l of lines){x.fillText(l,X-(o.align==='center'?0:fs*.045),y);y+=fs*lead}
 if(artist){let n=small;set(n,500,'"Instrument Sans"',-.01);while(x.measureText(artist).width>b.w&&n>4)set(n*=.95,500,'"Instrument Sans"',-.01);x.globalAlpha=.72;x.fillText(artist,X,top+block-small*.12);x.globalAlpha=1}
 if('letterSpacing' in x)x.letterSpacing='0px'
}
function drawCover(canvas,W,H,o){
 canvas.width=W;canvas.height=H;const x=canvas.getContext('2d'),p=coverPlan(o,W,H),S=p.S,ink=inkOn(o.colour);x.imageSmoothingQuality='high';x.fillStyle=o.colour;x.fillRect(0,0,W,H);let onPhoto=false;
 if(o.image&&o.design!=='picture'){
  const r=p.photo||{x:0,y:0,w:W,h:H};x.drawImage(coverPhoto(o,r.w,r.h),r.x,r.y,r.w,r.h);
  if(!p.photo){onPhoto=true;if(o.shade){x.fillStyle=`rgba(8,8,9,${o.shade*.8})`;x.fillRect(0,0,W,H)}
   const up=o.pos==='top',b=p.box,g=p.middle?x.createLinearGradient(0,0,W*.75,0):x.createLinearGradient(0,up?0:H,0,up?Math.min(H,b.y+b.h*1.5):Math.max(0,b.y-b.h*.6));g.addColorStop(0,'rgba(8,8,9,.8)');g.addColorStop(.5,'rgba(8,8,9,.42)');g.addColorStop(1,'rgba(8,8,9,0)');if((o.title||o.artist).trim()&&o.design!=='type'){x.fillStyle=g;x.fillRect(0,0,W,H)}}
 }else if(p.photo){x.fillStyle=ink==='#ffffff'?'rgba(255,255,255,.09)':'rgba(0,0,0,.09)';x.fillRect(p.photo.x,p.photo.y,p.photo.w,p.photo.h)}
 const text=onPhoto?'#ffffff':ink;
 if(o.design==='grooves'){
  const cx=W*(.62+o.dx),cy=(o.pos==='top'?H*.64:H*.36)+o.dy*S,far=Math.hypot(W,H),rnd=seededCover(7),g=x.createConicGradient?.((o.turn+20)*Math.PI/180,cx,cy);
  if(g)for(const [a,v] of [[0,.16],[.09,.95],[.19,.24],[.34,.13],[.43,.6],[.49,.9],[.6,.2],[.74,.13],[.83,.5],[.92,.18],[1,.16]])g.addColorStop(a,text==='#ffffff'?`rgba(255,255,255,${v})`:`rgba(11,11,12,${v})`);
  x.strokeStyle=g||text;x.lineWidth=Math.max(.6,S*.0013);let n=0,stop=12;
  for(let r=S*.13*o.size;r<far;r+=S*.0088){if(++n===stop){r+=S*.016;n=0;stop=9+Math.floor(rnd()*8)}x.globalAlpha=.5+rnd()*.5;x.beginPath();x.arc(cx,cy,r,0,7);x.stroke()}
  x.globalAlpha=1;if(!onPhoto){const b=p.box,up=o.pos==='top',f=x.createLinearGradient(0,up?0:H,0,up?b.y+b.h*1.25:b.y-b.h*.25),[r,gg,bb]=rgbOf(o.colour);f.addColorStop(0,`rgba(${r},${gg},${bb},1)`);f.addColorStop(.55,`rgba(${r},${gg},${bb},.86)`);f.addColorStop(1,`rgba(${r},${gg},${bb},0)`);x.fillStyle=f;x.fillRect(0,0,W,H)}
 }
 if(p.disc&&coverParts.piece){const i=coverDisc(o,p.disc.d),s=p.disc.d/.8;x.drawImage(i,p.disc.x-s/2,p.disc.y-s/2,s,s)}
 coverText(x,o,p,text);
 if(o.logo&&coverParts.piece){
  const n=S*.05,up=o.pos==='top'&&!p.middle&&o.design!=='type',lx=W-p.m-n,ly=p.middle||o.design==='type'||up?H-p.m-n:p.m;const s=n/.8;x.drawImage(coverParts.metal.small,lx+n/2-s/2,ly+n/2-s/2,s,s);x.drawImage(coverParts.seams.small,lx+n/2-s/2,ly+n/2-s/2,s,s)
 }
 return p
}
function renderCoverPanel(host){
 const kept=load('cover-look',{}),o={design:'disc',shape:'square',colour:'#0b0b0c',discColour:'#c8322b',finish:'silver',look:'mono',font:'modern',pos:'bottom',align:'left',caps:false,logo:false,text:1,size:1,turn:0,shade:.15,zoom:1,x:.5,y:.5,dx:0,dy:0,artist:'Puzzle Entertainment',...kept,title:'',image:null,zoom:1,x:.5,y:.5,dx:0,dy:0};
 if(!COVER_DESIGNS.some(d=>d[0]===o.design))o.design='disc';if(!COVER_SHAPES[o.shape])o.shape='square';if(!COVER_FONTS[o.font])o.font='modern';
 const pills=(name,legend,list)=>`<fieldset class="style-picker" data-for="${name}"><legend>${legend}</legend>${list.map(([id,n])=>`<label><input type="radio" name="${name}" value="${id}" ${id===o[name]?'checked':''}/><span>${n}</span></label>`).join('')}</fieldset>`,range=(name,label,min,max,step)=>`<label data-for="${name}">${label}<input name="${name}" type="range" min="${min}" max="${max}" step="${step}" value="${o[name]}"/></label>`;
 const colours=(name,legend)=>`<fieldset class="colour-picker" data-for="${name}"><legend>${legend}</legend>${COVER_COLOURS.map(([c,n])=>`<label title="${n}"><input type="radio" name="${name}" value="${c}" ${c===o[name]?'checked':''} aria-label="${n}"/><span style="--c:${c}"></span></label>`).join('')}<label class="own-colour" title="Your own colour"><input type="color" data-own="${name}" value="${o[name]}" aria-label="Your own colour"/><span></span></label></fieldset>`;
 host.innerHTML=`<div class="admin-section-head"><div><h3>Cover art maker</h3><p>Pick a design, make it yours and download it. Drag in the picture to move the photo or the disc.</p></div><div class="cover-steps"><button type="button" class="plain-button" data-step="-1">Undo</button><button type="button" class="plain-button" data-step="1">Redo</button><button class="admin-action" id="cover-surprise" type="button">Surprise me</button></div></div>
 <div class="cover-designs" role="radiogroup" aria-label="Design">${COVER_DESIGNS.map(([id,n])=>`<label><input type="radio" name="cover-design" value="${id}" ${id===o.design?'checked':''}/><canvas width="220" height="220" aria-hidden="true"></canvas><span>${n}</span></label>`).join('')}</div>
 <div class="cover-maker"><div class="admin-card cover-stage"><canvas id="cover-canvas" role="img" aria-label="Cover preview"></canvas></div><form class="admin-form" id="cover-form">
 <label>Title<input name="title" maxlength="60" placeholder="Beat or song title" autocomplete="off"/></label><label>Artist line<input name="artist" maxlength="60" value="${escapeHtml(o.artist)}" autocomplete="off"/></label>
 <div class="cover-photo-row"><label>Photo<input name="image" type="file" accept="image/*"/></label><button type="button" class="plain-button" id="cover-no-photo" hidden>Remove photo</button></div>
 <div class="photo-tools" hidden>${pills('look','Photo look',COVER_LOOKS)}${range('zoom','Photo zoom',1,3,.05)}${range('shade','Darker photo',0,1,.05)}</div>
 ${colours('colour','Background')}
 <div class="disc-tools">${pills('finish','Disc',[['silver','Silver'],['black','Black'],['colour','Colour']])}${colours('discColour','Disc colour')}${range('size','Size',.5,1.6,.02)}${range('turn','Turn',0,360,1)}</div>
 ${pills('font','Letters',Object.entries(COVER_FONTS).map(([id,f])=>[id,f[0]]))}${range('text','Text size',.5,1.6,.05)}
 ${pills('pos','Text position',[['bottom','Bottom'],['top','Top']])}${pills('align','Text side',[['left','Left'],['center','Middle']])}
 <label class="check-row"><input type="checkbox" name="caps" ${o.caps?'checked':''}/> Only capital letters</label><label class="check-row"><input type="checkbox" name="logo" ${o.logo?'checked':''}/> Small Puzzle logo in the corner</label>
 ${pills('shape','Shape',Object.entries(COVER_SHAPES).map(([id,s])=>[id,s[0]]))}
 <button type="button" class="admin-action" id="cover-download">Download PNG</button>
 <div class="cover-beat"><label>Use on a beat in the store<select name="beat"><option value="">Choose a beat</option>${beats.map(b=>`<option value="${escapeHtml(b.id)}">${escapeHtml(b.title)}</option>`).join('')}</select></label><div><button type="button" class="plain-button" id="cover-use" disabled>Use this cover</button><button type="button" class="plain-button" id="cover-stamp" hidden>Bring back the stamp</button></div><small id="cover-beat-note">Nothing changes in the store until you say yes.</small></div></form></div>`;
 const f=$('#cover-form'),cv=$('#cover-canvas'),thumbs=[...host.querySelectorAll('.cover-designs label')];let queued=false,plan=null,later;
 const remember=()=>{const {title,image,zoom,x,y,dx,dy,...rest}=o;save('cover-look',rest)};
 const fit=()=>{
  const disc=['disc','edge','piece','picture'].includes(o.design),lines=o.design==='grooves';host.querySelector('.photo-tools').hidden=$('#cover-no-photo').hidden=!o.image;host.querySelector('.disc-tools').hidden=!disc&&!lines;
  const show=(n,on)=>f.querySelector(`[data-for=${n}]`).hidden=!on;show('finish',disc&&!(o.design==='picture'&&o.image));show('discColour',disc&&o.finish==='colour'&&!(o.design==='picture'&&o.image));show('shade',o.design!=='picture'&&o.design!=='split');show('pos',o.design!=='type'&&!plan?.middle||o.design==='type');
  const beat=beats.find(b=>b.id===f.beat.value);$('#cover-use').disabled=!beat||o.shape!=='square';$('#cover-stamp').hidden=!beat||!ownCover(beat);$('#cover-beat-note').textContent=beat&&o.shape!=='square'?'Beats need the square shape.':'Nothing changes in the store until you say yes.'
 };
 const small=()=>{for(const t of thumbs)drawCover(t.querySelector('canvas'),220,220,{...o,design:t.querySelector('input').value,shape:'square',dx:0,dy:0,size:1,title:o.title||'Title'})};
 /* Every change can be taken back, step by step. The photo comes along. */
 const steps=[{...o}];let at=0,wait;const same=(a,b)=>Object.keys(b).every(k=>a[k]===b[k]),arrows=()=>host.querySelectorAll('[data-step]').forEach(b=>b.disabled=b.dataset.step==='1'?at===steps.length-1:!at&&same(steps[0],o)),note=()=>{clearTimeout(wait);if(!same(steps[at],o)){steps.splice(at+1);steps.push({...o});if(steps.length>80)steps.shift();at=steps.length-1}arrows()};
 const step=d=>{note();if(!steps[at+d])return;at+=d;Object.assign(o,steps[at]);f.title.value=o.title;f.artist.value=o.artist;f.caps.checked=o.caps;f.logo.checked=o.logo;if(!o.image)f.elements.image.value='';mark();remember();draw();arrows()};
 host.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>step(Number(b.dataset.step)));
 host.onkeydown=e=>{if(!(e.metaKey||e.ctrlKey)||e.key.toLowerCase()!=='z'||!f.isConnected)return;e.preventDefault();step(e.shiftKey?1:-1)};
 const draw=()=>{clearTimeout(wait);wait=setTimeout(note,350);arrows();if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;if(!cv.isConnected)return;const [,w,h]=COVER_SHAPES[o.shape],k=1000/Math.max(w,h);plan=drawCover(cv,Math.round(w*k),Math.round(h*k),{...o,title:o.title||(o.artist?'':'Title')});fit();clearTimeout(later);later=setTimeout(small,140)})};
 const blob=async(w,h)=>{await loadCoverParts();const big=newCanvas(w,h);drawCover(big,w,h,o);return new Promise((res,rej)=>big.toBlob(b=>b?res(b):rej(new Error('export')),'image/png'))};
 const mark=()=>{for(const i of host.querySelectorAll('input[type=radio]')){const n=i.name==='cover-design'?'design':i.name;i.checked=i.value===o[n]}for(const i of host.querySelectorAll('[data-own]')){i.value=o[i.dataset.own];i.closest('.own-colour').classList.toggle('is-on',!COVER_COLOURS.some(c=>c[0]===o[i.dataset.own]))}for(const n of ['size','turn','text','zoom','shade'])f.elements[n].value=o[n]};
 thumbs.forEach(t=>t.querySelector('input').onchange=e=>{o.design=e.target.value;o.dx=o.dy=0;remember();draw()});
 f.onsubmit=e=>e.preventDefault();
 f.oninput=async e=>{const t=e.target;
  if(t.name==='image'){if(!t.files[0])return;try{o.image=await createImageBitmap(t.files[0]);Object.assign(o,{zoom:1,x:.5,y:.5});if(['disc','edge','piece','grooves','type'].includes(o.design)&&!f.dataset.had)o.design='photo';f.dataset.had=1;mark()}catch{showToast('That image could not be opened. Try a JPG or PNG.');return}}
  else if(t.dataset.own){o[t.dataset.own]=t.value;mark()}
  else if(t.name==='beat'){const b=beats.find(x=>x.id===t.value);if(b&&!o.title.trim()){o.title=b.title;f.title.value=b.title}}
  else if(t.type==='checkbox')o[t.name]=t.checked;else if(t.type==='range')o[t.name]=Number(t.value);else if(t.name in o){o[t.name]=t.value;if(t.name==='colour'||t.name==='discColour')mark()}
  remember();draw()};
 $('#cover-no-photo').onclick=()=>{o.image=null;f.elements.image.value='';draw()};
 $('#cover-surprise').onclick=()=>{const pick=a=>a[Math.floor(Math.random()*a.length)],was=o.design,able=COVER_DESIGNS.map(d=>d[0]).filter(d=>d!==was&&(o.image||!['photo','split','picture'].includes(d)));Object.assign(o,{design:pick(able),colour:pick(COVER_COLOURS)[0],discColour:pick(COVER_COLOURS.slice(4))[0],finish:pick(['silver','silver','black','colour']),look:pick(COVER_LOOKS)[0],font:pick(Object.keys(COVER_FONTS)),turn:Math.floor(Math.random()*360),size:1,text:1,dx:0,dy:0});if(o.finish==='colour'&&o.discColour===o.colour)o.finish='silver';mark();remember();draw()};
 /* Drag the disc if you take hold of it, otherwise the photo. */
 let hold=null;const spot=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)/r.width*cv.width,(e.clientY-r.top)/r.height*cv.height]};
 cv.onpointerdown=e=>{const [x,y]=spot(e),d=plan?.disc,onDisc=d&&Math.hypot(x-d.x,y-d.y)<d.d/2&&!(o.design==='picture'&&o.image)||o.design==='grooves'&&!o.image;if(!onDisc&&!o.image)return;hold={x,y,disc:onDisc,o:{...o}};cv.setPointerCapture(e.pointerId);cv.classList.add('is-held')};
 cv.onpointermove=e=>{if(!hold)return;const [x,y]=spot(e),dx=x-hold.x,dy=y-hold.y,S=Math.min(cv.width,cv.height),lim=(v,a,b)=>Math.min(b,Math.max(a,v));if(hold.disc){o.dx=lim(hold.o.dx+dx/S,-1.2,1.2);o.dy=lim(hold.o.dy+dy/S,-1.2,1.2)}else{const r=plan.photo||(o.design==='picture'?{w:plan.disc.d,h:plan.disc.d}:{w:cv.width,h:cv.height}),k=Math.max(r.w/o.image.width,r.h/o.image.height)*o.zoom,sx=r.w-o.image.width*k,sy=r.h-o.image.height*k;if(Math.abs(sx)>1)o.x=lim(hold.o.x+dx/sx,0,1);if(Math.abs(sy)>1)o.y=lim(hold.o.y+dy/sy,0,1)}draw()};
 cv.onpointerup=cv.onpointercancel=()=>{hold=null;cv.classList.remove('is-held')};
 $('#cover-download').onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{const [n,w,h]=COVER_SHAPES[o.shape],a=document.createElement('a');a.href=URL.createObjectURL(await blob(w,h));a.download=(o.title.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')||'cover')+(o.shape==='square'?'':'-'+o.shape)+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}catch(err){console.error(err);showToast('Could not create the file.')}b.disabled=false};
 const change=async(b,url,done)=>{const n=await updateBeat(b.id,{cover_url:url});beats=beats.map(x=>x.id===n.id?n:x);fit();showToast(done)};
 $('#cover-use').onclick=async e=>{const b=beats.find(x=>x.id===f.beat.value),button=e.currentTarget;if(!b||!confirm(`Put this cover on "${b.title}"?${b.status==='live'?' Visitors see it right away.':''} You can bring back the stamp whenever you want.`))return;button.disabled=true;try{await change(b,await storePostMedia(new File([await blob(1200,1200)],'cover.png',{type:'image/png'})),b.status==='live'?'Cover is live in the store.':'Cover saved.')}catch(err){console.error(err);showToast('Could not save the cover.')}fit()};
 $('#cover-stamp').onclick=async()=>{const b=beats.find(x=>x.id===f.beat.value);if(!b||!confirm(`Take away the cover on "${b.title}" and show the stamp again?`))return;try{await change(b,null,'The stamp is back.')}catch(err){console.error(err);showToast('Could not change the cover. Try again.')}};
 document.addEventListener('storechange',function again(){if(f.isConnected)fit();else document.removeEventListener('storechange',again)});
 mark();draw();Promise.allSettled([loadCoverParts(),...Object.values(COVER_FONTS).map(([,w,n])=>document.fonts.load(`${w} 40px ${n}`,'Aå')),document.fonts.load('500 40px "Instrument Sans"','Aå')]).then(r=>{if(r[0].status==='rejected')showToast('The disc could not be loaded. Reload the page.');draw()})
}
