/* Cover art maker in the Studio. The artist's photo is the start: the face is found, the artist is cut out and a set of finished
   covers is made from it, all in this browser. The photo is never sent anywhere. Nothing reaches the store before a question is answered. */
const COVER_DESIGNS=[['portrait','Portrait'],['behind','Name behind'],['cutout','On colour'],['grooves','Grooves'],['close','Close-up'],['echo','Echo'],['frame','Framed']];
const COVER_PLAIN=[['disc','Whole disc'],['edge','Big disc'],['piece','Last piece'],['rings','Grooves'],['type','Only text']];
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
/* ---- Reading the photo ---- */
const VISION='assets/vendor/mediapipe-1.5.0/';let visionReady;
function loadVision(){return visionReady??=(async()=>{const v=await import(new URL(VISION+'vision_bundle.mjs',location.href).href),files=await v.FilesetResolver.forVisionTasks(new URL(VISION,location.href).href.replace(/\/$/,'')),opt=(m,o)=>({baseOptions:{modelAssetPath:VISION+m},runningMode:'IMAGE',...o});const [seg,face]=await Promise.all([v.ImageSegmenter.createFromOptions(files,opt('selfie.tflite',{outputConfidenceMasks:true,outputCategoryMask:false})),v.FaceDetector.createFromOptions(files,opt('face.tflite'))]);return {seg,face}})().catch(e=>{visionReady=undefined;throw e})}
/* Averages over a square, used to let the cut follow the real edges in the photo. */
function boxMean(a,w,h,r){
 const t=new Float32Array(w*h),o=new Float32Array(w*h);
 for(let y=0;y<h;y++){let s=0,n=0;for(let x=-r;x<w;x++){if(x+r<w){s+=a[y*w+x+r];n++}if(x-r-1>=0){s-=a[y*w+x-r-1];n--}if(x>=0)t[y*w+x]=s/n}}
 for(let x=0;x<w;x++){let s=0,n=0;for(let y=-r;y<h;y++){if(y+r<h){s+=t[(y+r)*w+x];n++}if(y-r-1>=0){s-=t[(y-r-1)*w+x];n--}if(y>=0)o[y*w+x]=s/n}}
 return o
}
function followEdges(I,p,w,h,r,e){
 const mul=(a,b)=>a.map((v,i)=>v*b[i]),mI=boxMean(I,w,h,r),mp=boxMean(p,w,h,r),cp=boxMean(mul(I,p),w,h,r),ci=boxMean(mul(I,I),w,h,r),a=new Float32Array(w*h),b=new Float32Array(w*h);
 for(let i=0;i<a.length;i++){a[i]=(cp[i]-mI[i]*mp[i])/(ci[i]-mI[i]*mI[i]+e);b[i]=mp[i]-a[i]*mI[i]}
 const A=boxMean(a,w,h,r),B=boxMean(b,w,h,r);return A.map((v,i)=>v*I[i]+B[i])
}
/* Keeps the biggest shape, the artist, and drops loose spots around it. */
function biggestShape(m,w,h){
 const id=new Int32Array(w*h),stack=[];let n=0,best=0,most=0;
 for(let i=0;i<m.length;i++){if(m[i]<.3||id[i])continue;n++;let size=0;stack.push(i);id[i]=n;while(stack.length){const j=stack.pop(),x=j%w;size++;for(const k of [x?j-1:-1,x<w-1?j+1:-1,j-w,j+w])if(k>=0&&k<m.length&&!id[k]&&m[k]>=.3){id[k]=n;stack.push(k)}}if(size>most){most=size;best=n}}
 for(let i=0;i<m.length;i++)if(id[i]!==best)m[i]=0;return most/m.length
}
const nextFrame=()=>new Promise(r=>setTimeout(r,20));
async function readPhoto(file,tell=()=>{}){
 const bmp=await createImageBitmap(file),k=Math.min(1,2600/Math.max(bmp.width,bmp.height)),img=newCanvas(bmp.width*k,bmp.height*k),g=img.getContext('2d');g.imageSmoothingQuality='high';g.fillStyle='#fff';g.fillRect(0,0,img.width,img.height);g.drawImage(bmp,0,0,img.width,img.height);bmp.close();
 const s=Math.min(1,900/Math.max(img.width,img.height)),w=Math.round(img.width*s),h=Math.round(img.height*s),low=newCanvas(w,h),x=low.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(img,0,0,w,h);
 const px=x.getImageData(0,0,w,h).data,I=new Float32Array(w*h),hues=new Float32Array(24);for(let i=0;i<I.length;i++){const [r,gg,b]=[px[i*4],px[i*4+1],px[i*4+2]],hi=Math.max(r,gg,b),lo=Math.min(r,gg,b),d=hi-lo;I[i]=(r*.3+gg*.59+b*.11)/255;if(d>45&&hi>60){const H=hi===r?((gg-b)/d+6)%6:hi===gg?(b-r)/d+2:(r-gg)/d+4;hues[Math.floor(H*4)%24]+=d/255}}
 const out={image:img,cut:null,clean:false,face:null,left:true,right:true,hue:null,lo:0,hi:1};
 /* The strongest colour in the photo, skin left out. */
 let top=0;hues.forEach((v,i)=>{if((i>3&&i<23)&&v>top){top=v;out.hue=i*15+7}});if(top<I.length*.004)out.hue=null;
 let where=I;
 try{
  tell('Finding the artist…');await nextFrame();const {seg,face}=await loadVision(),f=face.detect(low).detections.map(d=>d.boundingBox).sort((a,b)=>b.width*b.height-a.width*a.height)[0];
  if(f)out.face={x:(f.originX+f.width/2)/w,y:(f.originY+f.height*.42)/h,h:f.height*1.35/h};
  tell('Cutting out the artist…');await nextFrame();const res=seg.segment(low),m=res.confidenceMasks.at(-1),raw=Float32Array.from(m.getAsFloat32Array());res.close?.();
  const part=biggestShape(raw,w,h);let unsure=0,sure=0;for(let i=w;i<raw.length;i++){const v=raw[i];if(v>.85)sure++;else if(v>.15)unsure++;}out.unsure=unsure/(sure+1);
  if(part>.03&&part<.97){
   const a=followEdges(I,raw,w,h,Math.max(3,Math.round(Math.max(w,h)/130)),.0008),e=x.createImageData(w,h);let minX=w,maxX=0,minY=h,seenL=0,seenR=0;
   for(let i=0;i<a.length;i++){const v=Math.min(1,Math.max(0,(a[i]-.3)/.5));e.data[i*4+3]=v*255;if(v>.6){const X=i%w,Y=i/w|0;if(X<minX)minX=X;if(X>maxX)maxX=X;if(Y<minY)minY=Y;if(X<2)seenL++;if(X>w-3)seenR++}}
   const mask=newCanvas(w,h);mask.getContext('2d').putImageData(e,0,0);const cut=newCanvas(img.width,img.height),c=cut.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(mask,0,0,img.width,img.height);c.globalCompositeOperation='source-in';c.drawImage(img,0,0);
   out.cut=cut;out.left=seenL>4;out.right=seenR>4;out.clean=out.unsure<.08;where=I.filter((v,i)=>raw[i]>.5);
   /* The colour of the wall behind the artist, high up in the photo. */
   let n=0;const wall=[0,0,0];for(let i=0;i<w*Math.round(h*.35);i+=7)if(raw[i]<.1){n++;for(let q=0;q<3;q++)wall[q]+=px[i*4+q]}if(n>40)out.wall=wall.map(v=>v/n);
   if(!out.face){const H=(h-minY)/h;out.face={x:(minX+maxX)/2/w,y:minY/h+H*.24,h:Math.min(.6,H*.42)}}
  }
 }catch(e){console.warn('The artist could not be cut out',e);out.failed=true}
 const sorted=Float32Array.from(where).sort();out.lo=Math.min(.18,sorted[Math.floor(sorted.length*.01)]||0);out.hi=Math.max(.72,sorted[Math.floor(sorted.length*.992)]||1);
 return out
}
/* ---- The photo in its place, with the chosen look. Everything is measured from the face, so the artist lands right by itself. ---- */
function photoSpot(o,w,h,aim,cut){
 const P=o.photo,iw=P.image.width,ih=P.image.height,f=P.face||{x:.5,y:.42,h:.36},cover=Math.max(w/iw,h/ih);
 /* A cut-out may be smaller than the picture, but where the photo itself ends has to stay outside it (or under the fade at the bottom). */
 const floor=aim.floor||1,k=(cut?Math.max(aim.fh*h/(f.h*ih),(floor-aim.fy)*h/((1-f.y)*ih),P.right?(1-aim.fx)*w/((1-f.x)*iw):0,P.left?aim.fx*w/(f.x*iw):0):Math.max(aim.fh*h/(f.h*ih),cover))*o.zoom,W=iw*k,H=ih*k,lim=(v,a,b)=>a>b?(a+b)/2:Math.min(b,Math.max(a,v));
 let x=aim.fx*w-f.x*W+o.x*w,y=aim.fy*h-f.y*H+o.y*h;
 if(cut){if(P.left)x=Math.min(0,x);if(P.right)x=Math.max(w-W,x);y=Math.max(y,floor*h-H)}else{x=lim(x,w-W,0);y=lim(y,h-H,0)}
 return {x,y,W,H}
}
function coverPhoto(o,w,h,aim,cut=false,on=o.colour){
 const c=newCanvas(w,h),x=c.getContext('2d',{willReadFrequently:true}),P=o.photo;w=c.width;h=c.height;x.imageSmoothingQuality='high';
 const s=photoSpot(o,w,h,aim,cut),src=cut?P.cut:P.image,put=(t,k)=>t.drawImage(src,s.x*k,s.y*k,s.W*k,s.H*k);
 if(!cut){x.fillStyle=o.colour;x.fillRect(0,0,w,h)}
 if(o.look==='soft'&&!cut){const n=28/w,t=newCanvas(28,h*n),y=t.getContext('2d');y.imageSmoothingQuality='high';put(y,n);const m=newCanvas(168,168*h/w),z=m.getContext('2d');z.imageSmoothingQuality='high';z.drawImage(t,0,0,m.width,m.height);x.drawImage(m,-w*.04,-h*.04,w*1.08,h*1.08);return c}
 put(x,1);const dim=brightness(on)<.52,dark=dim?rgbOf(on):[11,11,12],light=dim?[246,246,244]:rgbOf(on),lo=o.fix?P.lo*255:0,gain=o.fix?1/(P.hi-P.lo):1;
 if(o.look==='dots'){
  const n=Math.round(96*w/Math.min(w,h)),t=newCanvas(n,n*h/w),y=t.getContext('2d');y.imageSmoothingQuality='high';y.drawImage(c,0,0,t.width,t.height);const p=y.getImageData(0,0,t.width,t.height).data,d=w/t.width;
  if(cut){x.globalCompositeOperation='source-in';x.fillStyle=on;x.fillRect(0,0,w,h);x.globalCompositeOperation='source-over'}else{x.clearRect(0,0,w,h);x.fillStyle=`rgb(${dim?dark:light})`;x.fillRect(0,0,w,h)}
  x.fillStyle=`rgb(${dim?light:dark})`;x.beginPath();
  for(let b=0;b<t.height;b++)for(let a=0;a<t.width;a++){const i=(b*t.width+a)*4;if(p[i+3]<110)continue;let l=Math.min(1,Math.max(0,((p[i]*.3+p[i+1]*.59+p[i+2]*.11)-lo)*gain/255));if(!dim)l=1-l;const r=Math.sqrt(l)*d*.64;if(r<d*.1)continue;const X=(a+(b%2?.75:.25))*d,Y=(b+.5)*d;x.moveTo(X+r,Y);x.arc(X,Y,r,0,7)}
  x.fill();return c
 }
 const im=x.getImageData(0,0,w,h),p=im.data,rnd=seededCover(5),cell=Math.max(1,Math.round(w/1100)),gw=Math.ceil(w/cell),grain=o.look==='film'?Float32Array.from({length:gw*Math.ceil(h/cell)},()=>(rnd()-.5)*52):null,curve=v=>{v=Math.min(1,Math.max(0,v/255));return (v+(v*v*(3-2*v)-v)*.35)*255};
 for(let i=0,n=0;i<p.length;i+=4,n++){
  if(!p[i+3])continue;let r=(p[i]-lo)*gain,g=(p[i+1]-lo)*gain,b=(p[i+2]-lo)*gain;if(o.fix){r=curve(r);g=curve(g);b=curve(b)}
  if(o.look==='plain'||o.look==='soft'){p[i]=r;p[i+1]=g;p[i+2]=b;continue}
  let l=Math.min(1,Math.max(0,(r*.3+g*.59+b*.11)/255));
  if(o.look==='tone'){l=Math.min(1,Math.max(0,(l-.5)*1.2+.52));for(let j=0;j<3;j++)p[i+j]=dark[j]+(light[j]-dark[j])*l;continue}
  let v=l*255;if(o.look==='hard')v=((l-.5)*1.75+.48)*255;if(grain)v=(l-.5)*250+124+grain[Math.floor((n/w|0)/cell)*gw+Math.floor((n%w)/cell)];p[i]=p[i+1]=p[i+2]=v
 }
 x.putImageData(im,0,0);return c
}
/* The disc, already coloured. The record itself is 80 % of the picture. The label always stays silver so the name can be read. */
function coverDisc(o,d){
 const size=d/.8,c=newCanvas(size,size),x=c.getContext('2d'),s=c.width,use=s>1100?'big':'small',part=(t,n)=>t.drawImage(coverParts[n][use],0,0,s,s);x.imageSmoothingQuality='high';
 const colour=t=>{
  if(o.finish==='silver')return;t.save();t.globalCompositeOperation='source-atop';t.beginPath();t.rect(0,0,s,s);t.moveTo(s/2+s*.4*.362,s/2);t.arc(s/2,s/2,s*.4*.362,0,7,true);t.clip('evenodd');
  t.globalCompositeOperation='multiply';t.fillStyle=o.finish==='black'?'#303136':o.discColour;t.fillRect(0,0,s,s);t.restore()
 };
 const turn=o.turn*Math.PI/180;
 if(o.design==='piece'){
  const layer=n=>{const l=newCanvas(s,s),t=l.getContext('2d');t.imageSmoothingQuality='high';part(t,n);if(o.finish!=='silver'){const keep=newCanvas(s,s),k=keep.getContext('2d');k.drawImage(l,0,0);colour(t);t.globalCompositeOperation='destination-in';t.drawImage(keep,0,0)}return l};
  x.translate(s/2,s/2);x.rotate(turn);x.translate(-s/2,-s/2);x.drawImage(layer('base'),0,0);x.translate(s*.054,-s*.054);x.translate(s/2,s/2);x.rotate(5*Math.PI/180);x.translate(-s/2,-s/2);x.drawImage(layer('piece'),0,0);return c
 }
 part(x,'metal');if(o.finish!=='silver'){colour(x);const keep=newCanvas(s,s),k=keep.getContext('2d');part(k,'metal');x.globalCompositeOperation='destination-in';x.drawImage(keep,0,0);x.globalCompositeOperation='source-over'}
 x.translate(s/2,s/2);x.rotate(turn);x.translate(-s/2,-s/2);part(x,'seams');return c
}
/* Where everything goes. "aim" is where the face should be: across, down and how tall the head is. */
function coverPlan(o,W,H){
 const S=Math.min(W,H),m=S*.075,wide=W>H*1.2,tall=H>W*1.2,high=tall?S*.36:S*.21,box=(x,y,w,h)=>({x,y,w,h}),p={m,S,wide,tall,box:box(m,H-m-high,W-2*m,high)},d=o.design,left=box(m,H*.5-S*.28,W*.46-m,S*.56);
 if(d==='portrait'){if(wide)p.side=box(W*.36,0,W*.64,H);p.aim=wide?{fx:.52,fy:.45,fh:.5}:{fx:.5,fy:tall?.36:.38,fh:tall?.27:.4};p.box=wide?left:box(m,H-m-S*.34,W-2*m,S*.34);p.middle=wide}
 else if(d==='behind'||d==='cutout'){p.aim=wide?{fx:.7,fy:.62,fh:.5}:{fx:.5,fy:tall?.64:.69,fh:tall?.26:.44};p.big=box(m*.7,m+S*.055,W-1.4*m,tall?H*.34:H*(wide?.5:.4))}
 else if(d==='grooves'||d==='echo'){p.aim=wide?{fx:.7,fy:.5,fh:.5}:{fx:.5,fy:tall?.42:.4,fh:tall?.25:.4,floor:tall?.84:.9};if(wide){p.box=left;p.middle=true}}
 else if(d==='close'){p.aim=wide?{fx:.66,fy:.46,fh:.95}:{fx:.5,fy:.45,fh:tall?.5:.82};p.box=box(m,H-m-S*.13,wide?W*.5:W-2*m,S*.13)}
 else if(d==='frame'){p.photo=wide?box(W-H+m,m,H-2*m,H-2*m):box(m,m,W-2*m,tall?H*.68:H*.7);p.aim={fx:.5,fy:.42,fh:wide?.42:.44};p.box=wide?box(m,H*.5-S*.28,W-H-m*.6,S*.56):box(m,p.photo.y+p.photo.h+S*.035,W-2*m,H-m*.8-(p.photo.y+p.photo.h+S*.035));p.middle=wide}
 else if(d==='edge')wide?Object.assign(p,{disc:{x:W*.9,y:H*.5,d:H*1.22},box:left,middle:true}):p.disc={x:W*(tall?.86:.9),y:tall?H*.3:H*.28,d:tall?W*1.2:S*.92};
 else if(['disc','piece'].includes(d))wide?Object.assign(p,{disc:{x:W-H*.52,y:H*.5,d:H*.76},box:box(m,H*.5-S*.28,W-H-m,S*.56),middle:true}):p.disc={x:W/2,y:tall?H*.4:S*.385,d:tall?W*.84:S*.6};
 else if(d==='type')p.box=box(m,m,W-2*m,H-2*m-S*.02);
 else if(d==='rings')p.box=box(m,H-m-S*.4,W-2*m,S*.4);
 if(o.pos==='top'&&!p.middle&&!p.big&&d!=='type'){p.box={...p.box,y:H-p.box.y-p.box.h};if(p.disc)p.disc.y=H-p.disc.y;if(p.photo)p.photo.y=H-p.photo.y-p.photo.h;if(p.aim&&['portrait','grooves','echo'].includes(d)){p.aim.fy=tall?.6:.62;delete p.aim.floor}}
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
/* The big name that the artist stands in front of. As large as it can be across the picture. */
function coverBig(x,o,p,ink){
 const [,weight,face,,track]=COVER_FONTS[o.font],lead=o.font==='condensed'?.82:.9,title=(o.caps?o.title.toUpperCase():o.title).trim(),b=p.big,words=title.split(/\s+/).filter(Boolean),set=n=>{x.font=`${weight} ${n}px ${face}, sans-serif`;if('letterSpacing' in x)x.letterSpacing=(n*track).toFixed(2)+'px'};let best={fs:0,lines:[]};
 for(let cuts=0;cuts<2**Math.min(7,Math.max(0,words.length-1));cuts++){const lines=[words[0]||''];for(let i=1;i<words.length;i++)if(i<8&&cuts>>(i-1)&1)lines.push(words[i]);else lines[lines.length-1]+=' '+words[i];if(lines.length>3)continue;set(100);const fs=Math.min(...lines.map(l=>b.w/Math.max(1,x.measureText(l).width)*100),b.h/(lines.length*lead));if(fs>best.fs)best={fs,lines}}
 const fs=best.fs*Math.min(1.25,o.text);set(fs);x.fillStyle=ink;x.textBaseline='alphabetic';x.textAlign='center';let y=b.y+Math.max(fs*.7,x.measureText(best.lines[0]).actualBoundingBoxAscent||0);for(const l of best.lines){x.fillText(l,b.x+b.w/2,y);y+=fs*lead}if('letterSpacing' in x)x.letterSpacing='0px'
}
function coverRings(x,o,W,H,S,cx,cy,ink,from){
 const far=Math.hypot(W,H),rnd=seededCover(7),g=x.createConicGradient?.((o.turn+20)*Math.PI/180,cx,cy),w=ink==='#ffffff';
 if(g)for(const [a,v] of [[0,.2],[.09,1],[.19,.3],[.34,.17],[.43,.7],[.49,1],[.6,.26],[.74,.17],[.83,.6],[.92,.22],[1,.2]])g.addColorStop(a,w?`rgba(255,255,255,${v})`:`rgba(11,11,12,${v})`);
 x.save();x.strokeStyle=g||ink;x.lineWidth=Math.max(.6,S*.0015);let n=0,stop=12;
 for(let r=from;r<far;r+=S*.0088){if(++n===stop){r+=S*.016;n=0;stop=9+Math.floor(rnd()*8)}x.globalAlpha=.5+rnd()*.5;x.beginPath();x.arc(cx,cy,r,0,7);x.stroke()}
 x.restore()
}
function drawCover(canvas,W,H,o){
 canvas.width=W;canvas.height=H;const x=canvas.getContext('2d'),p=coverPlan(o,W,H),{S}=p,ink=inkOn(o.colour),d=o.design,P=o.photo,has=!!P,cut=has&&P.cut&&o.cut,words=!!(o.title||o.artist).trim();let text=ink;
 x.imageSmoothingQuality='high';x.fillStyle=o.colour;x.fillRect(0,0,W,H);
 const veil=(rgb,strong)=>{if(!words)return;const b=p.box,up=o.pos==='top',g=p.middle?x.createLinearGradient(0,0,W*.62,0):x.createLinearGradient(0,up?0:H,0,up?Math.min(H,b.y+b.h*1.55):Math.max(0,b.y-b.h*.55)),[s,m]=strong;g.addColorStop(0,`rgba(${rgb},${s})`);g.addColorStop(.5,`rgba(${rgb},${m})`);g.addColorStop(1,`rgba(${rgb},0)`);x.fillStyle=g;x.fillRect(0,0,W,H)};
 const shade=()=>{if(o.shade){x.fillStyle=`rgba(8,8,9,${o.shade*.85})`;x.fillRect(0,0,W,H)}},cx=p.aim?p.aim.fx*W+(has?o.x*W:0):0,cy=p.aim?p.aim.fy*H+(has?o.y*H:0):0;
 if(p.aim&&!has){x.fillStyle=ink==='#ffffff'?'rgba(255,255,255,.08)':'rgba(0,0,0,.08)';const r=p.photo||{x:0,y:0,w:W,h:H};x.fillRect(r.x,r.y,r.w,r.h);if(p.big)coverBig(x,o,p,ink)}
 else if(d==='portrait'||d==='close'){const r=p.side||{x:0,w:W};x.drawImage(coverPhoto(o,r.w,H,p.aim),r.x,0);shade();text='#ffffff';
  if(p.side){x.fillStyle='#08080a';x.fillRect(0,0,r.x+1,H);const g=x.createLinearGradient(r.x,0,r.x+r.w*.45,0);g.addColorStop(0,'rgba(8,8,10,1)');g.addColorStop(1,'rgba(8,8,10,0)');x.fillStyle=g;x.fillRect(r.x,0,r.w,H)}else veil('8,8,9',d==='close'?[.7,.3]:[.88,.5])}
 else if(d==='behind'){
  /* When the face fills the photo, the wall is painted on and the artist is made smaller, so the name can be read. */
  const s=photoSpot(o,W,H,p.aim,false),full=!cut||!P.wall||P.face.h*s.H<p.aim.fh*H*1.15*o.zoom,dark=`rgba(8,8,9,${.3+o.shade*.6})`;text='#ffffff';
  if(full)x.drawImage(coverPhoto(o,W,H,p.aim),0,0);
  else{const [r,g,b]=P.wall,l=r*.3+g*.59+b*.11,c=o.look==='plain'||o.look==='soft'?[r,g,b]:o.look==='tone'?rgbOf(o.colour):[l,l,l],v=x.createRadialGradient(W*.5,H*.42,0,W*.5,H*.42,Math.hypot(W,H)*.6);v.addColorStop(0,`rgb(${c.map(n=>Math.round(n))})`);v.addColorStop(1,`rgb(${c.map(n=>Math.round(n*.62))})`);x.fillStyle=v;x.fillRect(0,0,W,H)}
  x.fillStyle=dark;x.fillRect(0,0,W,H);coverBig(x,o,p,text);if(cut)x.drawImage(full?coverSame(o,W,H,p.aim):coverPhoto(o,W,H,p.aim,true),0,0)
 }else if(d==='cutout'){
  if(cut){coverBig(x,o,p,ink);x.drawImage(coverPhoto(o,W,H,p.aim,true),0,0)}else{x.drawImage(coverPhoto({...o,look:'tone'},W,H,p.aim),0,0);coverBig(x,o,p,ink)}
 }else if(d==='grooves'){
  if(cut){coverRings(x,o,W,H,S,cx,cy,ink,S*.2*o.size);x.drawImage(coverPhoto(o,W,H,p.aim,true),0,0);veil(rgbOf(o.colour),[1,.86])}
  else{x.drawImage(coverPhoto(o,W,H,p.aim),0,0);x.fillStyle=`rgba(8,8,9,${.18+o.shade*.6})`;x.fillRect(0,0,W,H);coverRings(x,o,W,H,S,cx,cy,'#ffffff',p.aim.fh*H*.62*o.size);text='#ffffff';veil('8,8,9',[.92,.6])}
 }else if(d==='echo'){
  if(cut){const c=coverPhoto(o,W,H,p.aim,true),step=W*(p.wide?.085:.13)*o.size;for(const n of [3,2,1])for(const side of p.wide?[-1]:[-1,1]){x.globalAlpha=[0,.42,.22,.1][n];x.drawImage(c,side*step*n,0)}x.globalAlpha=1;x.drawImage(c,0,0);veil(rgbOf(o.colour),[1,.86])}
  else{const c=coverPhoto(o,W,H,p.aim);x.drawImage(c,0,0);for(const n of [1,2]){x.globalAlpha=.38/n;x.drawImage(c,W*.07*n*o.size,0);x.drawImage(c,-W*.07*n*o.size,0)}x.globalAlpha=1;shade();text='#ffffff';veil('8,8,9',[.9,.55])}
 }else if(d==='frame'){const r=p.photo;x.drawImage(coverPhoto(o,r.w,r.h,p.aim),r.x,r.y,r.w,r.h)}
 else if(d==='rings'){coverRings(x,o,W,H,S,W*(.62+o.dx),(o.pos==='top'?H*.64:H*.36)+o.dy*S,ink,S*.13*o.size);veil(rgbOf(o.colour),[1,.86])}
 if(p.disc&&coverParts.piece){const i=coverDisc(o,p.disc.d),s=p.disc.d/.8;x.drawImage(i,p.disc.x-s/2,p.disc.y-s/2,s,s)}
 if(p.big){const a=o.caps?o.artist.trim().toUpperCase():o.artist.trim();if(a){let n=S*.032*Math.min(1.25,Math.max(.85,o.text));const set=()=>{x.font=`500 ${n}px "Instrument Sans", sans-serif`};set();while(x.measureText(a).width>W-2*p.m&&n>4){n*=.95;set()}x.fillStyle=text;x.textAlign='center';x.textBaseline='alphabetic';x.globalAlpha=.85;x.fillText(a,W/2,p.m*.75+n*.8);x.globalAlpha=1}}
 else coverText(x,o,p,text);
 if(o.logo&&coverParts.piece){const n=S*.05,low=p.middle||d==='type'||p.big||d==='frame'||o.pos==='top',lx=W-p.m-n,ly=low?H-p.m*(d==='frame'?.9:1)-n:p.m,s=n/.8;for(const k of ['metal','seams'])x.drawImage(coverParts[k].small,lx+n/2-s/2,ly+n/2-s/2,s,s)}
 return p
}
/* The cut-out artist at exactly the same place as in the full photo. */
function coverSame(o,w,h,aim){
 const full=coverPhoto(o,w,h,aim),s=photoSpot(o,w,h,aim,false),m=newCanvas(w,h),x=m.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(o.photo.cut,s.x,s.y,s.W,s.H);x.globalCompositeOperation='source-in';x.drawImage(full,0,0);return m
}
/* ---- Finished suggestions, made from the photo ---- */
const hexOf=(h,s,l)=>{const f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')};return '#'+f(0)+f(8)+f(4)};
function coverIdeas(P,turn){
 const own=P.hue==null?[]:[hexOf(P.hue,.62,.42),hexOf((P.hue+180)%360,.6,.5)],bright=[...own,'#c8322b','#e5b53a','#2646c9','#e8622c','#1f6b4c','#e79bb4','#5b3aa8'],col=n=>bright[(n+turn*3)%bright.length],calm=n=>['#0b0b0c','#f3f3f1','#26272b','#c9ccd2'][(n+turn)%4],font=n=>['modern','condensed','serif'][(n+turn)%3],grey=n=>['mono','film','hard'][(n+turn)%3],any=n=>['mono','plain','film'][(n+turn)%3];
 const base={size:1,text:1,zoom:1,x:0,y:0,dx:0,dy:0,turn:turn*47%360,pos:'bottom',align:'left',caps:false,shade:.1,fix:true,cut:!!P.cut&&P.clean,finish:'silver'},I=(design,look,colour,f,more)=>({...base,design,look,colour,font:f,caps:f==='condensed',...more});
 const free=[I('portrait',any(0),'#0b0b0c',font(0)),I('grooves',any(turn),'#0b0b0c',font(0)),I('close',grey(2),'#0b0b0c','modern'),I('frame',any(1),calm(1),font(0)),I('portrait','tone',col(0),font(1)),I('echo',grey(0),'#0b0b0c',font(0)),I('portrait','dots',calm(0),font(1)),I('frame','hard',calm(2),font(1)),I('frame','tone',col(1),font(2)),I('close','tone',col(2),font(1))];
 if(!(P.cut&&P.clean))return free;
 return [free[0],I('grooves',grey(0),'#0b0b0c',font(0)),I('behind',any(0),'#0b0b0c',font(1)),I('cutout',grey(0),col(0),font(1)),I('grooves',grey(0),col(1),font(0)),free[3],I('echo',grey(0),calm(0),font(0)),free[2],I('cutout','dots',col(2),font(1)),I('grooves','mono',calm(1),font(2)),free[4],free[8]]
}

/* ---- The panel ---- */
const coverMemory={photo:null,title:'',from:null};
function renderCoverPanel(host){
 const kept=load('cover-look2',{}),o={design:'grooves',shape:'square',colour:'#0b0b0c',discColour:'#c8322b',finish:'silver',look:'mono',font:'modern',pos:'bottom',align:'left',caps:false,logo:false,fix:true,cut:true,text:1,size:1,turn:0,shade:.1,artist:'',...kept,title:coverMemory.title,photo:coverMemory.photo,zoom:1,x:0,y:0,dx:0,dy:0};
 const list=()=>o.photo?COVER_DESIGNS:COVER_PLAIN,known=()=>{if(!list().some(d=>d[0]===o.design))o.design=o.photo?'portrait':'rings'};known();if(!COVER_SHAPES[o.shape])o.shape='square';if(!COVER_FONTS[o.font])o.font='modern';
 const pills=(name,legend,items)=>`<fieldset class="style-picker" data-for="${name}"><legend>${legend}</legend>${items.map(([id,n])=>`<label><input type="radio" name="${name}" value="${id}"/><span>${n}</span></label>`).join('')}</fieldset>`,range=(name,label,min,max,step)=>`<label data-for="${name}">${label}<input name="${name}" type="range" min="${min}" max="${max}" step="${step}"/></label>`,check=(name,label)=>`<label class="check-row" data-for="${name}"><input type="checkbox" name="${name}"/> ${label}</label>`;
 const colours=(name,legend)=>`<fieldset class="colour-picker" data-for="${name}"><legend>${legend}</legend>${COVER_COLOURS.map(([c,n])=>`<label title="${n}"><input type="radio" name="${name}" value="${c}" aria-label="${n}"/><span style="--c:${c}"></span></label>`).join('')}<label class="own-colour" title="Your own colour"><input type="color" data-own="${name}" value="${o[name]}" aria-label="Your own colour"/><span></span></label></fieldset>`;
 host.innerHTML=`<div class="admin-section-head"><div><h3>Cover art maker</h3><p>Add a photo of the artist and get finished covers to choose from. The photo stays on this device until you use the cover.</p></div></div>
 <form class="cover-start admin-form" id="cover-words"><label class="cover-drop"><input name="image" type="file" accept="image/*"/><span class="cover-seen" hidden></span><span class="cover-drop-text"><b>Add a photo of the artist</b><small>Drop it here or click to choose. One person, close and sharp, works best.</small></span></label><div class="cover-names"><label>Title<input name="title" maxlength="60" placeholder="Song or album title" autocomplete="off"/></label><label>Artist<input name="artist" maxlength="60" placeholder="Artist name" autocomplete="off"/></label><p id="cover-tell" role="status"></p></div></form>
 <section class="cover-ideas"><div class="cover-ideas-head"><h4></h4><button type="button" class="plain-button" id="cover-more">More suggestions</button></div><div class="cover-designs" role="group" aria-label="Suggestions"></div></section>
 <div class="cover-maker"><div class="admin-card cover-stage"><canvas id="cover-canvas" role="img" aria-label="Cover preview"></canvas></div><form class="admin-form" id="cover-form">
 <div class="cover-steps"><button type="button" class="plain-button" data-step="-1">Undo</button><button type="button" class="plain-button" data-step="1">Redo</button></div>
 <fieldset class="style-picker" data-for="design"><legend>Layout</legend><div id="cover-layouts"></div></fieldset>
 <div class="photo-tools">${pills('look','Photo look',COVER_LOOKS)}${check('cut','Cut out the artist')}${check('fix','Better light and contrast')}${range('zoom','Photo size',.6,2.5,.02)}${range('shade','Darker photo',0,1,.05)}</div>
 ${colours('colour','Colour')}
 <div class="disc-tools">${pills('finish','Disc',[['silver','Silver'],['black','Black'],['colour','Colour']])}${colours('discColour','Disc colour')}${range('size','Size',.5,1.8,.02)}${range('turn','Turn the light',0,360,1)}</div>
 ${pills('font','Letters',Object.entries(COVER_FONTS).map(([id,f])=>[id,f[0]]))}${check('caps','Only capital letters')}${range('text','Text size',.5,1.6,.05)}
 ${pills('pos','Text position',[['bottom','Bottom'],['top','Top']])}${pills('align','Text side',[['left','Left'],['center','Middle']])}
 ${check('logo','Small Puzzle logo in the corner')}
 ${pills('shape','Shape',Object.entries(COVER_SHAPES).map(([id,s])=>[id,s[0]]))}
 <button type="button" class="admin-action" id="cover-download">Download PNG</button>
 <div class="cover-beat"><label>Use on a beat in the store<select name="beat"><option value="">Choose a beat</option>${beats.map(b=>`<option value="${escapeHtml(b.id)}">${escapeHtml(b.title)}</option>`).join('')}</select></label><div><button type="button" class="plain-button" id="cover-use" disabled>Use this cover</button><button type="button" class="plain-button" id="cover-stamp" hidden>Bring back the stamp</button></div><small id="cover-beat-note">Nothing changes in the store until you say yes.</small></div></form></div>`;
 const f=$('#cover-form'),words=$('#cover-words'),cv=$('#cover-canvas'),grid=host.querySelector('.cover-designs'),tell=t=>{$('#cover-tell').textContent=t};let queued=false,plan=null,later,ideas=[],turn=0,round=0,busy=0;
 const remember=()=>{const {title,photo,zoom,x,y,dx,dy,...rest}=o;save('cover-look2',rest);coverMemory.title=o.title;coverMemory.photo=o.photo};
 const shown=()=>({...o,title:o.title||(o.photo||!o.artist?'Title':''),artist:o.artist});
 const fit=()=>{
  const P=o.photo,d=o.design,show=(n,on)=>{f.querySelector(`[data-for=${n}]`).hidden=!on},disc=['disc','edge','piece'].includes(d);
  host.querySelector('.photo-tools').hidden=!P;show('cut',!!P?.cut&&['behind','cutout','grooves','echo'].includes(d));show('shade',!!P&&(['portrait','close','behind'].includes(d)||!(o.cut&&P.cut)&&['grooves','echo'].includes(d)));
  show('finish',disc);show('discColour',disc&&o.finish==='colour');show('size',disc||['grooves','rings','echo'].includes(d));show('turn',disc||['grooves','rings'].includes(d));show('pos',!plan?.middle&&!plan?.big&&d!=='type');show('align',!plan?.big);
  const beat=beats.find(b=>b.id===f.beat.value);$('#cover-use').disabled=!beat||o.shape!=='square';$('#cover-stamp').hidden=!beat||!ownCover(beat);$('#cover-beat-note').textContent=beat&&o.shape!=='square'?'Beats need the square shape.':'Nothing changes in the store until you say yes.'
 };
 /* The suggestions are drawn one by one, so the page never stops. */
 const paintIdeas=async()=>{const mine=++round;for(const [i,c] of [...grid.querySelectorAll('canvas')].entries()){await nextFrame();if(mine!==round||!c.isConnected)return;drawCover(c,340,340,{...shown(),...ideas[i],shape:'square',logo:false})}};
 const layouts=()=>{$('#cover-layouts').innerHTML=list().map(([id,n])=>`<label><input type="radio" name="design" value="${id}" ${id===o.design?'checked':''}/><span>${n}</span></label>`).join('')};
 const propose=()=>{
  const P=o.photo,plain=['modern','condensed','serif'];host.querySelector('.cover-ideas h4').textContent=P?'Pick one to start from':'No photo right now? Start from the record';
  ideas=P?coverIdeas(P,turn):COVER_PLAIN.map(([d],i)=>({design:d,colour:turn?COVER_COLOURS[(i*3+turn*2)%COVER_COLOURS.length][0]:'#0b0b0c',font:turn?plain[(i+turn)%3]:'modern',caps:!!turn&&(i+turn)%3===1,finish:['silver','black','silver'][(i+turn)%3===1&&turn?1:0],size:1,text:1,zoom:1,x:0,y:0,dx:0,dy:0,turn:turn*47%360,pos:'bottom',align:'left'}));
  grid.innerHTML=ideas.map((x,i)=>`<button type="button" data-idea="${i}" aria-pressed="false"><canvas width="340" height="340" aria-hidden="true"></canvas><span>${list().find(d=>d[0]===x.design)[1]}</span></button>`).join('');layouts();paintIdeas()
 };
 const use=i=>{Object.assign(o,ideas[i]);grid.querySelectorAll('button').forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));mark();remember();draw()};
 grid.onclick=e=>{const b=e.target.closest('[data-idea]');if(!b)return;use(Number(b.dataset.idea));const r=cv.getBoundingClientRect();if(r.top>innerHeight-240||r.bottom<200)cv.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'center'})};
 $('#cover-more').onclick=()=>{turn++;propose()};
 /* Every change can be taken back, step by step. The photo comes along. */
 const steps=[];let at=-1,wait;const same=(a,b)=>!!a&&Object.keys(b).every(k=>a[k]===b[k]),arrows=()=>host.querySelectorAll('[data-step]').forEach(b=>b.disabled=b.dataset.step==='1'?at>=steps.length-1:at<1&&same(steps[0],o)),note=()=>{clearTimeout(wait);if(!same(steps[at],o)){steps.splice(at+1);steps.push({...o});if(steps.length>80)steps.shift();at=steps.length-1}arrows()};
 const step=d=>{note();if(!steps[at+d])return;const had=o.photo;at+=d;Object.assign(o,steps[at]);mark();remember();if(had!==o.photo){seen();propose()}draw();arrows()};
 host.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>step(Number(b.dataset.step)));
 host.onkeydown=e=>{if(!(e.metaKey||e.ctrlKey)||e.key.toLowerCase()!=='z'||!f.isConnected)return;e.preventDefault();step(e.shiftKey?1:-1)};
 const draw=()=>{clearTimeout(wait);wait=setTimeout(note,350);arrows();if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;if(!cv.isConnected)return;const [,w,h]=COVER_SHAPES[o.shape],k=1000/Math.max(w,h);plan=drawCover(cv,Math.round(w*k),Math.round(h*k),shown());fit()})};
 const blob=async(w,h)=>{await loadCoverParts();const big=newCanvas(w,h);drawCover(big,w,h,o);return new Promise((res,rej)=>big.toBlob(b=>b?res(b):rej(new Error('export')),'image/png'))};
 const mark=()=>{layouts();words.elements.title.value=o.title;words.elements.artist.value=o.artist;for(const i of f.querySelectorAll('input[type=radio]'))i.checked=i.value===o[i.name];for(const i of f.querySelectorAll('input[type=checkbox]'))i.checked=!!o[i.name];for(const i of f.querySelectorAll('[data-own]')){i.value=o[i.dataset.own];i.closest('.own-colour').classList.toggle('is-on',!COVER_COLOURS.some(c=>c[0]===o[i.dataset.own]))}for(const i of f.querySelectorAll('input[type=range]'))i.value=o[i.name]};
 const seen=()=>{const box=host.querySelector('.cover-seen'),P=o.photo;box.hidden=!P;box.replaceChildren();if(P){const c=newCanvas(120,120);c.getContext('2d').drawImage(coverPhoto({...o,photo:P,look:'plain',zoom:1,x:0,y:0},120,120,{fx:.5,fy:.45,fh:.5}),0,0);box.append(c)}host.querySelector('.cover-drop b').textContent=P?'Change the photo':'Add a photo of the artist';host.querySelector('.cover-drop small').hidden=!!P;host.querySelector('.cover-drop').classList.toggle('has-photo',!!P)};
 const take=async file=>{
  if(!file)return;const mine=++busy;tell('Opening the photo…');host.querySelector('.cover-drop').classList.add('is-busy');
  try{const P=await readPhoto(file,tell);if(mine!==busy||!f.isConnected)return;note();o.photo=P;turn=0;propose();use(P.cut&&P.clean?1:0);seen();tell(P.failed?'The artist could not be cut out right now, so the whole photo is used.':P.cut&&P.clean?'Done. The artist is cut out and in place.':'Done. The background is busy, so these use the whole photo. A photo against a plain wall gives more choices.')}
  catch(e){console.error(e);if(mine===busy)tell('That image could not be opened. Try a JPG or PNG.')}
  if(mine===busy)host.querySelector('.cover-drop')?.classList.remove('is-busy')
 };
 words.onsubmit=f.onsubmit=e=>e.preventDefault();
 words.oninput=e=>{const t=e.target;if(t.name==='image'){take(t.files[0]);return}o[t.name]=t.value;remember();draw();clearTimeout(later);later=setTimeout(paintIdeas,300)};
 const drop=host.querySelector('.cover-drop');for(const n of ['dragenter','dragover'])drop.addEventListener(n,e=>{e.preventDefault();drop.classList.add('is-over')});for(const n of ['dragleave','drop'])drop.addEventListener(n,()=>drop.classList.remove('is-over'));drop.addEventListener('drop',e=>{e.preventDefault();take([...e.dataTransfer.files].find(x=>x.type.startsWith('image/')))});
 f.oninput=e=>{const t=e.target;
  if(t.dataset.own){o[t.dataset.own]=t.value;mark()}
  else if(t.name==='beat'){const b=beats.find(x=>x.id===t.value);if(b&&!o.title.trim()){o.title=b.title;mark()}}
  else if(t.type==='checkbox')o[t.name]=t.checked;else if(t.type==='range')o[t.name]=Number(t.value);else if(t.name in o){o[t.name]=t.value;if(t.name==='design')o.dx=o.dy=0;if(t.name==='colour'||t.name==='discColour')mark()}
  remember();draw()};
 /* Drag in the picture: the photo when there is one, otherwise the record. */
 let hold=null;const spot=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]};
 cv.onpointerdown=e=>{const [x,y]=spot(e);if(!o.photo&&!plan?.disc&&o.design!=='rings')return;hold={x,y,o:{...o}};cv.setPointerCapture(e.pointerId);cv.classList.add('is-held')};
 cv.onpointermove=e=>{if(!hold)return;const [x,y]=spot(e),dx=x-hold.x,dy=y-hold.y,S=Math.min(cv.width,cv.height),lim=(v,m)=>Math.min(m,Math.max(-m,v)),r=plan.photo?[cv.width/plan.photo.w,cv.height/plan.photo.h]:[1,1];if(o.photo){o.x=lim(hold.o.x+dx*r[0],1);o.y=lim(hold.o.y+dy*r[1],1)}else{o.dx=lim(hold.o.dx+dx*cv.width/S,1.2);o.dy=lim(hold.o.dy+dy*cv.height/S,1.2)}draw()};
 cv.onpointerup=cv.onpointercancel=()=>{hold=null;cv.classList.remove('is-held')};
 $('#cover-download').onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{const [,w,h]=COVER_SHAPES[o.shape],a=document.createElement('a');a.href=URL.createObjectURL(await blob(w,h));a.download=([o.artist,o.title].filter(x=>x.trim()).join(' ').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')||'cover')+(o.shape==='square'?'':'-'+o.shape)+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}catch(err){console.error(err);showToast('Could not create the file.')}b.disabled=false};
 const change=async(b,url,done)=>{const n=await updateBeat(b.id,{cover_url:url});beats=beats.map(x=>x.id===n.id?n:x);fit();showToast(done)};
 $('#cover-use').onclick=async e=>{const b=beats.find(x=>x.id===f.beat.value),button=e.currentTarget;if(!b||!confirm(`Put this cover on "${b.title}"?${b.status==='live'?' Visitors see it right away.':''} You can bring back the stamp whenever you want.`))return;button.disabled=true;try{await change(b,await storePostMedia(new File([await blob(1200,1200)],'cover.png',{type:'image/png'})),b.status==='live'?'Cover is live in the store.':'Cover saved.')}catch(err){console.error(err);showToast('Could not save the cover.')}fit()};
 $('#cover-stamp').onclick=async()=>{const b=beats.find(x=>x.id===f.beat.value);if(!b||!confirm(`Take away the cover on "${b.title}" and show the stamp again?`))return;try{await change(b,null,'The stamp is back.')}catch(err){console.error(err);showToast('Could not change the cover. Try again.')}};
 document.addEventListener('storechange',function again(){if(f.isConnected)fit();else document.removeEventListener('storechange',again)});
 mark();seen();propose();draw();
 const from=coverMemory.from;coverMemory.from=null;if(from){o.artist=from.name;mark();draw();tell('Getting the photo…');fetch(from.photo).then(r=>{if(!r.ok)throw new Error(r.status);return r.blob()}).then(take).catch(e=>{console.error(e);tell('Could not get the photo. Add it here instead.')})}
 Promise.allSettled([loadCoverParts(),...Object.values(COVER_FONTS).map(([,w,n])=>document.fonts.load(`${w} 40px ${n}`,'Aå')),document.fonts.load('500 40px "Instrument Sans"','Aå')]).then(r=>{if(r[0].status==='rejected')showToast('The record could not be loaded. Reload the page.');if(!f.isConnected)return;draw();paintIdeas()})
}
