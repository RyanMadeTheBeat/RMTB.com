/* The form for artists and songs, on the Artists page itself. Only loaded for the people who run the site. Everything is saved in their own version until they publish. */
(()=>{
const MAX=25*1024*1024;
/* The loudness of the song in 72 steps, saved with it so visitors do not have to work it out. */
async function readSong(file){
 const buf=await new OfflineAudioContext(1,1,11025).decodeAudioData(await file.arrayBuffer());if(buf.duration<1)throw new Error('empty');
 const ch=buf.getChannelData(0),size=Math.floor(ch.length/WAVE_BARS),raw=[];
 for(let i=0;i<WAVE_BARS;i++){let sum=0,n=0;for(let k=i*size;k<(i+1)*size;k+=3){sum+=ch[k]*ch[k];n++}raw.push(Math.sqrt(sum/n))}
 const max=Math.max(...raw)||1,min=Math.min(...raw);return {seconds:Math.round(buf.duration),peaks:raw.map(v=>Math.round((.14+.86*Math.pow((v-min*.7)/(max-min*.7||1),1.3))*100)/100)}
}
const newId=()=>'s'+crypto.randomUUID().slice(0,12);
function slug(name,taken){const base=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ø/g,'o').replace(/æ/g,'ae').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'artist';let id=base,n=2;while(taken.has(id))id=base+'-'+n++;return id}
let shown=null;
window.artistTools=a=>{
 shown=a||null;$('.artist-tool')?.remove();const b=document.createElement('button');b.type='button';b.className='artist-tool';b.textContent=tr(a?'Change this artist':'Add an artist');b.onclick=()=>artistForm();
 if(a)$('#artist-page .artist-head>div:last-child').append(b);else if(!$('#artist-index').hidden)$('#artist-index .about-hero').append(b)
};
window.artistForm=id=>{
 if($('.artist-dialog'))return;
 const want=id===undefined?shown?.id:id,old=want&&artists().find(x=>x.id===want)||null,all=artists(),a=structuredClone(old||{line:{},about:{},links:{},songs:[]}),d=document.createElement('dialog');let busy=0,dirty=false,songs=a.songs||[],photo=a.photo||'';
 const field=(name,label,value='',more='')=>`<label>${tr(label)}<input name="${name}" value="${escapeHtml(value||'')}" ${more}/></label>`,area=(name,label,value)=>`<label>${tr(label)}<textarea name="${name}" rows="4" maxlength="1500">${escapeHtml(value||'')}</textarea></label>`,places=all.length+(old?0:1),at=old?all.indexOf(old):all.length;
 d.className='artist-dialog';d.setAttribute('aria-label',tr(old?'Change this artist':'Add an artist'));
 d.innerHTML=`<form novalidate><h2>${tr(old?'Change this artist':'Add an artist')}</h2>
 <div class="artist-form-top"><label class="artist-pick"><span class="artist-photo"></span><span class="pick-word"></span><input type="file" name="photo" accept="image/*"/></label><div>${field('name','Artist name',a.name,'maxlength="80" autocomplete="off"')}${field('lineSv','Short line in Swedish',a.line?.sv,`maxlength="90" placeholder="${escapeHtml(tr('For example: singer and songwriter'))}"`)}${field('lineEn','Short line in English',a.line?.en,'maxlength="90"')}</div></div>
 <fieldset><legend>${tr('Songs')}</legend><div class="form-songs"></div><label class="add-songs"><span>${tr('Add songs')}</span><input type="file" accept="audio/*,.mp3,.m4a" multiple/></label><small>${tr('MP3 or M4A, up to 25 MB each. The whole song can be played by visitors.')}</small></fieldset>
 ${area('aboutSv','About in Swedish',a.about?.sv)}${area('aboutEn','About in English',a.about?.en)}
 <fieldset class="form-links"><legend>${tr('Links (optional)')}</legend>${Object.entries(ARTIST_LINKS).map(([k,n])=>`<label>${n}<input name="link-${k}" type="url" placeholder="https://" value="${escapeHtml(a.links?.[k]||'')}"/></label>`).join('')}</fieldset>
 ${places>1?`<label>${tr('Place on the page')}<select name="place">${Array.from({length:places},(_,i)=>`<option value="${i}" ${i===at?'selected':''}>${i+1}</option>`).join('')}</select></label>`:''}
 <p class="form-problem" role="alert" hidden></p><div class="form-end"><button class="is-main" type="submit">${tr('Save')}</button><button type="button" data-do="close">${tr('Cancel')}</button>${old?`<button type="button" data-do="remove" class="is-last">${tr('Remove artist')}</button>`:''}</div></form>`;
 document.body.append(d);const f=d.querySelector('form'),list=d.querySelector('.form-songs'),problem=d.querySelector('.form-problem'),main=d.querySelector('.is-main');
 const say=text=>{problem.textContent=text;problem.hidden=!text;if(text)problem.scrollIntoView({block:'nearest'})},working=n=>{busy+=n;main.disabled=busy>0;main.textContent=tr(busy?'Uploading…':'Save')};
 const drawPhoto=()=>{f.querySelector('.artist-photo').innerHTML=artistPhoto({photo});f.querySelector('.pick-word').textContent=tr(photo?'Change picture':'Choose a picture')};
 const drawSongs=()=>{list.innerHTML=songs.map((s,i)=>`<div class="form-song" data-i="${i}"><input value="${escapeHtml(s.title||'')}" data-of="title" maxlength="120" aria-label="${tr('Song title')}" placeholder="${tr('Song title')}"/><input value="${escapeHtml(s.year||'')}" data-of="year" maxlength="4" inputmode="numeric" aria-label="${tr('Year')}" placeholder="${tr('Year')}"/>${s.media?`<span>${s.seconds?fmtTime(s.seconds):''}</span>`:`<span>…</span>`}<button type="button" data-do="up" aria-label="${tr('Move up')}" ${i?'':'disabled'}>↑</button><button type="button" data-do="down" aria-label="${tr('Move down')}" ${i<songs.length-1?'':'disabled'}>↓</button><button type="button" data-do="drop" aria-label="${tr('Remove song')}">×</button></div>`).join('')};
 drawPhoto();drawSongs();
 const close=()=>{if((dirty||busy)&&!confirm(tr('Close without saving?')))return;d.close();d.remove()};
 d.addEventListener('cancel',e=>{e.preventDefault();close()});d.addEventListener('keydown',e=>e.stopPropagation());
 f.addEventListener('input',e=>{dirty=true;const row=e.target.closest('.form-song');if(row)songs[row.dataset.i][e.target.dataset.of]=e.target.value});
 f.photo.onchange=async()=>{const file=f.photo.files[0];f.photo.value='';if(!file)return;say('');working(1);try{photo=await uploadMedia(file);dirty=true;drawPhoto()}catch(e){console.error(e);say(tr('Could not upload {name}. Try again.',{name:file.name}))}working(-1)};
 const more=d.querySelector('.add-songs input');
 more.onchange=async()=>{
  const files=[...more.files];more.value='';say('');const wrong=[];
  for(const file of files){
   if(file.size>MAX){wrong.push(tr('{name} is bigger than 25 MB. Save the song as an MP3 and try again.',{name:file.name}));continue}
   const s={id:newId(),title:file.name.replace(/\.[^.]+$/,'').replace(/[_]+/g,' ').trim(),year:''};songs.push(s);dirty=true;drawSongs();working(1);
   let read=null;try{read=await readSong(file)}catch{wrong.push(tr('{name} could not be read as a song.',{name:file.name}))}
   if(read)try{const media=await uploadMedia(file);Object.assign(s,read,{media})}catch(e){console.error(e);wrong.push(tr('Could not upload {name}. Try again.',{name:file.name}))}
   if(!s.media)songs=songs.filter(x=>x!==s);drawSongs();working(-1)
  }
  if(wrong.length)say(wrong.join(' '))
 };
 const store=async list=>{main.disabled=true;try{await saveSite('artist-list',{...siteData['artist-list'],list});return true}catch(e){console.error(e);say(tr('Could not save. Check your connection and try again.'));main.disabled=false;return false}};
 f.onclick=async e=>{
  const b=e.target.closest('[data-do]'),what=b?.dataset.do;if(!what)return;const i=Number(b.closest('.form-song')?.dataset.i);
  if(what==='close')close();
  else if(what==='remove'){if(!confirm(tr('Remove {name} from the page?',{name:old.name})))return;if(await store(artists().filter(x=>x.id!==old.id))){d.close();d.remove();if(PAGE==='studio'){renderAdmin('artists');showToast('Saved in your own version. Publish when you are ready.')}else location.href='artists.html'}}
  else{if(what==='drop')songs.splice(i,1);else{const to=i+(what==='up'?-1:1);[songs[i],songs[to]]=[songs[to],songs[i]]}dirty=true;drawSongs()}
 };
 f.onsubmit=async e=>{
  e.preventDefault();if(busy)return;const v=n=>f.elements[n].value.trim(),name=v('name');say('');
  if(!name){say(tr('Write the name of the artist.'));f.elements.name.focus();return}
  if(songs.some(s=>!s.title.trim())){say(tr('Each song needs a title.'));return}
  const links=Object.fromEntries(Object.keys(ARTIST_LINKS).map(k=>[k,v('link-'+k)]).filter(x=>x[1]));if(Object.values(links).some(u=>!/^https:\/\/\S+$/.test(u))){say(tr('Links must start with https://'));return}
  const list=artists().filter(x=>x.id!==old?.id),id=old?.id||slug(name,new Set(list.map(x=>x.id)));
  list.splice(f.elements.place?Number(v('place')):list.length,0,{...a,id,name,photo,line:{sv:v('lineSv'),en:v('lineEn')},about:{sv:v('aboutSv'),en:v('aboutEn')},links,songs:songs.map(s=>({...s,title:s.title.trim(),year:s.year.trim()}))});
  if(!await store(list))return;
  d.close();d.remove();showToast(tr('Saved in your own version.'));if(PAGE==='studio')renderAdmin('artists');else if(old)renderArtists();else goTo('artists.html?a='+encodeURIComponent(id))
 };
 d.showModal();if(!old)f.elements.name.focus()
}
/* Studio > Artists: the same artists as on the Artists page, in a list. */
window.renderArtistPanel=host=>{
 const all=artists(),row=(a,i)=>`<li class="admin-card beat-row artist-row"><div class="artist-photo">${artistPhoto(a)}</div><div><b>${escapeHtml(a.name)}</b><p>${[inLang(a.line),`${songsOf(a).length} ${songsOf(a).length===1?'song':'songs'}`].filter(Boolean).map(escapeHtml).join(' · ')}</p></div><div class="beat-actions" data-id="${escapeHtml(a.id)}"><button type="button" class="plain-button" data-do="up" aria-label="Move ${escapeHtml(a.name)} up" ${i?'':'disabled'}>↑</button><button type="button" class="plain-button" data-do="down" aria-label="Move ${escapeHtml(a.name)} down" ${i<all.length-1?'':'disabled'}>↓</button><button type="button" class="plain-button" data-do="edit">Edit</button>${mediaFile(a.photo)?'<button type="button" class="plain-button" data-do="cover">Make cover art</button>':''}<button type="button" class="plain-button" data-do="remove">Remove</button></div></li>`;
 host.innerHTML=`<div class="admin-section-head"><div><h3>Artists</h3><p>Pictures, texts, links and songs. Changes are saved in your own version until you publish. The order here is the order on the page.</p></div><button class="admin-action" id="new-artist">Add an artist</button></div>${all.length?`<ul class="beat-list">${all.map(row).join('')}</ul>`:'<div class="admin-card empty-state">No artists yet. Add the first one, and the Artists page shows up in the menu when you publish.</div>'}`;
 $('#new-artist').onclick=()=>artistForm(null);
 const list=host.querySelector('.beat-list');if(list)list.onclick=async e=>{
  const b=e.target.closest('[data-do]');if(!b)return;const a=all.find(x=>x.id===b.parentElement.dataset.id),i=all.indexOf(a),what=b.dataset.do;
  if(what==='edit'){artistForm(a.id);return}
  if(what==='cover'){coverMemory.from={name:a.name,photo:a.photo};switchPanel('covers');return}
  if(what==='remove'&&!confirm(`Remove ${a.name} from the page?`))return;
  const next=[...all];if(what==='remove')next.splice(i,1);else{const j=what==='up'?i-1:i+1;[next[i],next[j]]=[next[j],next[i]]}
  list.querySelectorAll('button').forEach(x=>x.disabled=true);
  try{await saveSite('artist-list',{...siteData['artist-list'],list:next});showToast('Saved in your own version. Publish when you are ready.')}catch(err){console.error(err);showToast('Could not save. Check your connection and try again.')}
  if(activePanel==='artists')renderArtistPanel(host)
 }
};
})();
