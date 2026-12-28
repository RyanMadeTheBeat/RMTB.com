/* Studio: add many beats at once. Drop a folder or pick files; every song becomes a row that can be checked before upload.
   Songs are opened one at a time and never kept in memory, so big folders work too. */
const AUDIO_FILE=/\.(mp3|wav|aiff?|m4a|flac|ogg)$/i,IMAGE_FILE=/\.(jpe?g|png|webp)$/i,MAX_BATCH=100;
const batch={rows:[],note:'',uploading:false,stop:false,reading:false,defaults:null};
const batchAudio=new Audio();let batchPlaying=null;
batchAudio.addEventListener('timeupdate',()=>{if(batchPlaying&&batchAudio.currentTime>=batchPlaying.start+CLIP_SECONDS)stopBatchAudio()});
batchAudio.addEventListener('ended',()=>stopBatchAudio());
function stopBatchAudio(){batchAudio.pause();if(batchPlaying){const r=batchPlaying;batchPlaying=null;URL.revokeObjectURL(batchAudio.src);const b=$(`[data-row="${r.id}"] [data-act=listen]`);if(b)b.textContent='Listen'}}

/* ---- Reading names and sound ---- */
function readName(file){
 let s=file.replace(/\.[^.]+$/,'').replace(/_+/g,' ').replace(/\s+/g,' ').trim(),bpm=null,key=null,m;
 if((m=s.match(/(?:^|[\s([-])(\d{2,3})\s*bpm\b/i)||s.match(/\bbpm\s*(\d{2,3})\b/i))&&m[1]>=40&&m[1]<=220){bpm=Number(m[1]);s=s.replace(m[0],/^[(\[]/.test(m[0])?m[0][0]:' ')}
 const k=s.match(bpm?/(?:^|[\s([-])([A-G])(#|♯|b|♭)?\s?(m|min|minor|maj|major)?(?=$|[\s)\],-])/:/(?:^|[\s([-])([A-G])(#|♯|b|♭)?\s?(min|minor|maj|major)(?=$|[\s)\],-])/i);
 if(k&&(!bpm||k[2]||k[3]||/[\s([-][A-G]\s*[)\]]?\s*$/.test(s))){key=k[1].toUpperCase()+(k[2]?/[#♯]/.test(k[2])?'#':'b':'')+(/^mi?n?/i.test(k[3]||'')&&!/^maj/i.test(k[3])?'m':'');s=s.replace(k[0],/^[(\[]/.test(k[0])?k[0][0]:' ')}
 s=s.replace(/^\d{1,2}\s*[-.)]\s+/,'').replace(/[([]\s*[)\]]/g,' ').replace(/\s+/g,' ').replace(/^[\s\-,]+|[\s\-,]+$/g,'');
 return {title:(s||file.replace(/\.[^.]+$/,'')).slice(0,80),bpm,key}
}
function fftMag(re,im){
 const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]]}}
 im.fill(0);
 for(let len=2;len<=n;len<<=1){const a=-2*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a),h=len>>1;for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let k=0;k<h;k++){const p=i+k,q=p+h,tr=re[q]*cr-im[q]*ci,ti=re[q]*ci+im[q]*cr;re[q]=re[p]-tr;im[q]=im[p]-ti;re[p]+=tr;im[p]+=ti;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t}}}
 for(let i=0;i<n/2;i++)re[i]=Math.hypot(re[i],im[i])
}
const breathe=()=>new Promise(r=>setTimeout(r));
/* Tempo: how strongly the hits repeat at each speed. A suggestion, half and double time are easy to mix up. */
async function guessBpm(x,rate){
 const N=512,hop=128,frames=Math.floor((x.length-N)/hop);if(frames<400)return null;
 const re=new Float32Array(N),im=new Float32Array(N),flux=new Float32Array(frames);let prev=new Float32Array(N/2),cur=new Float32Array(N/2);
 for(let f=0;f<frames;f++){for(let i=0;i<N;i++)re[i]=x[f*hop+i]*(.5-.5*Math.cos(2*Math.PI*i/N));fftMag(re,im);let s=0;for(let i=1;i<N/2;i++){cur[i]=Math.log1p(40*re[i]);if(cur[i]>prev[i])s+=cur[i]-prev[i]}flux[f]=f?s:0;[prev,cur]=[cur,prev];if(f%1500===0)await breathe()}
 const w=Math.round(rate/hop/2);let run=0;const mean=new Float32Array(frames);for(let f=0;f<frames;f++){run+=flux[f];if(f>=w)run-=flux[f-w];mean[f]=run/Math.min(f+1,w)}for(let f=0;f<frames;f++)flux[f]=Math.max(0,flux[f]-mean[f]);
 const fps=rate/hop,maxLag=Math.min(frames-1,Math.ceil(fps*60/60*16)+2),ac=new Float32Array(maxLag+2);
 for(let L=1;L<=maxLag;L++){let s=0;for(let f=L;f<frames;f++)s+=flux[f]*flux[f-L];ac[L]=s/(frames-L)}await breathe();
 const at=L=>{const i=Math.floor(L);return i+1>maxLag?0:ac[i]+(ac[i+1]-ac[i])*(L-i)};
 let best=null,top=-1;for(let b=65;b<=185;b+=.25){const L=fps*60/b;let s=0;for(const [m,g] of [[.5,.8],[1,1.2],[2,1],[4,1.2],[8,1.2],[16,1]])if(L*m<maxLag)s+=g*at(L*m);s*=Math.exp(-.5*(Math.log2(b/112)/.75)**2);if(s>top){top=s;best=b}}
 return best&&top>0?Math.round(best):null
}
async function studySong(file){
 const buf=await new OfflineAudioContext(1,1,11025).decodeAudioData(await file.arrayBuffer()),levels=songLevels(buf),start=strongestStart(levels,buf.duration),ch=buf.getChannelData(0),from=Math.max(0,Math.min(ch.length-90*11025,Math.floor((start-20)*11025)));
 return {levels,duration:buf.duration,start,part:ch.slice(from,from+90*11025),rate:buf.sampleRate}
}

/* ---- Collecting files ---- */
async function filesFromDrop(items){
 const out=[],walk=async(entry,path)=>{
  if(entry.isFile){out.push({file:await new Promise((r,j)=>entry.file(r,j)),path:path+entry.name});return}
  const reader=entry.createReader();for(;;){const part=await new Promise((r,j)=>reader.readEntries(r,j));if(!part.length)return;for(const e of part)await walk(e,path+entry.name+'/')}
 };
 for(const e of items)await walk(e,'');return out
}
async function addToBatch(list){
 if(batch.uploading){showToast('Wait until the upload is done.');return}
 const d=batch.defaults,base=p=>p.replace(/\.[^.]+$/,'').toLowerCase(),seen=new Set(batch.rows.map(r=>base(r.path))),covers=new Map(),skipped={stems:0,twice:0,many:0,other:0};
 list=list.filter(x=>!x.path.split('/').some(n=>n.startsWith('.')||n==='__MACOSX')).sort((a,b)=>a.path.localeCompare(b.path,undefined,{numeric:true}));
 for(const x of list)if(IMAGE_FILE.test(x.path))covers.set(base(x.path),x.file);
 const fresh=[];
 for(const x of list){
  if(IMAGE_FILE.test(x.path))continue;
  if(!AUDIO_FILE.test(x.path)){skipped.other++;continue}
  if(/(^|\/)[^/]*\b(stems?|trackouts?)\b[^/]*\//i.test(x.path.replace(/_/g,' '))){skipped.stems++;continue}
  if(seen.has(base(x.path))){skipped.twice++;continue}
  if(batch.rows.length+fresh.length>=MAX_BATCH){skipped.many++;continue}
  seen.add(base(x.path));const n=readName(x.file.name),exists=beats.some(b=>b.title.trim().toLowerCase()===n.title.toLowerCase());
  fresh.push({id:crypto.randomUUID().slice(0,8),file:x.file,path:x.path,...n,genre:d.genre,price:d.price,on:!exists,cover:covers.get(base(x.path))||null,state:'wait',msg:exists?'A beat with this name is already in the store.':'',guess:false})
 }
 batch.rows.push(...fresh);
 batch.note=[!fresh.length&&'No new songs found.',skipped.twice&&`${skipped.twice} skipped: same song in another format or already in the list.`,skipped.stems&&`${skipped.stems} skipped: in a stems folder.`,skipped.many&&`${skipped.many} skipped: the limit is ${MAX_BATCH} at a time.`].filter(Boolean).join(' ');
 renderBatch();studyBatch()
}
async function studyBatch(){
 if(batch.reading)return;batch.reading=true;
 for(let r;(r=batch.rows.find(x=>x.state==='wait'));){
  r.state='reading';paintRow(r);
  try{const s=await studySong(r.file);if(s.duration<10){r.on=false;r.msg='Shorter than 10 seconds.'}
   Object.assign(r,{levels:s.levels,duration:s.duration,start:s.start});
   if(!r.bpm){const g=await guessBpm(s.part,s.rate);if(!r.bpm&&g){r.bpm=g;r.guess=true}}
   r.state='ready'
  }catch(e){console.error(e);r.state='bad';r.on=false;r.msg='This file could not be opened.'}
  if(batch.rows.includes(r))renderRow(r);paintBatch()
 }
 batch.reading=false;paintBatch()
}

/* ---- The list ---- */
const rowEl=r=>$(`[data-row="${r.id}"]`);
function rowText(r){return r.state==='wait'?'Waiting…':r.state==='reading'?'Listening…':r.state==='sending'?'Uploading…':r.msg||[!String(r.key||'').trim()&&'Fill in the key.',!r.bpm?'Fill in the BPM.':r.guess&&'The BPM is a guess, it can be half or double.'].filter(Boolean).join(' ')||'Ready'}
function paintRow(r){const el=rowEl(r);if(!el)return;el.dataset.state=r.state;el.querySelector('.batch-state').textContent=rowText(r);const cv=el.querySelector('canvas');if(cv&&r.levels){drawSong(cv,r.levels,r.duration,r.start,56);el.querySelector('.clip-time').textContent=`Clip ${fmtTime(r.start)}–${fmtTime(r.start+Math.min(CLIP_SECONDS,r.duration))}`}}
function rowHtml(r){
 const v=k=>escapeHtml(r[k]??''),lock=batch.uploading||r.state==='bad'?'disabled':'';
 return `<li class="batch-row" data-row="${r.id}" data-state="${r.state}"><label class="batch-on"><input type="checkbox" data-k="on" ${r.on?'checked':''} ${lock} aria-label="Include ${v('title')}"/></label><div class="batch-main"><div class="batch-fields"><label class="wide">Title<input data-k="title" maxlength="80" value="${v('title')}" ${lock}/></label><label>Genre<input data-k="genre" maxlength="40" list="batch-genres" value="${v('genre')}" ${lock}/></label><label>BPM<input data-k="bpm" type="number" inputmode="numeric" min="40" max="220" value="${v('bpm')}" ${lock}/></label><label>Key<input data-k="key" maxlength="12" value="${v('key')}" ${lock}/></label><label>Price<input data-k="price" type="number" inputmode="numeric" min="1" max="100000" value="${v('price')}" ${lock}/></label></div>${r.levels?`<div class="batch-clip"><button type="button" class="plain-button" data-act="listen">Listen</button><canvas aria-hidden="true"></canvas><input type="range" data-k="start" min="0" max="${Math.floor(Math.max(0,r.duration-CLIP_SECONDS))}" value="${r.start}" ${lock} ${r.duration-CLIP_SECONDS<1?'disabled':''} aria-label="Where the clip starts"/><span class="clip-time"></span></div>`:''}<p class="batch-meta"><span class="batch-state" role="status"></span><small>${escapeHtml(r.path)}${r.cover?' · with cover image':''}</small></p></div><button type="button" class="plain-button batch-x" data-act="drop" aria-label="Take ${v('title')} off the list" ${batch.uploading?'disabled':''}>×</button></li>`
}
function renderRow(r){const el=rowEl(r);if(!el)return;const at=el.contains(document.activeElement)?document.activeElement.dataset.k:'';if(batchPlaying===r)stopBatchAudio();el.outerHTML=rowHtml(r);paintRow(r);if(at)rowEl(r).querySelector(`[data-k="${at}"]`)?.focus()}
function paintBatch(){
 const go=$$('[data-send]');if(!go.length)return;
 const on=batch.rows.filter(r=>r.on),busy=on.some(r=>r.state==='wait'||r.state==='reading'),left=batch.rows.filter(r=>r.state==='wait'||r.state==='reading').length;
 go.forEach(b=>{b.disabled=batch.uploading||busy||!on.length;b.textContent=b.dataset.send==='live'?`PUBLISH ${on.length}`:`Save ${on.length} hidden`});
 $('#batch-clear').textContent=batch.uploading?(batch.stop?'Stopping…':'Stop'):'Clear the list';$('#batch-clear').disabled=batch.uploading&&batch.stop;
 $('#batch-note').textContent=batch.uploading?batch.progress:[left&&`Listening to the songs, ${left} left.`,batch.note].filter(Boolean).join(' ')
}
function renderBatch(){
 const host=$('#beat-batch');if(!host)return;stopBatchAudio();
 const d=batch.defaults??={genre:beats[0]?.genre||'Hip-hop',price:beats[0]?.price||299,label:'NEW',featured:true},lock=batch.uploading?'disabled':'',canFolder='webkitdirectory' in HTMLInputElement.prototype&&!matchMedia('(pointer:coarse)').matches;
 host.innerHTML=`<div class="drop-zone" id="drop-zone"><b>${matchMedia('(pointer:coarse)').matches?'Pick several songs':'Drop a folder or several songs here'}</b><span>MP3 or WAV. Only a 30 second clip of each song is uploaded. Name the files like “Night Run 140bpm F#m” and the BPM and key fill themselves in. A picture with the same name as the song becomes its cover.</span><div><button type="button" class="admin-action" id="pick-files" ${lock}>CHOOSE FILES</button>${canFolder?`<button type="button" class="plain-button" id="pick-folder" ${lock}>Choose a folder</button>`:''}</div><input type="file" id="batch-files" multiple accept="audio/*,image/*,.mp3,.wav,.aif,.aiff,.m4a,.flac" hidden/><input type="file" id="batch-folder" webkitdirectory hidden/></div>
 ${batch.rows.length?`<div class="admin-form batch-box"><fieldset class="batch-all" ${lock}><legend>For every beat in the list</legend><label>Genre<input data-all="genre" maxlength="40" list="batch-genres" value="${escapeHtml(d.genre)}"/></label><label>Price (SEK)<input data-all="price" type="number" inputmode="numeric" min="1" max="100000" value="${d.price}"/></label><label>Tag<select data-all="label">${['','NEW','HOT'].map(l=>`<option value="${l}" ${l===d.label?'selected':''}>${l||'None'}</option>`).join('')}</select></label><label class="check-row"><input type="checkbox" data-all="featured" ${d.featured?'checked':''}/> Home page (first four show)</label></fieldset><datalist id="batch-genres">${[...new Set(['Hip-hop','Trap','Pop','R&B','Rock','Drill','House',...beats.map(b=>b.genre)])].map(g=>`<option value="${escapeHtml(g)}">`).join('')}</datalist><ul class="batch-list">${batch.rows.map(rowHtml).join('')}</ul><div class="batch-foot"><p id="batch-note" role="status"></p><div class="form-actions"><button type="button" class="plain-button" id="batch-clear"></button><button type="button" class="plain-button" data-send="draft"></button><button type="button" class="admin-action" data-send="live"></button></div></div></div>`:batch.note?`<p class="batch-empty" role="status">${escapeHtml(batch.note)}</p>`:''}`;
 batch.rows.forEach(paintRow);paintBatch();
 const files=$('#batch-files'),folder=$('#batch-folder'),take=i=>{const l=[...i.files].map(f=>({file:f,path:f.webkitRelativePath||f.name}));i.value='';if(l.length)addToBatch(l)};
 $('#pick-files').onclick=()=>files.click();if($('#pick-folder'))$('#pick-folder').onclick=()=>folder.click();files.onchange=()=>take(files);folder.onchange=()=>take(folder);
 const box=host.querySelector('.batch-box');if(!box)return;
 box.oninput=e=>{
  const t=e.target,val=t.type==='checkbox'?t.checked:t.type==='number'||t.type==='range'?(t.value===''?'':Number(t.value)):t.value;
  if(t.dataset.all){d[t.dataset.all]=val;if(['genre','price'].includes(t.dataset.all))for(const r of batch.rows){r[t.dataset.all]=val;const i=rowEl(r)?.querySelector(`[data-k="${t.dataset.all}"]`);if(i)i.value=val}return}
  const k=t.dataset.k,r=batch.rows.find(x=>x.id===t.closest('[data-row]')?.dataset.row);if(!r||!k)return;
  r[k]=val;if(k==='bpm')r.guess=false;if(k==='start'&&batchPlaying===r)stopBatchAudio();if(k!=='on'&&r.state==='ready')r.msg='';paintRow(r);paintBatch()
 };
 box.onclick=e=>{
  const act=e.target.closest('[data-act]')?.dataset.act,r=batch.rows.find(x=>x.id===e.target.closest('[data-row]')?.dataset.row),send=e.target.closest('[data-send]')?.dataset.send;
  if(act==='drop'){batch.rows=batch.rows.filter(x=>x!==r);if(batchPlaying===r)stopBatchAudio();if(batch.rows.length){rowEl(r).remove();paintBatch()}else{batch.note='';renderBatch()}}
  else if(act==='listen')listenRow(r);
  else if(send)sendBatch(send);
  else if(e.target.closest('#batch-clear')){if(batch.uploading){batch.stop=true;paintBatch()}else{batch.rows=[];batch.note='';renderBatch()}}
 }
}
function listenRow(r){const was=batchPlaying===r;stopBatchAudio();if(was)return;player.pause();stopClip();batchPlaying=r;rowEl(r).querySelector('[data-act=listen]').textContent='Stop';batchAudio.src=URL.createObjectURL(r.file);batchAudio.currentTime=r.start;batchAudio.play().catch(()=>{if(batchPlaying===r){stopBatchAudio();showToast('This browser could not play the file.')}})}
const rowProblem=r=>!String(r.title).trim()?'Give it a title.':!String(r.genre).trim()?'Fill in the genre.':!(Number.isInteger(r.bpm)&&r.bpm>=40&&r.bpm<=220)?'BPM must be 40 to 220.':!String(r.key||'').trim()?'Fill in the key.':!(Number.isInteger(r.price)&&r.price>=1&&r.price<=100000)?'Check the price.':'';
async function sendBatch(status){
 const list=batch.rows.filter(r=>r.on),wrong=list.filter(r=>(r.msg=rowProblem(r)));
 if(wrong.length){list.forEach(paintRow);batch.note=`${wrong.length} ${wrong.length===1?'beat needs':'beats need'} a fix before you can upload.`;paintBatch();rowEl(wrong[0]).scrollIntoView({behavior:'smooth',block:'center'});return}
 if(status==='live'&&list.length>1&&!confirm(`Publish ${list.length} beats? Everyone can see them right away.`))return;
 stopBatchAudio();batch.uploading=true;batch.stop=false;batch.progress='';renderBatch();
 /* New beats go on top, in the same order as in the list. */
 const first=Math.min(0,...beats.map(b=>b.position))-list.length;let done=0,failed=0;
 for(const [i,r] of list.entries()){
  if(batch.stop)break;
  batch.progress=`Uploading ${i+1} of ${list.length}. Keep this page open.`;r.state='sending';r.msg='';paintRow(r);paintBatch();
  let audioUrl='',cover='';
  try{
   const clip=await cutClip(await openSong(r.file),r.start);audioUrl=await uploadMedia(clip);if(r.cover)cover=await uploadMedia(r.cover);
   const b=await createBeat({title:r.title.trim(),genre:r.genre.trim(),bpm:r.bpm,key:r.key.trim(),price:r.price,mood:'',label:batch.defaults.label,featured:batch.defaults.featured,status,audioUrl,cover,position:first+i});
   beats=[...beats,b].sort((a,b)=>a.position-b.position);batch.rows=batch.rows.filter(x=>x!==r);rowEl(r)?.remove();done++
  }catch(e){console.error(e);failed++;dropMedia(audioUrl);dropMedia(cover);r.state='ready';r.msg='Could not upload. Press the button to try again.';paintRow(r)}
 }
 batch.uploading=false;batch.note=failed?`${failed} could not be uploaded and ${failed===1?'is':'are'} still in the list.`:batch.stop?'Stopped. The rest are still in the list.':'';
 showToast(`${done} ${done===1?'beat':'beats'} ${status==='live'?'live in the store':'saved hidden'}.`);
 if(activePanel==='beats')renderBeatPanel($('#admin-content'))
}
addEventListener('beforeunload',e=>{if(batch.uploading)e.preventDefault()});
/* A song dropped beside the box should not make the browser leave the page. */
addEventListener('dragover',e=>{if(![...e.dataTransfer?.types||[]].includes('Files'))return;const z=$('#drop-zone');if(!z)return;e.preventDefault();z.classList.add('is-over')});
addEventListener('dragleave',e=>{if(!e.relatedTarget)$('#drop-zone')?.classList.remove('is-over')});
addEventListener('drop',async e=>{
 const z=$('#drop-zone');if(!z||!e.dataTransfer?.files.length&&!e.dataTransfer?.items.length)return;if(e.target.matches?.('input[type=file]'))return;
 e.preventDefault();z.classList.remove('is-over');const entries=[...e.dataTransfer.items].map(i=>i.webkitGetAsEntry?.()).filter(Boolean),plain=[...e.dataTransfer.files].map(f=>({file:f,path:f.name}));
 try{addToBatch(entries.length?await filesFromDrop(entries):plain)}catch(err){console.error(err);showToast('The folder could not be read. Try Choose files.')}
});
