/* Studio: the beat library. The song is opened on this device, a 30 second clip is cut out and only the clip is uploaded. */
const CLIP_SECONDS=30,CLIP_RATE=44100;
const loadScript=src=>new Promise((res,rej)=>{if(document.querySelector(`script[src="${src}"]`)&&window.lamejs)return res();const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>{s.remove();rej(new Error('script'))};document.head.append(s)});
async function openSong(file){const buf=await new OfflineAudioContext(2,1,CLIP_RATE).decodeAudioData(await file.arrayBuffer());if(buf.duration<1)throw new Error('empty');return buf}
/* Loudness per half second, used for the picture and to suggest the strongest part. */
function songLevels(buf){const step=Math.round(buf.sampleRate/2),ch=buf.getChannelData(0),out=[];for(let i=0;i<ch.length;i+=step){let sum=0,n=0;for(let k=i;k<Math.min(ch.length,i+step);k+=16){sum+=ch[k]*ch[k];n++}out.push(Math.sqrt(sum/n))}return out}
function strongestStart(levels,duration){const w=CLIP_SECONDS*2,last=Math.floor(Math.max(0,duration-CLIP_SECONDS));let best=0,top=-1;for(let s=0;s<=last;s++){let sum=0;for(let i=s*2;i<s*2+w;i++)sum+=levels[i]||0;if(sum>top*1.001){top=sum;best=s}}return best}
function drawSong(cv,levels,duration,start,height){const w=cv.width=Math.max(100,cv.clientWidth)*2,h=cv.height=height*2,c=cv.getContext('2d'),n=Math.min(levels.length,Math.floor(w/8)),max=Math.max(...levels)||1;for(let i=0;i<n;i++){const t=i/n*duration,b=Math.max(4,levels[Math.floor(i/n*levels.length)]/max*h);c.fillStyle=t>=start&&t<start+CLIP_SECONDS?'#4169ff':'#4a4f5e';c.fillRect(i*w/n,(h-b)/2,Math.max(2,w/n-3),b)}}
const createBeat=item=>addBeat({...item,id:`${item.title.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'beat'}-${crypto.randomUUID().slice(0,6)}`});
async function cutClip(buf,start){
 await loadScript('assets/vendor/lamejs-1.2.7.js');
 const rate=buf.sampleRate,from=Math.floor(start*rate),n=Math.min(buf.length-from,CLIP_SECONDS*rate),fadeIn=Math.min(n/2,rate*.02),fadeOut=Math.min(n/2,rate*1.2);
 const pcm=c=>{const src=buf.getChannelData(Math.min(c,buf.numberOfChannels-1)),out=new Int16Array(n);for(let i=0;i<n;i++){const v=Math.max(-1,Math.min(1,src[from+i]*Math.min(1,i/fadeIn,(n-i)/fadeOut)));out[i]=v*32767}return out};
 const L=pcm(0),R=pcm(1),enc=new lamejs.Mp3Encoder(2,rate,128),parts=[];
 for(let i=0,round=0;i<n;i+=1152){const d=enc.encodeBuffer(L.subarray(i,i+1152),R.subarray(i,i+1152));if(d.length)parts.push(new Uint8Array(d));if(++round%150===0)await new Promise(r=>setTimeout(r))}
 const end=enc.flush();if(end.length)parts.push(new Uint8Array(end));return new Blob(parts,{type:'audio/mpeg'})
}
let clipCtx,clipSource;
function stopClip(){stopBatchAudio();if(clipSource){clipSource.onended=null;try{clipSource.stop()}catch{}clipSource=null}const b=$('#clip-play');if(b)b.textContent='Listen to the clip'}

