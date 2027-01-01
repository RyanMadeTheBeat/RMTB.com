
const load=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('ryanbeats-'+key))??fallback}catch{return fallback}};
const save=(key,value)=>localStorage.setItem('ryanbeats-'+key,JSON.stringify(value));
const openMediaDb=()=>new Promise((resolve,reject)=>{const req=indexedDB.open('ryan-made-the-beat-media',1);req.onupgradeneeded=()=>req.result.createObjectStore('media');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
const mediaUrlCache=new Map();
/* Uploads go to Supabase. Keys that start with "media-" are older files that only exist in this browser. */
const storePostMedia=file=>uploadMedia(file);
async function moveLocalMedia(key){if(!String(key).startsWith('media-'))return key;const url=await getPostMediaUrl(key);return url?uploadMedia(await (await fetch(url)).blob()):''}
async function getPostMediaUrl(key){key=String(key||'');if(key.startsWith(MEDIA_BASE))return key;if(!key.startsWith('media-'))return '';if(mediaUrlCache.has(key))return mediaUrlCache.get(key);const db=await openMediaDb();return new Promise((resolve,reject)=>{const req=db.transaction('media','readonly').objectStore('media').get(key);req.onsuccess=()=>{db.close();if(!req.result){resolve('');return}const url=URL.createObjectURL(req.result);mediaUrlCache.set(key,url);resolve(url)};req.onerror=()=>{db.close();reject(req.error)}})}

let beats=[],posts=[],orders=load('orders',[]),cart=load('cart',[]),settings=load('settings',{headline:'Beats, studio and production.',heroCopy:'For artists ready to show who they really are.',accent:'#4169ff',taxMode:'Not VAT registered',vatRate:25,ownerName:'Puzzle Entertainment'}),toastTimer=null,activePanel='overview';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
function migrateLegacyCopy(){
 const oldCopy='Instrumentaler för artister. Lyssna på previews, jämför licenser och hitta rätt grund för din nästa låt.';
 if([oldCopy,'I’m Ryan. I make trap, hip-hop and pop beats with room left for your voice. Press play, pick one, make it yours.','I’m Ryan. I produce beats and full songs for artists ready to show who they really are.','Beats, studio time and full production for artists ready to show who they really are.'].includes(settings.heroCopy))settings.heroCopy='For artists ready to show who they really are.';
 if(['RYAN MADE THE BEAT.','Music producer. Guitarist. Beatmaker.','Music producer, Guitarist, Songwriter.'].includes(settings.headline))settings.headline='Beats, studio and production.';
 const taxMap={'Ej momsregistrerad':'Not VAT registered','Momsregistrerad':'VAT registered','Osäker – kontrollera':'Unsure — check'};
 if(taxMap[settings.taxMode])settings.taxMode=taxMap[settings.taxMode];
 orders=orders.map(o=>({...o,status:o.status==='Betald'?'Paid':o.status==='Obejald · demo'?'Unpaid · demo':o.status,taxMode:taxMap[o.taxMode]||o.taxMode}));
 save('settings',settings);save('orders',orders);
}
function showToast(message){const t=$('#toast');t.textContent=message;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2800)}
const PAGE=document.body.dataset.page||'home',PAGE_URLS={home:'index.html',library:'beats.html',plugins:'plugins.html',artists:'artists.html',news:'news.html',about:'about.html',book:'book.html',collab:'collab.html',admin:'studio.html'};
const EDITING=new URLSearchParams(location.search).has('edit');
function focusSearch(){if(PAGE==='library'){$('#beat-search')?.focus()}else goTo('beats.html?focus=search')}
/* A beat without its own cover gets a stamp with its name. Shape and colour are dealt out in the order the beats were added, in the classic colours of ink pads. Six shapes and seven inks make 42 different ones in a row. */
const ownCover=b=>/^[\w:/.-]+$/.test(b.cover||'')&&b.cover.startsWith(MEDIA_BASE);
let stampOf=new Map(),stampList=null;
function stampNumber(b){
 if(stampList!==beats){stampList=beats;stampOf=new Map(beats.filter(x=>x.status!=='draft').sort((x,y)=>String(x.created).localeCompare(String(y.created))||x.id.localeCompare(y.id)).map((x,i)=>[x.id,i]))}
 return stampOf.get(b.id)??[...String(b.id)].reduce((h,c)=>(h*31+c.charCodeAt(0))%997,7)
}
const STAMP_INKS=['#dd4a3e','#e9e5da','#5b86cf','#43a173','#c8935a','#9a7bd0','#c9557a'],STAMP_TILT=[-7,-4,5,-4,4];
const stampInk=n=>STAMP_INKS[n%7];
/* The name is broken into the lines that let it be printed largest inside its box. */
const letters=t=>[...t].reduce((n,c)=>n+(/[MW]/.test(c)?.68:/[ .,:;'!|IJ]/.test(c)?.27:.485),0);
function stampName(title,y,w,h,ink){
 const words=title.toUpperCase().split(/\s+/).filter(Boolean);let best={size:0,rows:[]};
 for(const max of [6,9,12,16,22,30]){const rows=[];for(const word of words){const last=rows.length-1;if(last>=0&&(rows[last]+' '+word).length<=max)rows[last]+=' '+word;else rows.push(word)}
  const size=Math.min(w/Math.max(...rows.map(letters)),h/(rows.length*.86));if(size>best.size)best={size,rows}}
 return best.rows.map((row,i)=>`<text y="${(y+(i-(best.rows.length-1)/2)*best.size*.86+best.size*.35).toFixed(1)}" font-size="${best.size.toFixed(1)}" fill="${ink}">${escapeHtml(row)}</text>`).join('')
}
let arcs=0;
function stampArc(text,r,size,ink,below){const id='arc'+(++arcs);return `<g class="stamp-small"><path id="${id}" d="M${-r},0A${r},${r} 0 0 ${below?0:1} ${r},0" fill="none"/><text font-size="${size}" letter-spacing="2" fill="${ink}"><textPath href="#${id}" startOffset="50%">${text}</textPath></text></g>`}
const stampLine=(text,y,size,ink)=>`<text class="stamp-small" y="${y}" font-size="${size}" letter-spacing="1.6" fill="${ink}">${text}</text>`;
const octagon=r=>Array.from({length:8},(_,k)=>[Math.cos((k+.5)*Math.PI/4)*r,Math.sin((k+.5)*Math.PI/4)*r].map(v=>v.toFixed(1)).join()).join(' ');
/* i is the ink, g the colour of the card behind it. */
const STAMP_SHAPES=[
 (t,f,i,g,R)=>`<circle r="122" fill="none" stroke="${i}" stroke-width="4"/><circle r="88" fill="none" stroke="${i}" stroke-width="2.5"/>${stampArc(R,97,19,i)}${stampArc(f,111,19,i,true)}${stampName(t,0,150,96,i)}`,
 (t,f,i,g,R)=>`<rect x="-138" y="-88" width="276" height="176" rx="10" fill="${i}"/><rect x="-129" y="-79" width="258" height="158" rx="5" fill="none" stroke="${g}" stroke-width="2.5"/>${stampLine(R,-51,19,g)}${stampName(t,3,232,82,g)}${stampLine(f,67,17,g)}`,
 (t,f,i,g,R)=>`<circle r="118" fill="none" stroke="${i}" stroke-width="4"/><circle r="80" fill="none" stroke="${i}" stroke-width="2.5"/>${stampArc(R,90,19,i)}${stampArc(f,104,19,i,true)}<rect x="-147" y="-43" width="294" height="86" fill="${g}"/><rect x="-143" y="-38" width="286" height="76" fill="${i}"/>${stampName(t,0,262,64,g)}`,
 (t,f,i,g,R)=>`<rect x="-138" y="-78" width="276" height="156" fill="none" stroke="${i}" stroke-width="5"/><path class="stamp-small" d="M-138-39H138M-138 41H138" stroke="${i}" stroke-width="2.5"/>${stampLine(R,-50,24,i)}${stampName(t,1,248,66,i)}${stampLine(f,67,21,i)}`,
 (t,f,i,g,R)=>`<ellipse rx="144" ry="102" fill="${i}"/><ellipse rx="134" ry="92" fill="none" stroke="${g}" stroke-width="2.5"/>${stampLine(R,-55,17,g)}${stampName(t,3,214,84,g)}${stampLine(f,71,16,g)}`,
 (t,f,i,g,R)=>`<polygon points="${octagon(130)}" fill="none" stroke="${i}" stroke-width="5"/><polygon points="${octagon(116)}" fill="none" stroke="${i}" stroke-width="2.5"/>${stampLine(R,-64,16.5,i)}${stampName(t,2,196,92,i)}${stampLine(f,81,19,i)}`];
function stampMarkup(b,small){
 const n=stampNumber(b),ink=stampInk(n),shape=STAMP_SHAPES[n%6](b.title,beatFacts(b),ink,small?'#1b1d24':'#14161c','PUZZLE ENTERTAINMENT');
 return `<svg class="stamp${small?' is-small':''}" viewBox="-150 -133 300 266" aria-hidden="true"><g transform="rotate(${STAMP_TILT[n%5]})">${shape}</g></svg>`
}
const coverAttrs=(b,extra='')=>`class="${extra} cover-art${ownCover(b)?' custom-cover':''}" style="${ownCover(b)?`background-image:url('${b.cover}')!important`:''}"`;
const coverInside=(b,small)=>ownCover(b)?'':stampMarkup(b,small);
/* Google and the lock screen need a picture file, so they get the logo picture. */
const coverFile=b=>ownCover(b)?b.cover:'assets/covers/puzzle-cover.jpg';
const beatFacts=b=>`${b.bpm} BPM${b.key?` · ${escapeHtml(b.key)}`:''}`;
/* Every beat has its own page, to link to from a video or a post. */
const beatLink=b=>'beat.html?b='+encodeURIComponent(b.id);
function renderBeatPage(){
 const host=$('#beat-page');if(!host)return;
 const id=new URLSearchParams(location.search).get('b'),b=beats.find(x=>x.id===id),more=$('#beat-more'),others=beats.filter(x=>x!==b);
 const back=`<a class="beat-back" href="beats.html">← ${tr('All beats')}</a>`;
 if(!b)host.innerHTML=`<div class="beat-gone">${back}<h1>${tr('This beat is not in the store.')}</h1></div>`;
 else host.innerHTML=`<div class="beat-cover cover" style="--ink-colour:${stampInk(stampNumber(b))}"><div ${coverAttrs(b)}>${coverInside(b)}</div><div class="cover-wave" aria-hidden="true"></div>${b.audioUrl?`<button class="cover-play" data-play="${b.id}" aria-label="${escapeHtml(tr('Play preview of {title}',{title:b.title}))}">${ICON_PLAY}</button>`:''}</div><div class="beat-info">${back}<h1>${escapeHtml(b.title)}</h1><p class="beat-facts">${[escapeHtml(tr(b.genre)),beatFacts(b),b.mood&&escapeHtml(b.mood)].filter(Boolean).join(' · ')}</p><p class="beat-maker"><a href="beats.html?by=${makerOf(b)}">${MAKERS[makerOf(b)].name}</a></p>${buyMarkup(b)}<button type="button" class="plain-button beat-share">${tr('Share this beat')}</button></div>`;
 more.hidden=!others.length;more.querySelector('h2').textContent=tr('More beats');
 const at=Math.max(0,beats.indexOf(b));more.querySelector('.featured-grid').innerHTML=[...others.slice(at),...others.slice(0,at)].slice(0,4).map(cardMarkup).join('');
 const share=$('.beat-share');if(share)share.onclick=async()=>{const url=new URL(beatLink(b),location.href).href;if(navigator.share&&matchMedia('(pointer:coarse)').matches){try{await navigator.share({title:b.title,url})}catch{}return}try{await navigator.clipboard.writeText(url);showToast(tr('Link copied.'))}catch{showToast(url)}};
 beatHead(b)
}
/* Title, description and facts for search engines. No price in there until beats can be paid for. */
function beatHead(b){
 const set=(q,v)=>{const e=$(q);if(e){langSource.delete(e.getAttributeNode('content'));e.setAttribute('content',v)}};let robots=$('meta[name=robots]');
 if(!b){document.title=tr('This beat is not in the store.');if(!robots){robots=document.createElement('meta');robots.name='robots';robots.content='noindex';document.head.append(robots)}return}
 robots?.remove();
 const facts={title:b.title,genre:tr(b.genre),bpm:b.bpm},title=`${b.title} | ${tr('{genre} beat, {bpm} BPM',facts)} | Puzzle Entertainment`,text=tr('Listen to {title}, a {genre} beat at {bpm} BPM by Puzzle Entertainment.',facts);
 document.title=title;set('meta[name=description]',text);set('meta[property="og:title"]',title);set('meta[property="og:description"]',text);
 const site=$('meta[property="og:url"]').content.replace(/[^/]*$/,''),url=site+beatLink(b);let data=$('#beat-data');if(!data){data=document.createElement('script');data.id='beat-data';data.type='application/ld+json';document.head.append(data)}
 const recording={'@type':'MusicRecording','@id':url,url,name:b.title,genre:b.genre,byArtist:{'@id':site+'#puzzle','@type':'Organization',name:'Puzzle Entertainment'},image:new URL(coverFile(b),site).href};
 if(b.audioUrl)recording.audio={'@type':'AudioObject',contentUrl:new URL(b.audioUrl,site).href,encodingFormat:'audio/mpeg'};
 data.textContent=JSON.stringify({'@context':'https://schema.org','@graph':[recording,{'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:tr('Beats'),item:site+'beats.html'},{'@type':'ListItem',position:2,name:b.title,item:url}]}]})
}
/* One beat is one row in the playlist: play, stamp, name, sound wave, price. */
function cardMarkup(b){
 const name=escapeHtml(b.title),label=escapeHtml(tr('Play preview of {title}',{title:b.title}));
 return `<article class="track-card" data-track="${b.id}" style="--ink-colour:${stampInk(stampNumber(b))}">${b.audioUrl?`<button class="cover-play" data-play="${b.id}" aria-label="${label}">${ICON_PLAY}</button>`:'<span class="no-play"></span>'}<div class="cover"${b.audioUrl?` data-play="${b.id}"`:''}><div ${coverAttrs(b)}>${coverInside(b,true)}</div></div><div class="track-name"><h3><a href="${beatLink(b)}">${name}</a></h3><p>${escapeHtml(tr(b.genre))} · ${beatFacts(b)}${twoMakers()&&!ROOM?` · ${MAKERS[makerOf(b)].name}`:''}${b.label?`<span class="track-tag">${escapeHtml(tr(b.label))}</span>`:''}</p></div><div class="cover-wave" aria-hidden="true"></div>${buyMarkup(b)}</article>`
}
/* Each producer has a room: a library of their own, with their picture and an address to share (beats.html?by=kenny). */
const MAKERS={ryan:{name:'Ryan',role:'Producer & Developer',photo:'assets/artist/ryan.webp?v=3',alt:'Ryan in a grey sweater against a light wall'},kenny:{name:'Kenny',role:'Producer & Drummer',photo:'assets/artist/kenny.webp?v=4',alt:'Kenny Hamlin in headphones at a studio microphone'}};
const makerOf=b=>MAKERS[b.producer]?b.producer:'ryan',ROOM=PAGE==='library'&&!EDITING&&Object.hasOwn(MAKERS,new URLSearchParams(location.search).get('by')||'')?new URLSearchParams(location.search).get('by'):'';
const inRoom=()=>ROOM?beats.filter(b=>makerOf(b)===ROOM):beats,twoMakers=()=>new Set(beats.map(makerOf)).size>1;
const beatCount=n=>n===1?tr('1 beat'):tr('{n} beats',{n});
function renderRooms(){
 for(const host of $$('[data-rooms]')){host.hidden=!!ROOM;host.innerHTML=Object.entries(MAKERS).map(([id,m])=>`<a class="room-door" href="beats.html?by=${id}"><img src="${m.photo}" width="800" height="800" alt="" loading="lazy" decoding="async"/><span><b>${m.name}</b><small>${beatCount(beats.filter(b=>makerOf(b)===id).length)}</small></span></a>`).join('')}
 const head=$('#room-head');if(!head||!ROOM)return;const m=MAKERS[ROOM];
 head.hidden=false;$('.page-intro').hidden=true;document.title=m.name+' | Puzzle Entertainment';
 head.innerHTML=`<img src="${m.photo}" width="800" height="800" alt="${escapeHtml(tr(m.alt))}"/><div><a class="beat-back" href="beats.html">← ${tr('All beats')}</a><h1>${m.name}</h1><p>${escapeHtml(tr(m.role))}</p><p>${beatCount(inRoom().length)}</p></div>`;
 $('.library-controls').hidden=!inRoom().length
}
function renderBeats(){renderRooms();renderBeatPage();const featured=beats.filter(b=>b.featured).slice(0,4);if($('#featured-grid'))$('#featured-grid').innerHTML=featured.map(cardMarkup).join('');const genres=['All',...new Set(inRoom().map(b=>b.genre))],picked=$('.filter-pill.active')?.dataset.genre||'All';if($('#genre-filters'))$('#genre-filters').innerHTML=genres.map(g=>`<button class="filter-pill ${g===picked?'active':''}" data-genre="${escapeHtml(g)}">${escapeHtml(tr(g))}</button>`).join('');if($('#sort-genres')){const menu=$('#sort-beats'),was=menu.value;$('#sort-genres').innerHTML=genres.map(g=>`<option value="genre:${escapeHtml(g)}">${escapeHtml(tr(g==='All'?'All genres':g))}</option>`).join('');menu.value=was;if(!menu.value)menu.value='featured'}if($('#beat-total-count'))$('#beat-total-count').textContent=inRoom().length;$$('[data-beat-count]').forEach(x=>x.textContent=beats.length);applyBeatFilters();const pill=$('#listen-pill'),first=beats.find(b=>b.featured&&b.audioUrl)||beats.find(b=>b.audioUrl);if(pill&&first){pill.dataset.play=first.id;pill.setAttribute('aria-label',tr('Listen to {title}',{title:first.title}));pill.hidden=false}}
/* The menu can sort, or pick a genre. A genre picked there and the round buttons always say the same thing. */
function pickGenre(g){$$('.filter-pill').forEach(b=>b.classList.toggle('active',b.dataset.genre===g));const menu=$('#sort-beats');if(menu.value.startsWith('genre:'))menu.value=g==='All'?'featured':'genre:'+g;applyBeatFilters()}
function applyBeatFilters(){if(!$('#beat-grid')){setPlaying(isToggleOn());return}const query=($('#beat-search')?.value||'').trim().toLowerCase(),genre=$('.filter-pill.active')?.dataset.genre||'All',sort=$('#sort-beats')?.value||'featured';let filtered=inRoom().filter(b=>(genre==='All'||b.genre===genre)&&`${b.title} ${b.genre} ${b.mood} ${b.key} ${MAKERS[makerOf(b)].name}`.toLowerCase().includes(query));if(sort==='newest')filtered=[...filtered].sort((a,b)=>String(b.created).localeCompare(String(a.created)));if(sort==='price-low')filtered=[...filtered].sort((a,b)=>a.price-b.price);$('#beat-grid').innerHTML=filtered.length?filtered.map(cardMarkup).join(''):`<div class="empty-state">${tr(ROOM&&!inRoom().length?'Nothing here yet. New beats show up in this room.':'No beats match your search yet.')}</div>`;$('#beat-visible-count').textContent=filtered.length;setPlaying(isToggleOn())}
/* Artists and the songs they have made at Puzzle. Kept as "artist-list" with the rest of the site's content, so changes wait in your own version until they are published. */
const artists=()=>(siteData['artist-list']?.list||[]).filter(a=>a?.id&&a.name),mediaFile=u=>/^[\w:/.-]+$/.test(u||'')&&u.startsWith(MEDIA_BASE)?u:'';
const songsOf=a=>(a.songs||[]).filter(s=>mediaFile(s.media)).map(s=>({id:s.id,title:s.title,year:s.year,seconds:s.seconds,peaks:s.peaks?.length===72?s.peaks:null,audioUrl:s.media,song:true,artist:a.name,artistId:a.id,photo:mediaFile(a.photo)}));
const findTrack=id=>beats.find(b=>b.id===id)||artists().flatMap(songsOf).find(s=>s.id===id)||(shared.now?.id===id?shared.now:undefined);
const inLang=t=>t?.[LANG]||t?.[LANG==='sv'?'en':'sv']||'',ARTIST_LINKS={spotify:'Spotify',apple:'Apple Music',youtube:'YouTube',instagram:'Instagram',tiktok:'TikTok'};
const artistPhoto=(a,alt='')=>mediaFile(a.photo)?`<img src="${a.photo}" alt="${escapeHtml(alt)}" decoding="async"/>`:'<span class="no-photo"><img src="assets/brand/puzzle-mark.webp" width="192" height="192" alt=""/></span>';
function renderArtists(){
 const all=artists(),mayEdit=mineReady&&!seesPublic()&&!EDITING;
 /* No artists yet: visitors do not get a link to an empty page. */
 $$('[data-nav=artists]').forEach(x=>x.hidden=!all.length&&!signedInHere());
 const grid=$('#artist-grid');if(!grid)return;
 const id=EDITING?null:new URLSearchParams(location.search).get('a'),a=all.find(x=>x.id===id),host=$('#artist-page');
 $('#artist-index').hidden=!!id;$('#artists-view').classList.toggle('is-empty',!id&&!all.length);host.hidden=!id;
 if(!id)grid.innerHTML=all.length?all.map(x=>`<a class="artist-card" href="artists.html?a=${encodeURIComponent(x.id)}"><div class="artist-photo">${artistPhoto(x)}</div><h3>${escapeHtml(x.name)}</h3>${inLang(x.line)?`<p>${escapeHtml(inLang(x.line))}</p>`:''}</a>`).join(''):mayEdit?'':`<p class="artist-none">${tr('The first artists will be here soon.')}</p>`;
 else{
  const back=`<a class="beat-back" href="artists.html">← ${tr('All artists')}</a>`,songs=a?songsOf(a):[],links=a?Object.entries(ARTIST_LINKS).filter(([k])=>/^https:\/\//.test(a.links?.[k]||'')):[];
  host.innerHTML=!a?`${back}<h1>${tr('This artist is not here.')}</h1>`:`${back}<div class="artist-head"><div class="artist-photo">${artistPhoto(a,a.name)}</div><div><h1>${escapeHtml(a.name)}</h1>${inLang(a.line)?`<p class="artist-line">${escapeHtml(inLang(a.line))}</p>`:''}${inLang(a.about)?`<p class="artist-about">${escapeHtml(inLang(a.about)).replaceAll('\n','<br>')}</p>`:''}${links.length?`<div class="artist-links">${links.map(([k,n])=>`<a href="${escapeHtml(a.links[k])}" target="_blank" rel="noopener">${n}</a>`).join('')}</div>`:''}</div></div>${songs.length?`<h2>${tr('Made at Puzzle')}</h2><div class="song-list">${songs.map(s=>`<div class="song-row" data-track="${s.id}"><button class="cover-play" data-play="${s.id}" aria-label="${escapeHtml(tr('Play {title}',{title:s.title}))}">${ICON_PLAY}</button><div class="song-name" data-play="${s.id}"><b>${escapeHtml(s.title)}</b>${s.year?`<small>${escapeHtml(s.year)}</small>`:''}</div><div class="cover-wave" aria-hidden="true"></div><span class="song-time">${s.seconds?fmtTime(s.seconds):''}</span></div>`).join('')}</div>`:''}`;
  document.title=(a?a.name:tr('This artist is not here.'))+' | Puzzle Entertainment';
  let robots=$('meta[name=robots]');if(!a&&!robots){robots=document.createElement('meta');robots.name='robots';robots.content='noindex';document.head.append(robots)}else if(a)robots?.remove();
  if(a)for(const [q,v] of [['meta[property="og:title"]',a.name+' | Puzzle Entertainment'],['meta[name=description]',tr('Listen to {name}. Music made at Puzzle Entertainment.',{name:a.name})]]){const e=$(q);if(e){langSource.delete(e.getAttributeNode('content'));e.setAttribute('content',v)}}
 }
 setPlaying(isToggleOn());
 if(mayEdit){if(window.artistTools)artistTools(a);else if(!$('#artist-admin')){const s=document.createElement('script');s.id='artist-admin';s.src='artistadmin.js?v=2';s.onload=()=>renderArtists();document.head.append(s)}}
}
const POST_TAGS=new Set(['P','DIV','BR','B','STRONG','I','EM','H2','H3','UL','OL','LI','BLOCKQUOTE','A','HR','IMG']);
function cleanHtml(html){
 const doc=new DOMParser().parseFromString(String(html||''),'text/html');
 [...doc.body.querySelectorAll('*')].forEach(el=>{
  if(['SCRIPT','STYLE','IFRAME','OBJECT','TEMPLATE'].includes(el.tagName)){el.remove();return}
  if(!POST_TAGS.has(el.tagName)){el.replaceWith(...el.childNodes);return}
  const href=el.getAttribute('href'),media=el.dataset.media,alt=el.getAttribute('alt');
  [...el.attributes].forEach(x=>el.removeAttribute(x.name));
  if(el.tagName==='A'&&/^(https?:|mailto:)/i.test(href||'')){el.setAttribute('href',href);el.setAttribute('rel','noopener')}
  if(el.tagName==='IMG'){if(!media){el.remove();return}el.setAttribute('data-media',media);el.setAttribute('alt',alt||'')}
 });
 return doc.body.innerHTML
}
function postBodyHtml(p){return p.html!=null?cleanHtml(p.html):p.body?`<p>${escapeHtml(p.body).replaceAll('\n','<br>')}</p>`:''}
async function hydrateMedia(root){await Promise.all([...root.querySelectorAll('img[data-media]')].map(async el=>{const src=await getPostMediaUrl(el.dataset.media);if(src)el.src=src;else el.remove()}))}
/* Holds the other language invisibly in the same spot, so the card keeps its height. */
function both(text){const sv=said(text,'sv'),en=said(text,'en'),shown=LANG==='sv'?sv:en,other=LANG==='sv'?en:sv;return sv===text?escapeHtml(text):`<span class="both"><span>${escapeHtml(shown)}</span><span aria-hidden="true">${escapeHtml(other)}</span></span>`}
/* A post is written in one language and can carry a translation. Without one, single sentences are looked up in the word list. */
function postIn(p){
 const other=LANG!==(p.lang||'en'),a=p.alt||{},months={MAY:'MAJ',OCT:'OKT'},date=LANG==='sv'?String(p.date||'').replace(/MAY|OCT/,m=>months[m]):p.date;
 if(other&&a.title)return {...p,date,title:a.title,excerpt:a.excerpt||p.excerpt,...(a.body&&{html:undefined,body:a.body})};
 if(other&&LANG==='sv'&&p.html){const d=new DOMParser().parseFromString(p.html,'text/html'),w=d.createTreeWalker(d.body,NodeFilter.SHOW_TEXT);while(w.nextNode()){const k=w.currentNode.data.trim();if(k)w.currentNode.data=w.currentNode.data.replace(k,()=>tr(k))}return {...p,date,html:d.body.innerHTML}}
 return {...p,date}
}
async function renderJournal(){
 const file=async m=>{const src=await getPostMediaUrl(m.key);if(!src)return '';const s=escapeHtml(src),alt=escapeHtml(m.name||'');return m.type==='image'?`<img src="${s}" alt="${alt}" loading="lazy"/>`:m.type==='video'?`<video src="${s}" controls preload="none" aria-label="${alt}"></video>`:`<audio src="${s}" controls preload="none" aria-label="${alt}"></audio>`};
 const card=async q=>{const p=postIn(q),cover=p.cover?await getPostMediaUrl(p.cover):'',media=(await Promise.all((p.media||[]).map(file))).join(''),body=postBodyHtml(p);return `<article class="journal-card" data-post="${escapeHtml(p.id||'')}"><div class="journal-image ${cover?'has-cover':escapeHtml(p.image||'journal-1')}">${cover?`<img src="${escapeHtml(cover)}" alt=""/>`:''}<span>${escapeHtml(tr(p.tag||'NEWS'))}</span></div><span class="journal-date">${escapeHtml(p.date||'')}</span><h3>${both(p.title||'')}</h3><p>${both(p.excerpt||'')}</p>${body?`<details class="journal-story"><summary>${tr('Read the full story')}</summary><div class="post-body" data-style="${escapeHtml(p.style||'clean')}">${body}</div></details>`:''}${media?`<div class="journal-media">${media}</div>`:''}</article>`};
 const live=posts.filter(p=>p.status!=='draft');
 for(const [host,list] of [[$('#home-journal'),live.slice(0,3)],[$('#journal-grid'),live]])if(host){host.innerHTML=(await Promise.all(list.map(card))).join('');await hydrateMedia(host)}
 if(PAGE==='news')ownerTools();
}
/* Only the people who can open the Studio see these: write a post, or change one, straight from the News page. */
let ownerCheck=null;
async function ownerTools(){
 let key=null;try{key=localStorage.getItem('sb-'+new URL(CLOUD.url).hostname.split('.')[0]+'-auth-token')}catch{}
 if(!key||!await (ownerCheck??=isAdmin().catch(()=>false)))return;
 $('.write-post')?.remove();$('.journal-intro').insertAdjacentHTML('beforeend',`<a class="button write-post" href="studio.html?panel=news&post=new">${tr('Write a post')}</a>`);
 $$('#journal-grid [data-post]').forEach(c=>{if(!c.querySelector('.change-post'))c.insertAdjacentHTML('beforeend',`<a class="change-post" href="studio.html?panel=news&post=${encodeURIComponent(c.dataset.post)}">${tr('Change this post')}</a>`)});
}
/* Scoreboard on the Beats page: beats in the store, time left of the preview, beats in the cart. Digits have seven parts, like in an arena. */
const SEGMENTS=['M4 0H20L16 4H8Z','M21 1V17L19 19L17 16V5Z','M21 23V39L17 35V24L19 21Z','M4 40H20L16 36H8Z','M3 23V39L7 35V24L5 21Z','M3 1V17L5 19L7 16V5Z','M6 20L8 18H16L18 20L16 22H8Z'],DIGITS=['012345','12','01346','01236','1256','02356','023456','012','0123456','012356'],scored={};
function score(name,text){
 const box=$(`[data-score=${name}]`);if(!box||scored[name]===text)return;const before=scored[name];scored[name]=text;
 if(box.children.length!==text.length)box.innerHTML=[...text].map(c=>c===':'?'<svg viewBox="0 0 6 40"><path class="on" d="M1 11h4v4H1z"/><path class="on" d="M1 25h4v4H1z"/></svg>':`<svg viewBox="2 0 20 40">${SEGMENTS.map(d=>`<path d="${d}"/>`).join('')}</svg>`).join('');
 [...text].forEach((c,i)=>{if(c!==':')box.children[i].querySelectorAll('path').forEach((p,k)=>p.classList.toggle('on',DIGITS[c].includes(k)))});
 if(name==='cart'&&before!=null&&Number(text)>Number(before)){box.classList.add('is-scored');clearTimeout(scored.rest);scored.rest=setTimeout(()=>box.classList.remove('is-scored'),220)}
}
const twoDigits=n=>String(n).padStart(2,'0');
function renderBoard(count=cart.length){
 if(!$('#scoreboard'))return;score('beats',twoDigits(beats.length));score('cart',twoDigits(count));
 score('clock',fmtTime(Math.ceil((nowPlaying?trackLength()-player.currentTime:30)-.1)))
}
function renderCart(){freshPlugins();const count=cart.length;$('#cart-count').textContent=count;$('#cart-float b').textContent=count;renderBoard(count);$('#cart-float').classList.toggle('has-beats',count>0);$$('[data-buy]').forEach(x=>{const on=cart.some(c=>c.beatId===x.dataset.buy&&c.license===(x.dataset.kind==='0'?'Commercial':'Exclusive'));x.classList.toggle('in-cart',on);x.setAttribute('aria-pressed',String(on))});renderPlugins();$('#drawer-count').textContent=`(${count})`;$('#cart-empty').style.display=count?'none':'grid';$('#cart-summary').style.display=count?'block':'none';$('#cart-items').innerHTML=cart.map((item,i)=>{const b=beats.find(x=>x.id===item.beatId)||item.beat;return `<div class="cart-row">${b.plugin?`<img class="cart-plugin" src="assets/plugins/${b.plugin==='all'?'synth':b.plugin}-small.webp?v=2" width="62" height="62" alt=""/>`:`<div ${coverAttrs(b,'cart-thumb')}>${coverInside(b,true)}</div>`}<div class="cart-row-main"><b>${escapeHtml(b.title)}</b><small>${licenseInfo(item.license)}</small><div class="cart-row-bottom"><span>${fmt(item.price)}</span><button data-remove="${i}">${tr('Remove')}</button></div></div></div>`}).join('');const prices=cart.map(i=>i.price);$('#cart-subtotal').textContent=fmtTotal(prices);$('#cart-money').textContent=moneyNote(prices)}
/* New currency or new rate: draw every price again. */
function redrawPrices(){renderBeats();renderCart();fillCurrencyMenus();if(nowPlaying)showTrack(nowPlaying);if($('#checkout-modal').classList.contains('open'))openCheckout()}
/* Names and texts in the buy block are the same on every beat. Changed with ?edit, saved as "licenses" in site_content. */
const LICENSE_TEXT={head:'Add to cart',commercialName:'Commercial',commercialShort:'WAV + MP3',exclusiveName:'Exclusive',exclusiveShort:'Stems · yours alone'},EXCLUSIVE_EXTRA=2750;
const licenseData=()=>window.licenseDraft||siteData.licenses||{};
function licenseText(k){const own=licenseData()[k]?.[LANG];return own==null||!own&&!k.endsWith('Short')?tr(LICENSE_TEXT[k]):own}
const licenseName=n=>n==='Commercial'||n==='Exclusive'?licenseText(n.toLowerCase()+'Name'):tr(n);
const licenseInfo=n=>[licenseName(n),n==='Commercial'||n==='Exclusive'?licenseText(n.toLowerCase()+'Short'):''].filter(Boolean).map(escapeHtml).join(' · ');
const licensesFor=b=>[{name:'Commercial',price:b.price},{name:'Exclusive',price:b.price+(licenseData().extra??EXCLUSIVE_EXTRA)}];
/* One rectangle, two halves: a press puts the beat straight in the cart. */
const CART_ICON='<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 4H5l2.4 11.2h11.2L21 7.5H6"/></svg>';
function buyMarkup(b){
 const text=(tag,k)=>`<${tag} ${EDITING?`data-lic="${k}" contenteditable="true" spellcheck="false" role="textbox" aria-label="${LICENSE_TEXT[k]}"`:''}>${escapeHtml(licenseText(k))}</${tag}>`;
 const half=(l,i)=>{const k=l.name.toLowerCase(),inside=`${text('b',k+'Name')}<span class="buy-price${fmt(l.price).length>12?' is-longer':fmt(l.price).length>9?' is-long':''}">${fmt(l.price)}</span>${text('small',k+'Short')}`;
  return EDITING?`<div class="buy-half">${inside}</div>`:`<button class="buy-half" data-buy="${b.id}" data-kind="${i}" aria-label="${escapeHtml(`${licenseText('head')}: ${b.title}, ${licenseName(l.name)}, ${fmt(l.price)}`)}">${inside}</button>`};
 return `<div class="buy" role="group" aria-label="${escapeHtml(licenseText('head')+': '+b.title)}"><span class="buy-head" ${EDITING?'':'aria-hidden="true"'}>${CART_ICON}${text('span','head')}</span><div class="buy-row">${licensesFor(b).map(half).join('')}<svg class="buy-bolt" viewBox="0 0 18 100" preserveAspectRatio="none" aria-hidden="true"><path d="M14 0 4 42 15 50 3 100"/></svg></div></div>`
}
/* A beat is only sold once per order, so choosing the other license replaces the first. */
function addToCart(id,kind){
 const b=beats.find(x=>x.id===id);if(!b)return;const l=licensesFor(b)[kind];
 cart=cart.filter(c=>c.beatId!==b.id);cart.push({beatId:b.id,beat:b,license:l.name,price:l.price});save('cart',cart);
 renderCart();bumpCart();$('#cart-status').textContent=tr('{title} added to cart',{title:b.title})
}
/* A press on the license that is already chosen takes the beat out again. The second half of a double click does not count. */
function pressBuy(button,e){
 if(e.detail>1)return;const id=button.dataset.buy,i=cart.findIndex(c=>c.beatId===id);
 if(i<0||!button.classList.contains('in-cart')){addToCart(id,Number(button.dataset.kind));return}
 const title=beats.find(b=>b.id===id)?.title||cart[i].beat?.title||'';cart.splice(i,1);save('cart',cart);renderCart();$('#cart-status').textContent=tr('{title} removed from cart',{title})
}
/* Plugins. Prices in SEK are set here and nowhere else. "soon" shows the price but cannot be ordered yet. */
const PLUGINS={synth:{title:'Puzzle Entertainment',kind:'Synth',price:599},vox:{title:'Puzzle Vox',kind:'Plugin',price:249,soon:true},bands:{title:'Puzzle Bands',kind:'Plugin',price:349,soon:true},amp:{title:'Puzzle Amp',kind:'Plugin',price:499,soon:true},all:{title:'Synth, Vox and Bands',kind:'Synth, Vox and Bands',price:899,soon:true}};
/* A cart from an earlier visit always gets the price and name of today. */
function freshPlugins(){if(cart.some(c=>PLUGINS[c.beat?.plugin]?.soon)){cart=cart.filter(c=>!PLUGINS[c.beat?.plugin]?.soon);save('cart',cart)}for(const c of cart){const p=PLUGINS[c.beat?.plugin];if(p)Object.assign(c,{price:p.price,license:p.kind,beat:{id:c.beatId,plugin:c.beat.plugin,title:tr(p.title)}})}return cart}
/* The bundle replaces the single ones, and a single one replaces the bundle. A second press takes it out again. */
function pressPlugin(key,e){
 const p=PLUGINS[key],id='plugin-'+key;if(!p||p.soon||e.detail>1)return;const had=cart.some(c=>c.beatId===id);
 cart=cart.filter(c=>c.beatId!==id&&(!c.beat?.plugin||key!=='all'&&c.beat.plugin!=='all'));if(!had)cart.push({beatId:id,beat:{id,plugin:key,title:tr(p.title)},license:p.kind,price:p.price});
 save('cart',cart);renderCart();if(!had)bumpCart();$('#cart-status').textContent=tr(had?'{title} removed from cart':'{title} added to cart',{title:tr(p.title)})
}
function renderPlugins(){
 for(const el of $$('[data-plug]')){const key=el.dataset.plug,p=PLUGINS[key],on=cart.some(c=>c.beatId==='plugin-'+key),b=el.querySelector('.plug-buy');el.querySelector('[data-price]').textContent=fmt(p.price);if(p.soon){b.textContent=tr('Coming soon');b.disabled=true;continue}b.textContent=tr(on?'In the cart':'Add to cart');b.classList.toggle('in-cart',on);b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',`${tr(on?'In the cart':'Add to cart')}: ${tr(p.title)}, ${fmt(p.price)}`)}
 const s=$('[data-saving]');if(s)s.textContent=tr('{amount} less than one by one.',{amount:fmt(PLUGINS.synth.price+PLUGINS.vox.price+PLUGINS.bands.price-PLUGINS.all.price)})
}
/* Short sounds from the synth. The beat that plays is paused first, and the other way round. */
let soundPlaying=null;
function pressSound(button){
 const a=pressSound.audio??=Object.assign(new Audio(),{onended:()=>mark(null),onpause:()=>mark(null)}),mark=b=>{soundPlaying=b;$$('[data-sound]').forEach(x=>{x.classList.toggle('is-playing',x===b);x.setAttribute('aria-pressed',String(x===b))})};
 if(soundPlaying===button){a.pause();return}
 player.pause();a.onpause=null;a.src=`assets/plugins/${button.dataset.sound}.m4a`;a.volume=player.volume;mark(button);
 a.play().then(()=>{a.onpause=()=>mark(null)},e=>{if(e.name!=='AbortError'){mark(null);showToast(tr('Could not load this preview.'))}})
}
function bumpCart(){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;for(const n of ['#cart-count','#cart-float b'])$(n)?.animate([{transform:'none'},{transform:`scale(1.2)`,offset:.3},{transform:'none'}],{duration:260,easing:'cubic-bezier(.3,0,.2,1)'})}
const ICON_PLAY=`<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>`,ICON_PAUSE=`<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6.5" y="5" width="3.8" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="13.7" y="5" width="3.8" height="14" rx="1" fill="currentColor" stroke="none"/></svg>`;
/* ---- Player: one audio element, moves on to the next beat by itself ---- */
/* The music belongs to the window (HOST). While a beat is chosen, the next page opens in a frame that fills the window, so the sound never stops.
   Each page draws its own player strip, but they all steer the same audio element. "live" is the page on the screen right now. */
const HOST=(()=>{try{return window.top!==window&&window.top.puzzlePlayer?window.top:window}catch{return window}})(),FRAMED=HOST!==window;
if(!FRAMED)window.puzzlePlayer={audio:new Audio(),peaks:new Map(),now:null,live:window};
const shared=HOST.puzzlePlayer,player=shared.audio,WAVE_BARS=72,wavePeaks=shared.peaks,mediaKeys=HOST.navigator.mediaSession;let nowPlaying=null,trackErrors=0;player.preload='auto';
const queue=()=>{if(nowPlaying?.song){const a=artists().find(x=>x.id===nowPlaying.artistId),own=a?songsOf(a):[];return own.some(s=>s.id===nowPlaying.id)?own:[nowPlaying]}const own=inRoom().filter(b=>b.audioUrl);return own.some(b=>b.id===nowPlaying?.id)?own:beats.filter(b=>b.audioUrl)};
function setToggle(on){const t=$('#player-toggle');t.innerHTML=on?ICON_PAUSE:ICON_PLAY;t.dataset.on=on?'1':'0';t.setAttribute('aria-label',tr(on?'Pause':'Play'))}
function isToggleOn(){return $('#player-toggle').dataset.on==='1'}
function fmtTime(s){s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function setPlaying(on){setToggle(on);$('#player-bar').classList.toggle('is-playing',on);$$('.cover-play').forEach(x=>{const mine=on&&x.dataset.play===nowPlaying?.id;x.classList.toggle('is-playing',mine);x.innerHTML=mine?ICON_PAUSE:ICON_PLAY});liveCovers(on)}
/* Home page: the loose piece glides in, the whole record takes over without a visible change, and then it slowly gathers speed. The light stays still. */
function heroDisc(){const d=$('.hero-disc');if(!d||d.dataset.on||matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.dataset.on=1;d.classList.add('is-whole');const turn=[...d.querySelectorAll('[data-src]')];Promise.all([new Promise(r=>setTimeout(r,1150)),...turn.map(i=>{i.srcset=i.dataset.srcset;i.src=i.dataset.src;return i.decode()})]).then(()=>d.classList.add('is-turning'),()=>{})}
/* The cover of the beat that plays is stamped once more and shows its real sound wave. */
function liveCovers(on=isToggleOn()){
 const peaks=nowPlaying&&wavePeaks.get(nowPlaying.id),at=nowPlaying?player.currentTime/trackLength():0;
 document.body.classList.toggle('is-sounding',!!on);document.body.style.setProperty('--level',on?(peaks?.[Math.min(WAVE_BARS-1,Math.floor(at*WAVE_BARS))]??.4).toFixed(2):0);
 for(const button of $$('.cover-play')){
  const cover=button.closest('.track-card,.cover,.song-row'),live=on&&button.dataset.play===nowPlaying?.id;cover.classList.toggle('is-live',live);if(!live)continue;
  const wave=cover.querySelector('.cover-wave');if(peaks&&wave.dataset.of!==nowPlaying.id){wave.dataset.of=nowPlaying.id;wave.innerHTML=Array.from({length:WAVE_BARS/2},(_,i)=>`<i style="--h:${Math.round(Math.max(peaks[i*2],peaks[i*2+1])*100)}%"></i>`).join('')}
  [...wave.children].forEach((bar,i,all)=>bar.classList.toggle('on',i<=at*all.length))
 }
}
function showTrack(b){
 $('#player-title').textContent=b.title;$('#player-artist').textContent=b.song?b.artist:[tr(b.genre),b.bpm&&b.bpm+' BPM',b.key].filter(Boolean).join(' · ');
 const add=$('#player-add');add.hidden=!!b.song;if(!b.song)add.textContent=`+ ${fmt(b.price)}`;if(!b.song)add.setAttribute('aria-label',`${licenseText('head')}: ${b.title}, ${licenseName('Commercial')}, ${fmt(b.price)}`);add.onclick=e=>addToCart(b.id,0);
 const many=queue().length>1;$('#player-prev').hidden=$('#player-next').hidden=!many;
}
/* Volume knob: drag it up or right, scroll on it or use the arrow keys. It is remembered to the next visit. Phones use their own volume buttons. */
let volume=Math.min(1,Math.max(0,Number(load('volume',1))||0)),loudBefore=volume||1;
function setVolume(v){
 volume=Math.round(Math.min(1,Math.max(0,v))*100)/100;if(volume)loudBefore=volume;player.volume=volume*volume;
 const knob=$('#volume-knob'),mute=$('#volume-mute');knob.style.setProperty('--v',volume);knob.setAttribute('aria-valuenow',Math.round(volume*100));
 mute.classList.toggle('is-muted',!volume);mute.setAttribute('aria-pressed',String(!volume));try{save('volume',volume)}catch{}
}
function startVolume(){
 if(matchMedia('(pointer:coarse)').matches)return;
 const knob=$('#volume-knob');let from=null;setVolume(volume);
 knob.onpointerdown=e=>{from={x:e.clientX,y:e.clientY,v:volume};knob.setPointerCapture(e.pointerId);knob.focus({preventScroll:true});e.preventDefault()};
 knob.onpointermove=e=>{if(from)setVolume(from.v+(from.y-e.clientY+e.clientX-from.x)/130)};
 knob.onpointerup=knob.onpointercancel=()=>{from=null};
 knob.addEventListener('wheel',e=>{e.preventDefault();setVolume(volume-Math.sign(e.deltaY)*.03)},{passive:false});
 knob.onkeydown=e=>{const to={ArrowUp:volume+.05,ArrowRight:volume+.05,ArrowDown:volume-.05,ArrowLeft:volume-.05,Home:0,End:1}[e.key];if(to!==undefined){e.preventDefault();e.stopPropagation();setVolume(to)}};
 $('#volume-mute').onclick=()=>setVolume(volume?0:loudBefore)
}
/* Shows the strip with this beat. Does not touch the sound. */
function showPlayer(b){
 const bar=$('#player-bar');showTrack(b);bar.classList.add('visible');bar.inert=false;if(b.peaks)wavePeaks.set(b.id,b.peaks);
 drawWave(wavePeaks.get(b.id));updateWave();loadWave(b);
 const src=b.song?b.photo||'assets/covers/puzzle-cover.jpg':coverFile(b),art=$('#player-cover');art.classList.toggle('is-photo',!!b.song);art.style.backgroundImage=b.song||ownCover(b)?`url("${src}")`:'none';art.innerHTML=b.song?'':coverInside(b,true);if(mediaKeys)mediaKeys.metadata=new HOST.MediaMetadata({title:b.title,artist:b.song?b.artist:'Puzzle Entertainment',artwork:[{src:new URL(src,location.href).href}]});
 return bar
}
function openPlayer(id){
 const b=findTrack(id);if(!b?.audioUrl)return;
 if(nowPlaying?.id===id){togglePreview();return}
 nowPlaying=shared.now=b;player.src=b.audioUrl;const bar=showPlayer(b);
 /* A row that would end up half behind the player moves up just enough to be seen. */
 const row=$$('.track-card,.song-row').find(x=>x.dataset.track===id),hidden=row?row.getBoundingClientRect().bottom+12-(innerHeight-bar.offsetHeight):0;if(hidden>0&&hidden<row.offsetHeight+bar.offsetHeight+12)scrollBy({top:hidden,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
 playPreview()
}
function playPreview(){if(nowPlaying)player.play().catch(e=>{if(e.name==='NotAllowedError'){setPlaying(false);showToast(tr('Press play to start the preview.'))}})}
function stopPreview(){player.pause();nowPlaying=shared.now=null;setPlaying(false);renderBoard()}
function togglePreview(){if(!nowPlaying)return;if(player.paused)playPreview();else player.pause()}
function stepTrack(n){const q=queue(),at=q.findIndex(b=>b.id===nowPlaying?.id);if(!q.length)return;const next=q[(at+n+q.length)%q.length];if(next.id===nowPlaying?.id){player.currentTime=0;playPreview()}else openPlayer(next.id)}
const trackLength=()=>isFinite(player.duration)&&player.duration>0?player.duration:nowPlaying?.seconds||30;
function seekTo(t){if(nowPlaying&&isFinite(player.duration)){player.currentTime=Math.min(player.duration-.05,Math.max(0,t));updateWave()}}
function drawWave(peaks){$('#player-wave').innerHTML=Array.from({length:WAVE_BARS},(_,i)=>`<i class="wave-bar" style="--h:${Math.round((peaks?peaks[i]:.18)*100)}%"></i>`).join('')}
/* The bars show the real loudness of the beat. */
async function loadWave(b){
 if(wavePeaks.has(b.id))return;
 try{const data=await (await fetch(b.audioUrl)).arrayBuffer(),buf=await new OfflineAudioContext(1,1,22050).decodeAudioData(data),ch=buf.getChannelData(0),size=Math.floor(ch.length/WAVE_BARS),raw=[];
  for(let i=0;i<WAVE_BARS;i++){let sum=0;for(let k=i*size;k<(i+1)*size;k+=4)sum+=ch[k]*ch[k];raw.push(Math.sqrt(sum/(size/4)))}
  const max=Math.max(...raw)||1,min=Math.min(...raw),peaks=raw.map(v=>.14+.86*Math.pow((v-min*.7)/(max-min*.7||1),1.3));wavePeaks.set(b.id,peaks);if(nowPlaying===b){drawWave(peaks);updateWave()}}catch(e){console.warn('Waveform not drawn',e)}
}
function updateWave(){renderBoard();if(isToggleOn())liveCovers();const dur=trackLength(),cur=nowPlaying?player.currentTime:0,at=WAVE_BARS*cur/dur;$$('.wave-bar').forEach((el,i)=>el.style.setProperty('--p',Math.min(1,Math.max(0,at-i)).toFixed(2)));$('#player-now').textContent=fmtTime(cur);$('#player-end').textContent=fmtTime(dur);const w=$('#player-wave');w.setAttribute('aria-valuemax',Math.round(dur));w.setAttribute('aria-valuenow',Math.round(cur));w.setAttribute('aria-valuetext',`${fmtTime(cur)} / ${fmtTime(dur)}`)}
function bindPlayer(){
 const gone=new AbortController(),on=(type,f)=>player.addEventListener(type,()=>{if(shared.live===window)f()},{signal:gone.signal});if(FRAMED)addEventListener('pagehide',()=>gone.abort());
 on('timeupdate',updateWave);on('loadedmetadata',updateWave);
 on('playing',()=>{pressSound.audio?.pause();trackErrors=0;setPlaying(true)});on('pause',()=>setPlaying(false));
 /* Beats go on for ever, an artist's songs stop after the last one. */
 on('ended',()=>{if(nowPlaying?.song&&queue().at(-1).id===nowPlaying.id)setPlaying(false);else stepTrack(1)});
 on('error',()=>{if(!nowPlaying)return;setPlaying(false);showToast(tr('Could not load this preview.'));if(++trackErrors<queue().length)stepTrack(1)});
 startVolume();$('#player-toggle').onclick=togglePreview;$('#player-next').onclick=()=>stepTrack(1);$('#player-prev').onclick=()=>player.currentTime>3?seekTo(0):stepTrack(-1);
 $('#player-close').onclick=()=>{const bar=$('#player-bar');bar.classList.remove('visible');bar.inert=true;stopPreview()};
 const w=$('#player-wave'),at=e=>{const r=w.getBoundingClientRect();seekTo((e.clientX-r.left)/r.width*trackLength())};
 w.onpointerdown=e=>{w.setPointerCapture(e.pointerId);at(e)};w.onpointermove=e=>{if(w.hasPointerCapture(e.pointerId))at(e)};
 w.onkeydown=e=>{const d={ArrowRight:5,ArrowUp:5,ArrowLeft:-5,ArrowDown:-5}[e.key];if(d){e.preventDefault();seekTo(player.currentTime+d)}else if(e.key==='Home'){e.preventDefault();seekTo(0)}};
 if(mediaKeys)for(const [k,f] of [['play',playPreview],['pause',()=>player.pause()],['nexttrack',()=>stepTrack(1)],['previoustrack',()=>stepTrack(-1)]])mediaKeys.setActionHandler(k,f);
 if(FRAMED)carryOn()
}
/* A page that opens while a beat is chosen takes over the strip where the last page left it. */
function carryOn(){
 shared.live=window;const b=shared.now&&(findTrack(shared.now.id)||shared.now);
 if(b){nowPlaying=shared.now=b;const bar=$('#player-bar');bar.style.transition='none';showPlayer(b);setPlaying(!player.paused);if(player.ended&&!b.song)stepTrack(1);requestAnimationFrame(()=>bar.style.transition='')}
 HOST.puzzleReady(window)
}
/* Moving around the site. Same addresses and the same back button as always. */
const SITE_PAGE=/\/(?:(?:index|beats|beat|plugins|artists|news|about|book|collab)\.html)?$/,pageOf=u=>{const x=new URL(u,location.href);x.hash='';return x.href};
const keepsMusic=u=>u.origin===location.origin&&SITE_PAGE.test(u.pathname)&&!u.searchParams.has('edit');
function goTo(to){const u=new URL(to,location.href);if(nowPlaying&&keepsMusic(u))HOST.puzzleGo(u.href);else HOST.location.href=u.href}
document.addEventListener('click',e=>{
 const a=e.target.closest?.('a[href]');if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target&&a.target!=='_self'||a.hasAttribute('download')||document.body.classList.contains('is-editing'))return;
 const u=new URL(a.href);if(!/^https?:$/.test(u.protocol)||a.getAttribute('href').startsWith('#')||u.hash&&pageOf(u)===pageOf(location))return;
 if(FRAMED||nowPlaying&&keepsMusic(u)){e.preventDefault();goTo(u.href)}
});
if(!FRAMED){
 let frame=null,wantY=0,shown=pageOf(location);
 const show=(url,y)=>{
  wantY=y;shown=pageOf(url);if(frame){frame.contentWindow.location.replace(url);return}
  frame=document.createElement('iframe');frame.className='page-frame';frame.allow='clipboard-write; web-share';frame.src=url;frame.onload=()=>{if(!frame.classList.contains('is-ready'))reveal()};document.body.append(frame)
 },reveal=()=>{frame.classList.add('is-ready');document.documentElement.classList.add('has-frame');if(!frame.contains(document.activeElement))frame.contentWindow.focus()};
 window.puzzleGo=url=>{history.replaceState({...history.state,y:frame?frame.contentWindow.scrollY:scrollY},'');history.pushState({},'',url);show(url,0)};
 window.puzzleReady=w=>{
  if(!frame||w!==frame.contentWindow)return;const at=w.location.href;
  if(at!==location.href)history.replaceState(history.state,'',at);shown=pageOf(at);document.title=frame.title=w.document.title;reveal();
  const y=wantY;wantY=0;if(y){w.scrollTo({top:y,behavior:'instant'});w.requestAnimationFrame(()=>w.scrollTo({top:y,behavior:'instant'}))}
 };
 addEventListener('popstate',e=>{if(pageOf(location)===shown)return;if(frame&&shared.now)show(location.href,e.state?.y||0);else location.reload()})
}
function openCheckout(){if(!cart.length)return;$('#checkout-form').hidden=false;$('#checkout-sent').hidden=true;$('#checkout-problem').hidden=true;$('#checkout-order').innerHTML=cart.map(i=>`<div class="checkout-order-row"><span>${escapeHtml((beats.find(b=>b.id===i.beatId)||i.beat).title)}<small>${escapeHtml(licenseName(i.license))}</small></span><b>${fmt(i.price)}</b></div>`).join('');$('#checkout-total').textContent=fmtTotal(cart.map(i=>i.price));$('#checkout-money').textContent=moneyNote(cart.map(i=>i.price));$('#checkout-modal').classList.add('open')}
/* The cart is sent as a request. It is saved for the Studio when the store has room for it, and always opens as an email too. */
async function sendRequest(e){
 e.preventDefault();const f=e.target,send=f.querySelector('.pay-button'),problem=$('#checkout-problem'),val=n=>f.elements[n].value.trim();if(send.disabled||!cart.length)return;
 const to=$('.site-footer a[href^="mailto:"]').getAttribute('href').slice(7),title=i=>(beats.find(b=>b.id===i.beatId)||i.beat).title,total=cart.reduce((s,i)=>s+i.price,0);
 const who=val('name'),text=[...cart.map(i=>`${title(i)} · ${licenseName(i.license)} · ${i.price} SEK`),`${tr('Total')}: ${total} SEK`,'',`${tr('Name')}: ${val('name')}`,`${tr('Email')}: ${val('email')}`,...(val('phone')?[`${tr('Phone')}: ${val('phone')}`]:[]),...(val('message')?['',val('message')]:[])].join('\n');
 problem.hidden=true;send.disabled=true;let saved=false;
 /* The store only knows beats. Plugins go along in the message, and an order with nothing but plugins is sent by email. */
 const plugs=cart.filter(i=>i.beat?.plugin),own=cart.filter(i=>!i.beat?.plugin);
 try{if(own.length){await cloudFetch('rpc/request_beats',{p_items:own.map(i=>({id:i.beatId,license:i.license})),p_name:val('name'),p_email:val('email'),p_phone:val('phone'),p_message:[plugs.length?`${tr('Also in this order')}: ${plugs.map(i=>`${title(i)}, ${i.price} SEK`).join('; ')}`:'',val('message')].filter(Boolean).join('\n\n').slice(0,1200)});saved=true}}
 catch(err){const why={too_many_requests:'You already have several requests waiting. Call or email us instead.',no_beats:'These beats are no longer in the store. Pick another one.'}[err.message];if(why){problem.textContent=tr(why);problem.hidden=false;send.disabled=false;return}}
 send.disabled=false;$('#checkout-sent h3').textContent=tr(saved?'Your request is in.':'Press send in your email app.');$('#checkout-note').textContent=saved?tr('Press send in your email app too, so we see it right away.'):tr('The request reaches us when you send the email.');
 $('#checkout-mail').textContent=to;$('#checkout-mail').href='mailto:'+to;$('#checkout-text').value=`${tr('To')}: ${to}\n\n${text}`;f.hidden=true;$('#checkout-sent').hidden=false;$('#checkout-sent').scrollIntoView({block:'nearest'});
 if(saved){cart=[];save('cart',cart);renderCart();f.reset()}
 location.href=`mailto:${to}?subject=${encodeURIComponent(`${plugs.length?'Order':'Beat request'} · ${who}`)}&body=${encodeURIComponent(text)}`
}
function switchPanel(name){activePanel=name;$$('.admin-nav').forEach(n=>n.classList.toggle('active',n.dataset.panel===name));renderAdmin(name)}
function renderAdmin(panel='overview'){const host=$('#admin-content');const titleMap={overview:['OVERVIEW','Good morning, producer.'],beats:['BEAT LIBRARY','Your beats, in rhythm.'],orders:['SALES & TAX','Keep track of every sale.'],news:['NEWS','Share what’s happening.'],covers:['COVER ART','Make the cover.'],artists:['ARTISTS','The people you work with.'],website:['WEBSITE','Edit your site.'],bookings:['BOOKINGS','Your studio time.'],chat:['CHAT','Talk to the team.'],appearance:['APPEARANCE','Your store, your style.']};$('#admin-breadcrumb').textContent=titleMap[panel][0];$('#admin-title').textContent=titleMap[panel][1];if(panel==='overview'){const total=orders.reduce((s,o)=>s+o.total,0),paid=orders.filter(o=>o.status==='Paid').reduce((s,o)=>s+o.total,0),unpaid=orders.length-paid;host.innerHTML=`<div class="admin-cards"><div class="metric-card"><div class="metric-top"><span>SALES · DEMO ORDERS</span><span><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg></span></div><div class="metric-value">${fmt(total)}</div><div class="metric-caption">All recorded orders</div></div><div class="metric-card"><div class="metric-top"><span>PAID ORDERS</span><span><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg></span></div><div class="metric-value">${orders.filter(o=>o.status==='Paid').length}</div><div class="metric-caption">Verified payments only</div></div><div class="metric-card"><div class="metric-top"><span>BEATS LIVE</span><span><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/></svg></span></div><div class="metric-value">${beats.filter(b=>b.status==='live').length}</div><div class="metric-caption">Visible in the library</div></div><div class="metric-card"><div class="metric-top"><span>UNPAID DEMO ORDERS</span><span><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v6"/><circle cx="12" cy="17" r=".8" fill="currentColor"/></svg></span></div><div class="metric-value">${unpaid}</div><div class="metric-caption">Test data · no payments are processed</div></div></div><div class="admin-grid"><section class="admin-card"><div class="admin-card-head"><h3>Sales over time</h3><small>ORDER TOTALS · DEMO</small></div><div class="revenue-chart">${renderRevenueChart()}</div><div class="chart-legend"><span>Last 6 months</span><span>${fmt(total)} total</span></div></section><section class="admin-card"><div class="admin-card-head"><h3>Recent orders</h3><button class="text-link" data-panel-jump="orders">All orders <svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></button></div><div class="orders-list">${orders.length?orders.slice(0,4).map(orderRow).join(''):'<div class="empty-state">Orders will appear here when recorded.</div>'}</div></section></div><div class="admin-grid"><section class="admin-card"><div class="admin-card-head"><h3>Before you start selling</h3><small>SELLER IN SWEDEN</small></div><div class="tax-note"><b>Before selling:</b> This store is a prototype. Before accepting payment, check whether your activity counts as a hobby or a business, and arrange payment processing, terms and bookkeeping.</div><div class="tax-note"><b>VAT status:</b> ${settings.taxMode}. Set the correct status and VAT treatment before real purchases. Under certain conditions, a VAT exemption may apply below SEK 120,000 in annual turnover. <a href="https://www.skatteverket.se/foretag/moms/momsregistrering/momsbefrielseforarsomsattningpahogst80000kronor.4.3152d9ac158968eb8fd1efe.html" target="_blank" rel="noreferrer">Swedish Tax Agency guide <svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg></a></div><button class="plain-button" data-panel-jump="orders">Open sales report <svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></button></section><section class="admin-card"><div class="admin-card-head"><h3>Quick actions</h3></div><div class="orders-list"><button class="plain-button" data-panel-jump="beats"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg> Add a beat</button><button class="plain-button" data-panel-jump="news"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg> Write a post</button><button class="plain-button" data-panel-jump="appearance"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/></svg> Customize appearance</button></div></section></div>`}
else if(panel==='orders'){const gross=orders.reduce((s,o)=>s+o.total,0),paid=orders.filter(o=>o.status==='Paid').reduce((s,o)=>s+o.total,0);host.innerHTML=`<div class="admin-section-head"><div><h3>Sales & tax records</h3><p>Review orders, export records and reconcile them with your payment provider.</p></div><button class="admin-action" id="export-csv"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/></svg> EXPORT CSV</button></div><div class="tax-note"><b>Swedish VAT information:</b> A VAT exemption may apply at annual turnover of up to SEK 120,000 if the conditions are met. The exemption ends with the sale that takes you over the threshold. Digital services to consumers in other EU countries may follow different VAT rules. Confirm your situation with the Swedish Tax Agency or an accountant before launch. <a href="https://www.skatteverket.se/foretag/moms/momsregistrering/momsbefrielseforarsomsattningpahogst80000kronor.4.3152d9ac158968eb8fd1efe.html" target="_blank" rel="noreferrer">Read more <svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg></a></div><div class="tax-dashboard-head"><select id="tax-mode"><option ${settings.taxMode==='Not VAT registered'?'selected':''}>Not VAT registered</option><option ${settings.taxMode==='VAT registered'?'selected':''}>VAT registered</option><option ${settings.taxMode==='Unsure — check'?'selected':''}>Unsure — check</option></select><select id="vat-rate"><option value="25" ${settings.vatRate===25?'selected':''}>25% standard</option><option value="6" ${settings.vatRate===6?'selected':''}>6% (check applicability)</option><option value="0" ${settings.vatRate===0?'selected':''}>0% / VAT exempt (check applicability)</option></select><button class="plain-button" id="save-tax">Save settings</button></div><div class="admin-cards"><div class="metric-card"><div class="metric-top">TOTAL ORDER VALUE</div><div class="metric-value">${fmt(gross)}</div><div class="metric-caption">including unpaid demo orders</div></div><div class="metric-card"><div class="metric-top">VERIFIED PAYMENTS</div><div class="metric-value">${fmt(paid)}</div><div class="metric-caption">confirmed orders</div></div><div class="metric-card"><div class="metric-top">VAT STATUS</div><div class="metric-value" style="font-size:17px">${settings.taxMode}</div><div class="metric-caption">set by the seller</div></div><div class="metric-card"><div class="metric-top">ESTIMATED VAT RESERVE</div><div class="metric-value">${fmt(settings.taxMode==='VAT registered'?paid*settings.vatRate/(100+settings.vatRate):0)}</div><div class="metric-caption">estimated on paid orders only · not tax advice</div></div></div><section class="admin-card" style="margin-top:15px"><div class="admin-card-head"><h3>Order register</h3><small>CUSTOMER DATA · LOCAL DEMO DATA</small></div><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>ORDER</th><th>DATE</th><th>CUSTOMER</th><th>PAYMENT</th><th>STATUS</th><th>AMOUNT</th></tr></thead><tbody>${orders.length?orders.map(o=>`<tr><td>${o.id}</td><td>${new Date(o.date).toLocaleDateString('en-GB')}</td><td>${o.email}</td><td>${o.method==='swish'?'Swish':'Card'}</td><td>${o.status}</td><td>${fmt(o.total)}</td></tr>`).join(''):'<tr><td colspan="6" class="empty-state">No orders yet.</td></tr>'}</tbody></table></div></section>`;$('#tax-mode').onchange=e=>{settings.taxMode=e.target.value};$('#vat-rate').onchange=e=>{settings.vatRate=Number(e.target.value)};$('#save-tax').onclick=()=>{settings.taxMode=$('#tax-mode').value;settings.vatRate=Number($('#vat-rate').value);save('settings',settings);renderAdmin('orders');showToast('VAT settings saved in this browser.')};$('#export-csv').onclick=exportOrders}
else if(panel==='news'){host.innerHTML=`<div class="admin-section-head"><div><h3>News</h3><p>Write updates with images, headings and styles.</p></div><button class="admin-action" id="new-post"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg> NEW POST</button></div><div class="admin-card admin-table-wrap"><table class="admin-table"><thead><tr><th>TITLE</th><th>DATE</th><th>CATEGORY</th><th>ACTIONS</th></tr></thead><tbody>${posts.map(p=>`<tr><td><b>${escapeHtml(p.title)}</b>${p.status==='draft'?' · Draft':''}</td><td>${escapeHtml(p.date)}</td><td>${escapeHtml(p.tag)}</td><td><button data-edit-post="${p.id}">Edit</button> <button data-delete-post="${p.id}">Remove</button></td></tr>`).join('')}</tbody></table></div><div id="old-posts"></div><div id="post-form-wrap"></div>`}
else if(panel==='appearance'){host.innerHTML=`<div class="admin-section-head"><div><h3>Appearance & store copy</h3><p>Edit the homepage headline and introduction. Changes are saved in your own version until you publish.</p></div></div><div class="appearance-grid"><div class="admin-card appearance-card"><div class="eyebrow">BRAND VOICE</div><label>Hero headline<input id="setting-headline" type="text" value="${escapeHtml(settings.headline)}" /></label><label style="display:block;margin-top:12px">Short introduction<input id="setting-copy" type="text" value="${escapeHtml(settings.heroCopy)}" /></label><button class="admin-action" id="save-appearance">SAVE APPEARANCE</button></div><div class="admin-card appearance-card"><div class="eyebrow">LIVE PREVIEW</div><div class="appearance-preview"><div>PUZZLE ENTERTAINMENT<br/><br/><b id="preview-headline">${escapeHtml(settings.headline)}</b><br/><br/><span id="preview-copy">${escapeHtml(settings.heroCopy)}</span></div></div></div></div>`;$('#setting-headline').oninput=e=>$('#preview-headline').textContent=e.target.value;$('#setting-copy').oninput=e=>$('#preview-copy').textContent=e.target.value;$('#save-appearance').onclick=()=>{settings.headline=$('#setting-headline').value.trim();settings.heroCopy=$('#setting-copy').value.trim();save('settings',settings);applySettings();saveSite('settings',{headline:settings.headline,heroCopy:settings.heroCopy}).then(()=>showToast('Saved in your own version. Publish when you are ready.'),()=>showToast('Could not save. Try again.'))}}
host.querySelectorAll('[data-panel-jump]').forEach(el=>el.onclick=()=>switchPanel(el.dataset.panelJump));if(panel==='website')host.innerHTML=`<div class="admin-section-head"><div><h3>Pages</h3><p>Pick a page and a language, click any text or image and change it. You can switch language while you edit. Save keeps both in your own version. Nobody else sees it until you press Publish. Shortcut on the site itself: hold Option, then click what you want to change, or drag the menu, the cards, the facts and the footer links to a new place.</p></div></div><div class="page-list">${[['index.html','Home'],['beats.html','Beats'],['plugins.html','Plugins'],['artists.html','Artists'],['news.html','News'],['about.html','About'],['book.html','Book'],['collab.html','Collab']].map(([u,n])=>`<div class="admin-card"><h3>${n}</h3><div><a href="${u}?edit&amp;lang=sv" aria-label="Edit ${n} in Swedish">Svenska</a><a href="${u}?edit&amp;lang=en" aria-label="Edit ${n} in English">English</a></div></div>`).join('')}</div>`;if(panel==='website')renderWords(host);if(panel==='bookings')renderBookingsPanel(host);if(panel==='chat')renderChat(host);if(panel==='orders')renderRequests(host);if(panel==='covers')renderCoverPanel(host);if(panel==='artists')renderArtistPanel(host);if(panel==='beats')renderBeatPanel(host);else window.stopClip?.();if(panel==='news')wirePostAdmin()}
function renderRevenueChart(){const now=new Date(),months=Array.from({length:6},(_,i)=>new Date(now.getFullYear(),now.getMonth()-5+i,1)),values=months.map(d=>orders.filter(o=>{const x=new Date(o.date);return x.getFullYear()===d.getFullYear()&&x.getMonth()===d.getMonth()&&o.status==='Paid'}).reduce((sum,o)=>sum+o.total,0)),max=Math.max(...values,1);return values.map((value,i)=>`<div class="chart-col"><div class="chart-bar" style="--v:${Math.max(3,Math.round(value/max*100))}%" title="${fmt(value)}"></div><span>${months[i].toLocaleDateString('en-GB',{month:'short'}).toUpperCase()}</span></div>`).join('')}
function orderRow(o){return `<div class="order-item"><div class="order-avatar">${o.email.slice(0,1).toUpperCase()}</div><div class="order-item-main"><b>${o.email}</b><small>${o.id} · ${new Date(o.date).toLocaleDateString('en-GB')}</small></div><span class="order-pill">${o.status}</span><strong>${fmt(o.total)}</strong></div>`}
function escapeHtml(text){return String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function wirePostAdmin(){
 const btn=$('#new-post');btn.onclick=()=>showPostForm();wireOldPosts();
 $$('[data-edit-post]').forEach(button=>button.onclick=()=>showPostForm(posts.find(p=>p.id===button.dataset.editPost)));
 $$('[data-delete-post]').forEach(button=>button.onclick=async()=>{if(!confirm('Remove this post for good?'))return;try{await removePost(button.dataset.deletePost);posts=posts.filter(p=>p.id!==button.dataset.deletePost);renderAdmin('news');showToast('Post removed.')}catch{showToast('Could not remove the post. Try again.')}});
}
function exportOrders(){const rows=[['Order ID','Date','Email','Payment','Status','Amount SEK','VAT status','VAT rate','Licenses'],...orders.map(o=>[o.id,new Date(o.date).toISOString(),o.email,o.method,o.status,o.total,o.taxMode,o.vatRate,o.items.map(i=>`${i.title} (${i.license})`).join('; ')] )],csv=rows.map(r=>r.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(';')).join('\n'),blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ryan-made-the-beat-orders.csv';a.click();URL.revokeObjectURL(a.href)}
function applySettings(){const lines=String(settings.headline).trim().split(/(?<=[.])\s+/);if($('#home-view h1'))$('#home-view h1').innerHTML=lines.map(l=>`<span>${escapeHtml(tr(l.replace(/[.,]$/,'')))}${/[.,]$/.test(l)?`<i>${l.slice(-1)}</i>`:''}</span>`).join('');if($('.hero-lede'))$('.hero-lede').textContent=tr(settings.heroCopy);window.applyEdits?.()}
/* What can be dragged to a new place: hold Option while signed in, or use the dots with ?edit. Saved as "order" in site_content.
   The last known order is used at once, so nothing moves on the next visit. */
const SORTS={nav:'.main-nav',cards:'.opp-grid',facts:'.hero-facts',foot:'.footer-links'};
for(const q of Object.values(SORTS))[...($(q)?.children||[])].forEach((el,i)=>{el.dataset.sort=el.dataset.nav||el.getAttribute('href')||String(i)});
const sortKids=group=>[...group.children].filter(el=>el.dataset.sort);
const firstOrder=Object.fromEntries(Object.entries(SORTS).filter(([,q])=>$(q)).map(([n,q])=>[n,sortKids($(q)).map(el=>el.dataset.sort)]));
function orderGroups(all){
 for(const [name,q] of Object.entries(SORTS)){
  const group=$(q),order=all?.[name];if(!group||!Array.isArray(order))continue;
  const now=sortKids(group),place=el=>order.indexOf(el.dataset.sort),next=now.filter(el=>place(el)>=0).sort((a,b)=>place(a)-place(b));
  /* Something new, that was not there when the order was saved, goes right after the one it follows in the page. */
  for(const id of firstOrder[name]){const el=now.find(x=>x.dataset.sort===id);if(!el||next.includes(el))continue;const before=firstOrder[name][firstOrder[name].indexOf(id)-1];next.splice(next.findIndex(x=>x.dataset.sort===before)+1,0,el)}
  if(next.some((el,i)=>el!==now[i]))group.append(...next)
 }
}
orderGroups(load('site',{}).order);
/* The menu covers the whole window. What lies behind it cannot be reached while it is open. */
const menuOpen=()=>$('.main-nav').classList.contains('open');
function openMenu(on){$('.main-nav').classList.toggle('open',on);const b=$('.mobile-menu');b.setAttribute('aria-expanded',String(on));b.setAttribute('aria-label',tr(on?'Close menu':'Open menu'));$$('main,.site-footer').forEach(x=>x.inert=on)}
function bindEvents(){document.addEventListener('click',e=>{const play=e.target.closest('[data-play]');if(play){openPlayer(play.dataset.play)}const plug=e.target.closest('[data-plugin-buy]');if(plug)pressPlugin(plug.dataset.pluginBuy,e);const sound=e.target.closest('[data-sound]');if(sound)pressSound(sound);const buy=e.target.closest('[data-buy]');if(buy)pressBuy(buy,e);const remove=e.target.closest('[data-remove]');if(remove){cart.splice(Number(remove.dataset.remove),1);save('cart',cart);renderCart()}});$('.search-toggle').onclick=focusSearch;$('.cart-trigger').onclick=$('#cart-float').onclick=()=>$('#cart-drawer').classList.add('open');new IntersectionObserver(([e])=>$('#cart-float').classList.toggle('is-on',!e.isIntersecting)).observe($('.topbar'));$('.close-drawer').onclick=()=>$('#cart-drawer').classList.remove('open');$('#cart-drawer').onclick=e=>{if(e.target.id==='cart-drawer')e.currentTarget.classList.remove('open')};$('.modal-close').onclick=()=>$('#checkout-modal').classList.remove('open');$('#checkout-start').onclick=openCheckout;$('#checkout-form').onsubmit=sendRequest;$('#checkout-copy').onclick=async()=>{try{await navigator.clipboard.writeText($('#checkout-text').value);showToast(tr('Copied.'))}catch{$('#checkout-text').select()}};bindPlayer();if($('#beat-search'))$('#beat-search').oninput=applyBeatFilters;if($('#sort-beats'))$('#sort-beats').onchange=e=>{const v=e.target.value;v.startsWith('genre:')?pickGenre(v.slice(6)):applyBeatFilters()};if($('#genre-filters'))$('#genre-filters').onclick=e=>{const b=e.target.closest('[data-genre]');if(b)pickGenre(b.dataset.genre)};$$('[data-panel]').forEach(b=>b.onclick=()=>switchPanel(b.dataset.panel));$('.mobile-menu').onclick=()=>openMenu(!menuOpen());addEventListener('pagehide',()=>openMenu(false));if($('#newsletter-form'))$('#newsletter-form').onsubmit=e=>{e.preventDefault();showToast(tr('Email signup is a demo. Connect an email service before launch.'));e.target.reset()};document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();focusSearch()}if(e.key==='Escape'){$$('.drawer-overlay,.modal-overlay').forEach(x=>x.classList.remove('open'));if(menuOpen()){openMenu(false);$('.mobile-menu').focus()}}})}
/* Redraw script-made content in the new language; the music and forms are left alone. */
document.addEventListener('langchange',()=>{fillCurrencyMenus();renderBeats();renderArtists();renderJournal();renderCart();applySettings();setPlaying(isToggleOn());if(nowPlaying)showTrack(nowPlaying);openMenu(menuOpen())});
/* A strip at the top for the people who run the site: whose version is on the screen, and the button that makes it public. */
function drawVersion(){
 $('.version-bar')?.remove();if(!mineReady||document.body.classList.contains('is-editing')||new URLSearchParams(location.search).has('edit'))return;
 const pub=seesPublic(),n=Object.keys(mine).length;if(!pub&&!n)return;
 document.body.insertAdjacentHTML('afterbegin',`<div class="version-bar" role="region" aria-label="${tr('Your version')}"><span>${tr(pub?'You see the public site, like your visitors.':'You see your own version. Visitors do not see your changes yet.')}</span><div>${pub?`<button data-version="own">${tr('Show my version')}</button>`:`${PAGE==='admin'||PAGE==='studio'?'':`<button data-version="public">${tr('Show the public site')}</button>`}<button data-version="drop">${tr('Remove my changes')}</button><button data-version="publish" class="is-main">${tr('Publish')}</button>`}</div></div>`);
 $('.version-bar').onclick=async e=>{const b=e.target.closest('[data-version]'),v=b?.dataset.version;if(!v)return;
  if(v==='own'||v==='public'){if(v==='own')sessionStorage.removeItem(VIEW);else sessionStorage.setItem(VIEW,'public');location.reload();return}
  if(v==='drop'&&!confirm(tr('Remove all your unpublished changes? The public site stays as it is.')))return;b.disabled=true;
  try{if(v==='drop')await dropMine();else if(!await publishMine(c=>confirm(tr(c?'Someone else has published changes to the same texts since you started. If you go on, your version is used for those. Publish?':'Publish your changes? All visitors will see them.')))){drawVersion();return}
   sessionStorage.setItem('ryanbeats-note',v==='drop'?'Your changes are removed.':'Published. Visitors see it now.');location.reload()}
  catch(err){console.error(err);showToast(tr('That did not work. Your changes are still saved, try again.'));drawVersion()}};
}
/* The mail starts with a subject and a few questions, in the visitor's language. */
document.addEventListener('click',e=>{const a=e.target.closest('[data-collab-mail]');if(a&&!document.body.classList.contains('is-editing'))a.href=a.href.split('?')[0]+'?subject='+encodeURIComponent(tr('Collaboration with Puzzle Entertainment'))+'&body='+encodeURIComponent(tr('Who I am:')+'\n\n'+tr('What I do:')+'\n\n'+tr('What I would like to make:')+'\n\n'+tr('Link:')+' ')},true);
/* Draws everything from what is in memory right now. */
function drawAll(){if(siteData.settings)settings={...settings,...siteData.settings};setWords(siteData.words);orderGroups(siteData.order);renderBeats();renderArtists();renderJournal();renderCart();applySettings();fillCurrencyMenus();document.documentElement.classList.remove('is-waiting')}
/* What this browser saw last time is shown at once. The newest comes right after, and the page is only drawn again if something is different. */
function useKept(){
 if(EDITING||PAGE==='studio'||PAGE==='admin'||load('site-for','')!==siteFor())return false;
 const kept=load('beats-live',[]),id=new URLSearchParams(location.search).get('b');if(!kept.length||id&&!kept.some(b=>b.id===id))return false;
 beats=kept;posts=load('news',[]);siteData=load('site',{});const rate=load('rate-'+wantedCurrency(),null);if(rate?.rate>0)Object.assign(money,{code:wantedCurrency(),rate:rate.rate});
 return true
}
async function init(){
 migrateLegacyCopy();steadyLayout();
 const state=()=>JSON.stringify([beats,posts,siteData,money]),kept=useKept(),before=kept&&state();if(kept){drawAll();bindEvents()}
 await Promise.all([loadBeats(),loadSite(),loadPosts(),loadCurrency()]);
 if(!kept){drawAll();bindEvents()}else if(state()!==before){drawAll();if(nowPlaying)showTrack(nowPlaying)}else if(mineReady)renderArtists()
 drawVersion();const note=sessionStorage.getItem('ryanbeats-note');if(note){sessionStorage.removeItem('ryanbeats-note');showToast(tr(note))}document.fonts.ready.then(steadyLayout);const params=new URLSearchParams(location.search);if($('#admin-view'))startStudio(params.get('panel')||'overview');if(params.get('focus')==='search')setTimeout(()=>$('#beat-search')?.focus(),50)
}
/* Hover effects rest while the page moves, and the ticker stops when nobody sees it. */
function initFlow(){
 let rest;addEventListener('scroll',()=>{if(rest)clearTimeout(rest);else document.documentElement.classList.add('is-scrolling');rest=setTimeout(()=>{rest=0;document.documentElement.classList.remove('is-scrolling')},110)},{passive:true});
 const seen=new IntersectionObserver(l=>l.forEach(e=>e.target.classList.toggle('is-away',!e.isIntersecting)));$$('.ticker,.hero-disc,.manifesto').forEach(e=>seen.observe(e))
}
initFlow();
init();
if($('.hero-disc'))setTimeout(heroDisc,900);