function renderBeatPanel(host){
 stopClip();
 const live=beats.filter(b=>b.status==='live').length;
 host.innerHTML=`<div class="admin-section-head"><div><h3>Beat library</h3><p>${live} live, ${beats.length-live} hidden. The order here is the order in the store.</p></div><button class="admin-action" id="new-beat">ADD ONE BEAT</button></div><div id="beat-form-wrap"></div><form class="admin-form exclusive-price" id="exclusive-price"><label>Exclusive costs this much more (SEK)<input name="extra" type="number" inputmode="numeric" min="0" max="1000000" step="1" required value="${licenseData().extra??EXCLUSIVE_EXTRA}"/></label><button class="plain-button">Save</button><p>A beat for ${fmt(299)} costs ${fmt(299+(licenseData().extra??EXCLUSIVE_EXTRA))} as Exclusive. The words on the buy buttons are changed in Website, Beats.</p></form><div id="beat-batch"></div><ul class="beat-list">${beats.map((b,i)=>{const id=escapeHtml(b.id),t=escapeHtml(b.title);return `<li class="admin-card beat-row"><button type="button" class="beat-thumb" style="background-image:${ownCover(b)?`url('${b.cover}')`:'none'}" ${b.audioUrl?`data-play="${id}" aria-label="Play ${t}"`:`disabled aria-label="${t} has no preview"`}>${coverInside(b,true)}${b.audioUrl?ICON_PLAY:''}</button><div class="beat-info"><b>${t}</b><span>${escapeHtml(b.genre)} · ${beatFacts(b)} · ${fmt(b.price)}</span><span class="beat-state" data-live="${b.status==='live'}">${b.status==='live'?'Live':'Hidden'}${b.featured?' · On the home page':''}</span></div><div class="beat-actions" data-id="${id}"><button type="button" class="plain-button" data-do="up" aria-label="Move ${t} up" ${i?'':'disabled'}>↑</button><button type="button" class="plain-button" data-do="down" aria-label="Move ${t} down" ${i<beats.length-1?'':'disabled'}>↓</button><button type="button" class="plain-button" data-do="edit">Edit</button><button type="button" class="plain-button" data-do="toggle">${b.status==='live'?'Hide':'Publish'}</button><button type="button" class="plain-button" data-do="remove">Remove</button></div></li>`}).join('')||'<li class="empty-state">No beats yet. Add your first one.</li>'}</ul>`;
 $('#new-beat').onclick=()=>showBeatForm();
 $('#exclusive-price').onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector('button'),extra=Number(f.extra.value);b.disabled=true;try{await saveShared('licenses',{extra});f.querySelector('p').textContent=`Saved. A beat for ${fmt(299)} costs ${fmt(299+extra)} as Exclusive.`;showToast('Saved. The new price is in the store.')}catch(err){console.error(err);showToast('Could not save. Check your connection and try again.')}b.disabled=false};
 renderBatch();
 $('.beat-list').onclick=async e=>{
  const btn=e.target.closest('[data-do]');if(!btn)return;
  const id=btn.parentElement.dataset.id,b=beats.find(x=>x.id===id),act=btn.dataset.do;
  if(act==='edit'){showBeatForm(b);return}
  if(act==='toggle'&&b.status!=='live'&&!b.audioUrl){showToast('Add a song first, then publish.');showBeatForm(b);return}
  if(act==='remove'&&!confirm(`Remove ${b.title} for good? You can also hide it.`))return;
  const all=$$('.beat-actions button');all.forEach(x=>x.disabled=true);
  try{
   if(act==='toggle'){const n=await updateBeat(id,{status:b.status==='live'?'draft':'live'});beats=beats.map(x=>x.id===id?n:x);showToast(n.status==='live'?'Live in the store.':'Hidden from the store.')}
   else if(act==='remove'){await removeBeat(id);beats=beats.filter(x=>x.id!==id);if(nowPlaying?.id===id)$('#player-close').click();dropMedia(b.audioUrl);showToast('Beat removed.')}
   else{const next=[...beats],i=next.indexOf(b),j=act==='up'?i-1:i+1;[next[i],next[j]]=[next[j],next[i]];await asOne('Moved {name}',{name:b.title},async()=>{for(const [n,x] of next.entries())if(x.position!==n)next[n]=await updateBeat(x.id,{position:n})});beats=next}
  }catch(err){console.error(err);showToast('Could not save. Try again.');await loadAllBeats().catch(()=>{})}
  if(activePanel==='beats'){renderBeatPanel(host);if(act==='up'||act==='down'){const row=$(`.beat-actions[data-id="${id}"]`);(row.querySelector(`[data-do="${act}"]:not(:disabled)`)||row.querySelector('[data-do="edit"]')).focus()}}
 }
}

/* ---- Menus for genre and key, shared with the batch list ---- */
const opt=(v,now,text=v)=>`<option value="${escapeHtml(v)}" ${v===now?'selected':''}>${escapeHtml(text)}</option>`;
function genreOptions(now,extra=[]){
 const all=[...new Set(['Hip-hop','Trap','Pop','R&B','Rock','Drill','House','Afrobeat','Reggaeton','Soul','Lo-fi',...beats.map(b=>b.genre),...extra,now].filter(g=>g?.trim()))];
 return `${now?'':'<option value="" selected>Choose a genre</option>'}${all.map(g=>opt(g,now)).join('')}<option value="__new">Write your own…</option>`
}
const MINOR=['Cm','C#m','Dm','Ebm','Em','Fm','F#m','Gm','G#m','Am','Bbm','Bm'],MAJOR=['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const keyOptions=now=>`${opt('',now,'Not set')}${now&&![...MINOR,...MAJOR].includes(now)?opt(now,now):''}<optgroup label="Minor">${MINOR.map(k=>opt(k,now)).join('')}</optgroup><optgroup label="Major">${MAJOR.map(k=>opt(k,now)).join('')}</optgroup>`;
/* "Write your own" turns the menu into a text field. Left empty, the menu comes back. */
document.addEventListener('focusin',e=>{if(e.target.matches?.('select')&&e.target.value!=='__new')e.target.dataset.was=e.target.value});
document.addEventListener('change',e=>{
 const menu=e.target;if(!menu.matches?.('select')||menu.value!=='__new'){if(menu.matches?.('select'))menu.dataset.was=menu.value;return}
 const was=menu.dataset.was??([...menu.options].find(o=>o.defaultSelected)?.value||''),field=document.createElement('input');field.maxLength=40;field.placeholder='Your genre';field.required=menu.required;if(menu.name)field.name=menu.name;for(const k of ['k','all'])if(menu.dataset[k])field.dataset[k]=menu.dataset[k];
 menu.replaceWith(field);field.focus();
 field.addEventListener('blur',()=>{if(field.value.trim()||!field.isConnected)return;menu.value=was;field.replaceWith(menu);menu.dispatchEvent(new Event('input',{bubbles:true}))})
});

/* Whose library a beat goes in. This browser remembers the last choice, so Kenny picks his name once. */
const hasMakers=()=>beats.some(b=>b.producer),lastMaker=()=>MAKERS[load('maker','')]?load('maker',''):'ryan';
const makerOptions=now=>Object.entries(MAKERS).map(([id,m])=>`<option value="${id}" ${id===now?'selected':''}>${m.name}</option>`).join('');
function showBeatForm(beat){
 stopClip();
 const wrap=$('#beat-form-wrap'),v=k=>escapeHtml(beat?.[k]??'');
 let song=null,start=0,levels=[],ready=0;
 wrap.innerHTML=`<form class="admin-form" id="beat-form"><h4>${beat?'Edit '+v('title'):'Add a beat'}</h4>
 <div class="clip-box"><label>Song (MP3 or WAV)<input name="audio" type="file" accept="audio/*,.mp3,.wav,.aif,.aiff,.m4a,.flac"/><small>Only a 30 second clip is uploaded. The full song stays with you.${beat?.audioUrl?' Leave empty to keep the current clip.':''}</small></label><div id="clip-tools" hidden><canvas id="clip-wave" height="72" aria-hidden="true"></canvas><label><span id="clip-label"></span><input id="clip-start" type="range" min="0" step="1"/></label><button type="button" class="plain-button" id="clip-play">Listen to the clip</button></div></div>
 <div class="form-grid">${hasMakers()?`<label>Whose library<select name="producer">${makerOptions(beat?makerOf(beat):lastMaker())}</select></label>`:''}<label>Title<input name="title" required maxlength="80" value="${v('title')}"/></label><label>Genre<select name="genre" required>${genreOptions(beat?.genre||'')}</select></label><label>BPM<input name="bpm" type="number" inputmode="numeric" min="40" max="220" required value="${v('bpm')}"/></label><label>Key (optional)<select name="key">${keyOptions(beat?.key||'')}</select></label><label>Price, Commercial (SEK)<input name="price" type="number" inputmode="numeric" min="1" max="100000" required value="${beat?.price??299}"/></label><label>Mood (helps the search)<input name="mood" maxlength="60" value="${v('mood')}"/></label><label>Tag on the cover<select name="label">${[...new Set(['','NEW','HOT',beat?.label||''])].map(l=>`<option value="${escapeHtml(l)}" ${l===(beat?.label??'NEW')?'selected':''}>${escapeHtml(l)||'None'}</option>`).join('')}</select></label><label>Cover image<input name="cover" type="file" accept="image/*"/><small>Square works best. No image gives the standard cover. You can also make one in Cover art.</small></label><label class="check-row full"><input name="featured" type="checkbox" ${beat?.featured??true?'checked':''}/> Show on the home page (the first four show)</label></div>
 <p role="alert" id="beat-note"></p><div class="form-actions"><button type="button" class="plain-button" id="cancel-beat">Cancel</button><button class="plain-button" value="draft">Save hidden</button><button class="admin-action" value="live">${beat?.status==='live'?'SAVE CHANGES':'PUBLISH BEAT'}</button></div></form>`;
 const f=$('#beat-form'),range=$('#clip-start'),cv=$('#clip-wave'),note=$('#beat-note'),buttons=[...f.querySelectorAll('.form-actions button')];
 const busy=(on,msg='')=>{buttons.forEach(b=>b.disabled=on);note.textContent=msg};
 const draw=()=>{const len=Math.min(CLIP_SECONDS,song.duration);drawSong(cv,levels,song.duration,start,72);$('#clip-label').textContent=`The clip starts at ${fmtTime(start)} and ends at ${fmtTime(start+len)}`;range.setAttribute('aria-valuetext',fmtTime(start))};
 const move=s=>{start=Math.min(Number(range.max),Math.max(0,Math.round(s)));range.value=start;stopClip();draw()};
 f.audio.onchange=async()=>{
  const file=f.audio.files[0],turn=++ready;stopClip();song=null;$('#clip-tools').hidden=true;if(!file){busy(false);return}
  busy(true,'Opening the song…');
  try{const s=await openSong(file);if(turn!==ready||!f.isConnected)return;song=s;levels=songLevels(s);range.max=Math.floor(Math.max(0,s.duration-CLIP_SECONDS));range.disabled=range.max==='0';$('#clip-tools').hidden=false;move(strongestStart(levels,s.duration));if(!f.title.value)f.title.value=file.name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').trim().slice(0,80);busy(false,'The strongest part is picked for you. Move the slider to change it.')}
  catch(e){if(turn!==ready)return;console.error(e);f.audio.value='';busy(false,'That file could not be opened. Try an MP3 or WAV.')}
 };
 range.oninput=()=>move(Number(range.value));
 cv.onclick=e=>move((e.offsetX/cv.clientWidth)*song.duration-CLIP_SECONDS/2);
 $('#clip-play').onclick=async()=>{if(clipSource){stopClip();return}player.pause();clipCtx??=new AudioContext();await clipCtx.resume();clipSource=clipCtx.createBufferSource();clipSource.buffer=song;clipSource.connect(clipCtx.destination);clipSource.onended=stopClip;clipSource.start(0,start,CLIP_SECONDS);$('#clip-play').textContent='Stop'};
 $('#cancel-beat').onclick=()=>{ready++;stopClip();wrap.innerHTML=''};
 f.onsubmit=async e=>{
  e.preventDefault();const status=e.submitter?.value||'live',text=k=>f[k].value.trim();
  if(status==='live'&&!song&&!beat?.audioUrl){note.textContent='Choose a song before you publish, or save it hidden.';return}
  if(!text('title')||!text('genre')){note.textContent='Fill in title and genre.';return}
  stopClip();busy(true,song?'Cutting the clip…':'Saving…');
  let audioUrl=beat?.audioUrl||'',cover=beat?.cover||'',fresh='',done=false;
  try{
   if(song){const clip=await cutClip(song,start);note.textContent='Uploading…';audioUrl=fresh=await uploadMedia(clip)}
   if(f.cover.files[0])cover=await uploadMedia(f.cover.files[0]);
   const item={title:text('title'),genre:text('genre'),bpm:Number(f.bpm.value),key:text('key'),price:Number(f.price.value),mood:text('mood'),label:f.label.value,featured:f.featured.checked,status,audioUrl,cover,...(f.producer&&{producer:f.producer.value})};if(f.producer&&!beat)save('maker',f.producer.value);
   if(beat){const n=await updateBeat(beat.id,fromBeat(item));beats=beats.map(b=>b.id===n.id?n:b)}
   else beats=[await createBeat({...item,position:Math.min(0,...beats.map(b=>b.position))-1}),...beats];
   done=true;if(beat&&fresh){wavePeaks.delete(beat.id);if(nowPlaying?.id===beat.id)$('#player-close').click();dropMedia(beat.audioUrl)}
   if(activePanel==='beats')renderBeatPanel($('#admin-content'));showToast(status==='live'?'Live in the store.':'Saved. Only you can see it.')
  }catch(err){console.error(err);if(fresh&&!done)dropMedia(fresh);busy(false,'Could not save. Check your connection and try again.')}
 };
 f.scrollIntoView({behavior:'smooth',block:'start'})
}
