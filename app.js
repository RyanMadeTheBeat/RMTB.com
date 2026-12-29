
const load=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('ryanbeats-'+key))??fallback}catch{return fallback}};
const save=(key,value)=>localStorage.setItem('ryanbeats-'+key,JSON.stringify(value));
const openMediaDb=()=>new Promise((resolve,reject)=>{const req=indexedDB.open('ryan-made-the-beat-media',1);req.onupgradeneeded=()=>req.result.createObjectStore('media');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
const mediaUrlCache=new Map();
/* Uploads go to Supabase. Keys that start with "media-" are older files that only exist in this browser. */
const storePostMedia=file=>uploadMedia(file);
async function moveLocalMedia(key){if(!String(key).startsWith('media-'))return key;const url=await getPostMediaUrl(key);return url?uploadMedia(await (await fetch(url)).blob()):''}
async function getPostMediaUrl(key){key=String(key||'');if(key.startsWith(MEDIA_BASE))return key;if(!key.startsWith('media-'))return '';if(mediaUrlCache.has(key))return mediaUrlCache.get(key);const db=await openMediaDb();return new Promise((resolve,reject)=>{const req=db.transaction('media','readonly').objectStore('media').get(key);req.onsuccess=()=>{db.close();if(!req.result){resolve('');return}const url=URL.createObjectURL(req.result);mediaUrlCache.set(key,url);resolve(url)};req.onerror=()=>{db.close();reject(req.error)}})}

let onTheWay=0,beats=[],posts=[],orders=load('orders',[]),cart=load('cart',[]),settings=load('settings',{headline:'Music producer, Guitarist, Songwriter.',heroCopy:'I’m Ryan. I produce beats and full songs for artists ready to show who they really are.',accent:'#4169ff',taxMode:'Not VAT registered',vatRate:25,ownerName:'Ryan Made The Beat'}),toastTimer=null,activePanel='overview';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
function migrateLegacyCopy(){
 const oldCopy='Instrumentaler för artister. Lyssna på previews, jämför licenser och hitta rätt grund för din nästa låt.';
 if([oldCopy,'I’m Ryan. I make trap, hip-hop and pop beats with room left for your voice. Press play, pick one, make it yours.'].includes(settings.heroCopy))settings.heroCopy='I’m Ryan. I produce beats and full songs for artists ready to show who they really are.';
 if(['RYAN MADE THE BEAT.','Music producer. Guitarist. Beatmaker.'].includes(settings.headline))settings.headline='Music producer, Guitarist, Songwriter.';
 const taxMap={'Ej momsregistrerad':'Not VAT registered','Momsregistrerad':'VAT registered','Osäker – kontrollera':'Unsure — check'};
 if(taxMap[settings.taxMode])settings.taxMode=taxMap[settings.taxMode];
 orders=orders.map(o=>({...o,status:o.status==='Betald'?'Paid':o.status==='Obejald · demo'?'Unpaid · demo':o.status,taxMode:taxMap[o.taxMode]||o.taxMode}));
 save('settings',settings);save('orders',orders);
}
function showToast(message){const t=$('#toast');t.textContent=message;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2800)}
const PAGE=document.body.dataset.page||'home',PAGE_URLS={home:'index.html',library:'beats.html',news:'news.html',about:'about.html',book:'book.html',admin:'studio.html'};
function focusSearch(){if(PAGE==='library'){$('#beat-search')?.focus()}else{location.href='beats.html?focus=search'}}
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
 const n=stampNumber(b),ink=stampInk(n),shape=STAMP_SHAPES[n%6](b.title,beatFacts(b),ink,small?'#1b1d24':'#14161c','RYAN MADE THE BEAT');
 return `<svg class="stamp${small?' is-small':''}" viewBox="-150 -133 300 266" aria-hidden="true"><g transform="rotate(${STAMP_TILT[n%5]})">${shape}</g></svg>`
}
/* The stamp on the home page is made from the headline, one row for each part, so it follows the language and every edit. The headline itself stays in the page for Google and screen readers. */
function heroStamp(){
 const h1=$('#home-view h1'),host=$('#hero-stamp');if(!h1||!host)return;
 if(host.dataset.on)return;host.dataset.on=1;const draw=()=>{
  const rows=h1.textContent.split(/[.,]\s*/).map(x=>x.trim().toUpperCase()).filter(Boolean).slice(0,4),n=rows.length,step=n>3?42:50,ink='#dd4a3e';
  const fit=rows.map((row,i)=>{const y=(i-(n-1)/2)*step,half=Math.sqrt(Math.max(0,99*99-(Math.abs(y)+step*.36)**2));return {row,y,size:Math.min(n===1?70:step*.98,half*2/letters(row))}});
  const arc=(id,r,below,size,gap,text)=>`<path id="${id}" d="M${-r},0A${r},${r} 0 0 ${below?0:1} ${r},0" fill="none"/><text font-size="${size}" letter-spacing="${gap}"><textPath href="#${id}" startOffset="50%">${text}</textPath></text>`;
  host.innerHTML=`<svg viewBox="-160 -160 320 320" fill="${ink}"><g transform="rotate(-9)"><circle r="154" fill="none" stroke="${ink}" stroke-width="5"/><circle r="107" fill="none" stroke="${ink}" stroke-width="2.5"/>${arc('hero-arc-top',119,false,27,3.2,'RYAN MADE THE BEAT')}${arc('hero-arc-low',138,true,24,4.5,'KUNGÄLV · '+(LANG==='sv'?'SVERIGE':'SWEDEN'))}${fit.map(f=>`<text y="${(f.y+f.size*.35).toFixed(1)}" font-size="${f.size.toFixed(1)}">${escapeHtml(f.row)}</text>`).join('')}${fit.slice(1).map(f=>{const y=f.y-step/2,w=Math.sqrt(99*99-y*y)*.88;return `<path d="M${-w.toFixed(0)} ${y}H${w.toFixed(0)}" stroke="${ink}" stroke-width="2"/>`}).join('')}</g></svg>`
 };
 draw();new MutationObserver(draw).observe(h1,{childList:true,subtree:true,characterData:true})
}
const coverAttrs=(b,extra='')=>`class="${extra} cover-art${ownCover(b)?' custom-cover':''}" style="${ownCover(b)?`background-image:url('${b.cover}')!important`:''}"`;
const coverInside=(b,small)=>ownCover(b)?'':stampMarkup(b,small);
/* Google and the lock screen need a picture file, so they get the logo picture. */
const coverFile=b=>ownCover(b)?b.cover:'assets/covers/default-cover.jpg?v=2';
const beatFacts=b=>`${b.bpm} BPM${b.key?` · ${escapeHtml(b.key)}`:''}`;
/* Every beat has its own page, to link to from a video or a post. */
const beatLink=b=>'beat.html?b='+encodeURIComponent(b.id);
function renderBeatPage(){
 const host=$('#beat-page');if(!host)return;
 const id=new URLSearchParams(location.search).get('b'),b=beats.find(x=>x.id===id),more=$('#beat-more'),others=beats.filter(x=>x!==b);
 const back=`<a class="beat-back" href="beats.html">← ${tr('All beats')}</a>`;
 if(!b)host.innerHTML=`<div class="beat-gone">${back}<h1>${tr('This beat is not in the store.')}</h1></div>`;
 else host.innerHTML=`<div class="beat-cover cover" style="--ink-colour:${stampInk(stampNumber(b))}"><div ${coverAttrs(b)}>${coverInside(b)}</div><div class="cover-wave" aria-hidden="true"></div>${b.audioUrl?`<button class="cover-play" data-play="${b.id}" aria-label="${escapeHtml(tr('Play preview of {title}',{title:b.title}))}">${ICON_PLAY}</button>`:''}</div><div class="beat-info">${back}<h1>${escapeHtml(b.title)}</h1><p class="beat-facts">${[escapeHtml(tr(b.genre)),beatFacts(b),b.mood&&escapeHtml(b.mood)].filter(Boolean).join(' · ')}</p>${buyMarkup(b)}<button type="button" class="plain-button beat-share">${tr('Share this beat')}</button></div>`;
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
 const facts={title:b.title,genre:tr(b.genre),bpm:b.bpm},title=`${b.title} | ${tr('{genre} beat, {bpm} BPM',facts)} | Ryan Made The Beat`,text=tr('Listen to {title}, a {genre} beat at {bpm} BPM by Ryan Made The Beat.',facts);
 document.title=title;set('meta[name=description]',text);set('meta[property="og:title"]',title);set('meta[property="og:description"]',text);
 const site=$('meta[property="og:url"]').content.replace(/[^/]*$/,''),url=site+beatLink(b);let data=$('#beat-data');if(!data){data=document.createElement('script');data.id='beat-data';data.type='application/ld+json';document.head.append(data)}
 const recording={'@type':'MusicRecording','@id':url,url,name:b.title,genre:b.genre,byArtist:{'@id':site+'#ryan','@type':'Person',name:'Ryan Made The Beat'},image:new URL(coverFile(b),site).href};
 if(b.audioUrl)recording.audio={'@type':'AudioObject',contentUrl:new URL(b.audioUrl,site).href,encodingFormat:'audio/mpeg'};
 data.textContent=JSON.stringify({'@context':'https://schema.org','@graph':[recording,{'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:tr('Beats'),item:site+'beats.html'},{'@type':'ListItem',position:2,name:b.title,item:url}]}]})
}
/* One beat is one row in the playlist: play, stamp, name, sound wave, price. */
function cardMarkup(b){
 const name=escapeHtml(b.title),label=escapeHtml(tr('Play preview of {title}',{title:b.title}));
 return `<article class="track-card" data-track="${b.id}" style="--ink-colour:${stampInk(stampNumber(b))}">${b.audioUrl?`<button class="cover-play" data-play="${b.id}" aria-label="${label}">${ICON_PLAY}</button>`:'<span class="no-play"></span>'}<div class="cover"${b.audioUrl?` data-play="${b.id}"`:''}><div ${coverAttrs(b)}>${coverInside(b,true)}</div></div><div class="track-name"><h3><a href="${beatLink(b)}">${name}</a></h3><p>${escapeHtml(tr(b.genre))} · ${beatFacts(b)}${b.label?`<span class="track-tag">${escapeHtml(tr(b.label))}</span>`:''}</p></div><div class="cover-wave" aria-hidden="true"></div>${buyMarkup(b)}</article>`
}
function renderBeats(){renderBeatPage();const featured=beats.filter(b=>b.featured).slice(0,4);if($('#featured-grid'))$('#featured-grid').innerHTML=featured.map(cardMarkup).join('');const genres=['All',...new Set(beats.map(b=>b.genre))],picked=$('.filter-pill.active')?.dataset.genre||'All';if($('#genre-filters'))$('#genre-filters').innerHTML=genres.map(g=>`<button class="filter-pill ${g===picked?'active':''}" data-genre="${escapeHtml(g)}">${escapeHtml(tr(g))}</button>`).join('');if($('#beat-total-count'))$('#beat-total-count').textContent=beats.length;$$('[data-beat-count]').forEach(x=>x.textContent=beats.length);applyBeatFilters();const pill=$('#listen-pill'),first=beats.find(b=>b.featured&&b.audioUrl)||beats.find(b=>b.audioUrl);if(pill&&first){pill.dataset.play=first.id;pill.setAttribute('aria-label',tr('Listen to {title}',{title:first.title}));pill.hidden=false}}
function applyBeatFilters(){if(!$('#beat-grid')){setPlaying(isToggleOn());return}const query=($('#beat-search')?.value||'').trim().toLowerCase(),genre=$('.filter-pill.active')?.dataset.genre||'All',sort=$('#sort-beats')?.value||'featured';let filtered=beats.filter(b=>(genre==='All'||b.genre===genre)&&`${b.title} ${b.genre} ${b.mood} ${b.key}`.toLowerCase().includes(query));if(sort==='newest')filtered=[...filtered].sort((a,b)=>String(b.created).localeCompare(String(a.created)));if(sort==='price-low')filtered=[...filtered].sort((a,b)=>a.price-b.price);$('#beat-grid').innerHTML=filtered.length?filtered.map(cardMarkup).join(''):`<div class="empty-state">${tr('No beats match your search yet.')}</div>`;$('#beat-visible-count').textContent=filtered.length;setPlaying(isToggleOn())}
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
async function renderJournal(){
 const file=async m=>{const src=await getPostMediaUrl(m.key);if(!src)return '';const s=escapeHtml(src),alt=escapeHtml(m.name||'');return m.type==='image'?`<img src="${s}" alt="${alt}" loading="lazy"/>`:m.type==='video'?`<video src="${s}" controls preload="none" aria-label="${alt}"></video>`:`<audio src="${s}" controls preload="none" aria-label="${alt}"></audio>`};
 const card=async p=>{const cover=p.cover?await getPostMediaUrl(p.cover):'',media=(await Promise.all((p.media||[]).map(file))).join(''),body=postBodyHtml(p);return `<article class="journal-card"><div class="journal-image ${cover?'has-cover':escapeHtml(p.image||'journal-1')}">${cover?`<img src="${escapeHtml(cover)}" alt=""/>`:''}<span>${escapeHtml(tr(p.tag||'NEWS'))}</span></div><span class="journal-date">${escapeHtml(p.date||'')}</span><h3>${both(p.title||'')}</h3><p>${both(p.excerpt||'')}</p>${body?`<details class="journal-story"><summary>${tr('Read the full story')}</summary><div class="post-body" data-style="${escapeHtml(p.style||'clean')}">${body}</div></details>`:''}${media?`<div class="journal-media">${media}</div>`:''}</article>`};
 const live=posts.filter(p=>p.status!=='draft');
 for(const [host,list] of [[$('#home-journal'),live.slice(0,3)],[$('#journal-grid'),live]])if(host){host.innerHTML=(await Promise.all(list.map(card))).join('');await hydrateMedia(host)}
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
function renderBoard(landed=cart.length-onTheWay){
 if(!$('#scoreboard'))return;score('beats',twoDigits(beats.length));score('cart',twoDigits(Math.max(0,landed)));
 score('clock',fmtTime(Math.ceil(nowPlaying?trackLength()-player.currentTime:30)))
}
function renderCart(){const count=cart.length,landed=Math.max(0,count-onTheWay);$('#cart-count').textContent=landed;$('#cart-float b').textContent=landed;renderBoard(landed);$('#cart-float').classList.toggle('has-beats',count>0);$$('[data-buy]').forEach(x=>x.classList.toggle('in-cart',cart.some(c=>c.beatId===x.dataset.buy&&c.license===(x.dataset.kind==='0'?'Commercial':'Exclusive'))));$('#drawer-count').textContent=`(${count})`;$('#cart-empty').style.display=count?'none':'grid';$('#cart-summary').style.display=count?'block':'none';$('#cart-items').innerHTML=cart.map((item,i)=>{const b=beats.find(x=>x.id===item.beatId)||item.beat;return `<div class="cart-row"><div ${coverAttrs(b,'cart-thumb')}>${coverInside(b,true)}</div><div class="cart-row-main"><b>${escapeHtml(b.title)}</b><small>${licenseInfo(item.license)}</small><div class="cart-row-bottom"><span>${fmt(item.price)}</span><button data-remove="${i}">${tr('Remove')}</button></div></div></div>`}).join('');const prices=cart.map(i=>i.price);$('#cart-subtotal').textContent=fmtTotal(prices);$('#cart-money').textContent=moneyNote(prices)}
/* New currency or new rate: draw every price again. */
function redrawPrices(){renderBeats();renderCart();fillCurrencyMenus();if(nowPlaying)showTrack(nowPlaying);if($('#checkout-modal').classList.contains('open'))openCheckout()}
/* A falling star: it shoots from the pointer to the cart in a straight line and drops a few sparks. Only transform and opacity move.
   Press as fast as you like: all stars share one shade and one glow, so nothing flashes. */
const sky={flying:0,shade:null,glow:null,rest:0};
const cartSpot=()=>{const r=$('.cart-trigger').getBoundingClientRect(),float=$('#cart-float');if(r.bottom>8&&r.width)return {x:r.left+Math.min(r.width/2,14),y:r.top+r.height/2};float.classList.add('is-on');const f=float.getBoundingClientRect();return {x:f.left+f.width/2,y:f.top+f.height/2}};
function skyLayer(name){let e=sky[name];if(!e){e=sky[name]=document.createElement('div');e.className='fly-'+name;e.setAttribute('aria-hidden','true');document.body.append(e);void e.offsetWidth}return e}
/* Most purchases are a falling star. Now and then, about every fourth, the purchase is a bolt of lightning instead: from the press straight into the cart. Never two close together, so it can't flicker. */
const lightning={last:-1e4,quiet:0};
function boltsNow(){
 const now=performance.now();if(now-lightning.last<1500)return false;
 if(lightning.quiet<4&&Math.random()>.24){lightning.quiet++;return false}
 lightning.quiet=0;lightning.last=now;return true
}
/* Drawn like the strike on the language buttons: the same few sharp corners, laid out from the press to the cart. Mirrored and nudged by chance, so no two are alike. */
const BOLT=[[55,0],[50,11],[53.5,19],[47,33],[52,42],[45.5,57],[50,66],[44,83],[47.5,100]],TWIGS=[[[47,33],[40,42],[42,49],[34,60],[35.5,66],[30,74]],[[52,42],[59,51],[57,57],[65,69],[64,75],[69,84]],[[50,11],[43,18],[44,23],[38,30]],[[45.5,57],[39,69],[40.5,75],[36,85]]];
function boltLines(from,to){
 const dx=to.x-from.x,dy=to.y-from.y,way=Math.hypot(dx,dy)||1,flip=Math.random()<.5?-1:1,wide=(1.1+Math.random()*.5)*flip/100,moved=new Map();
 const point=([x,y])=>{const id=x+' '+y;if(!moved.has(id)){const end=y===0||y===100,t=(y+(end?0:Math.random()*4-2))/100,side=(x-55+y*.075)*wide*(end?0:.75+Math.random()*.5);moved.set(id,[from.x+dx*t-dy*side,from.y+dy*t+dx*side])}return moved.get(id)};
 const skip=Math.floor(Math.random()*6);return [BOLT,...TWIGS.filter((_,n)=>n!==skip)].map(l=>'M'+l.map(q=>point(q).map(v=>v.toFixed(1)).join(' ')).join('L'))
}
async function strike(from,to){
 const HIT=140,lines=boltLines(from,to),draw=cls=>`<g class="${cls}">${lines.map((l,i)=>`<path${i?' class="twig"':''} pathLength="1" d="${l}"/>`).join('')}</g>`;
 const e=document.createElement('div');e.className='fly-bolt';e.setAttribute('aria-hidden','true');
 e.innerHTML=`<i class="press" style="left:${from.x}px;top:${from.y}px"></i><svg width="100%" height="100%"><g class="b-glow">${`<path d="${lines[0]}"/>`.repeat(6)}</g>${draw('b-halo')}${draw('b-core')}</svg><i class="hit" style="left:${to.x}px;top:${to.y}px"></i><u style="left:${to.x}px;top:${to.y}px"></u>${'<span class="fly-spark"></span>'.repeat(16)}`;
 clearTimeout(sky.rest);sky.flying++;skyLayer('shade').classList.add('is-on');document.body.append(e);
 const late={delay:HIT,fill:'both'};
 e.querySelector('.b-glow').animate([{opacity:0},{opacity:1}],{duration:HIT,easing:'ease-in',fill:'both'});
 for(const p of e.querySelectorAll('[pathLength]')){const branch=p.classList.contains('twig');p.animate([{strokeDashoffset:1.03},{strokeDashoffset:0}],{duration:branch?130:HIT,delay:branch?105:0,easing:'ease-in',fill:'both'})}
 e.querySelector('.press').animate([{opacity:0,transform:'scale(.3)'},{opacity:1,transform:'none'}],{duration:90,easing:'ease-out',fill:'both'});
 e.querySelector('.hit').animate([{opacity:0,transform:'scale(.25)'},{opacity:1,transform:'none'}],{...late,duration:110,easing:'ease-out'});
 e.querySelector('u').animate([{opacity:0,transform:'scale(.1)'},{opacity:1,transform:'scale(.3)',offset:.12},{opacity:0,transform:'none'}],{...late,duration:620,easing:'cubic-bezier(.1,.7,.3,1)'});
 e.querySelectorAll('.fly-spark').forEach((p,k)=>{const w=k/16*Math.PI*2+Math.random()*.5,l=70+Math.random()*130,at=(r,drop,z)=>`translate(${to.x+Math.cos(w)*r}px,${to.y+Math.sin(w)*r+drop}px) scale(${z})`;p.animate([{transform:at(0,0,1.3),opacity:0},{transform:at(l*.6,4,1.1),opacity:1,offset:.25},{transform:at(l,50,.1),opacity:0}],{...late,duration:620+Math.random()*220,easing:'cubic-bezier(.1,.6,.4,1)'})});
 e.animate([{opacity:1},{opacity:1,offset:.38},{opacity:0}],{duration:980,easing:'linear',fill:'both'}).finished.finally(()=>e.remove());
 await new Promise(r=>setTimeout(r,HIT));
 const box=$('#cart-float.is-on')||$('.cart-trigger'),side=Math.sign(to.x-from.x)||1;
 box.animate([{transform:'none'},{transform:`translate(${side*9}px,${to.y<from.y?-7:7}px) scale(1.16)`,offset:.16},{transform:`translate(${side*-4}px,3px) scale(1.04)`,offset:.45},{transform:'none'}],{duration:520,easing:'ease-out'});
 setTimeout(()=>{sky.flying--;if(!sky.flying)sky.shade.classList.remove('is-on')},260);
 return true
}
async function flyToCart(from){
 if(!from||!document.body.animate||document.hidden||sky.flying>=14||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 if(boltsNow())return strike(from,cartSpot());
 const to=cartSpot(),x0=from.x,y0=from.y,dx=to.x-x0,dy=to.y-y0,way=Math.hypot(dx,dy)||1,turn=Math.atan2(dy,dx),time=Math.round(Math.min(620,Math.max(400,280+way*.3))),all=[];
 const add=(cls,parent)=>{const e=document.createElement('div');e.className=cls;e.setAttribute('aria-hidden','true');(parent||document.body).append(e);if(!parent)all.push(e);return e};
 const opt={duration:time,fill:'both'},fade=[{opacity:.5},{opacity:1,offset:.08},{opacity:1,offset:.9},{opacity:0}];
 clearTimeout(sky.rest);sky.flying++;skyLayer('shade').classList.add('is-on');
 const path=add('fly-path');path.animate([{transform:`translate(${x0}px,${y0}px)`},{transform:`translate(${to.x}px,${to.y}px)`}],{...opt,easing:'cubic-bezier(.5,.05,.55,.95)'});
 if(sky.flying===1)add('fly-halo',path).animate(fade,opt);
 const tail=add('fly-tail',path),length=Math.min(460,way*.7);tail.style.width=length+'px';tail.style.left=-length+'px';
 tail.animate([{transform:`rotate(${turn}rad) scaleX(0)`,opacity:.6},{transform:`rotate(${turn}rad) scaleX(1)`,opacity:1,offset:.5},{transform:`rotate(${turn}rad) scaleX(.75)`,opacity:1,offset:.85},{transform:`rotate(${turn}rad) scaleX(.1)`,opacity:0}],opt);
 add('fly-light',path).animate(fade,opt);
 // Sparks come loose along the way, drift down and go out
 const sparks=sky.flying>2?4:12;
 for(let k=1;k<=sparks;k++){
  const at=k/(sparks+1),side=(k%2?1:-1)*(3+k*5%9),x=x0+dx*at-Math.sin(turn)*side,y=y0+dy*at+Math.cos(turn)*side,size=.5+(k*7%5)*.14;
  add('fly-spark').animate([{transform:`translate(${x}px,${y}px) scale(${size})`,opacity:0},{transform:`translate(${x+dx/way*8}px,${y+4}px) scale(${size})`,opacity:.95,offset:.15},{transform:`translate(${x+dx/way*22}px,${y+30+k*11%26}px) scale(.1)`,opacity:0}],{duration:560+k*37%180,delay:time*(.14+at*.72),easing:'ease-out',fill:'both'});
 }
 setTimeout(()=>all.forEach(e=>e.remove()),time+850);
 await new Promise(r=>setTimeout(r,time));
 const glow=skyLayer('glow');glow.style.left=to.x+'px';glow.style.top=to.y+'px';glow.classList.add('is-on');
 sky.flying--;if(!sky.flying){sky.shade.classList.remove('is-on');sky.rest=setTimeout(()=>glow.classList.remove('is-on'),260)}
}
/* Names and texts in the buy block are the same on every beat. Changed with ?edit, saved as "licenses" in site_content. */
const LICENSE_TEXT={head:'Add to cart',commercialName:'Commercial',commercialShort:'WAV + MP3',exclusiveName:'Exclusive',exclusiveShort:'Stems · yours alone'},EXCLUSIVE_EXTRA=2750;
const licenseData=()=>window.licenseDraft||siteData.licenses||{};
function licenseText(k){const own=licenseData()[k]?.[LANG];return own==null||!own&&!k.endsWith('Short')?tr(LICENSE_TEXT[k]):own}
const licenseName=n=>n==='Commercial'||n==='Exclusive'?licenseText(n.toLowerCase()+'Name'):tr(n);
const licenseInfo=n=>[licenseName(n),n==='Commercial'||n==='Exclusive'?licenseText(n.toLowerCase()+'Short'):''].filter(Boolean).map(escapeHtml).join(' · ');
const licensesFor=b=>[{name:'Commercial',price:b.price},{name:'Exclusive',price:b.price+(licenseData().extra??EXCLUSIVE_EXTRA)}];
/* One rectangle, two halves: a press puts the beat straight in the cart. */
const CART_ICON='<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 4H5l2.4 11.2h11.2L21 7.5H6"/></svg>';
const EDITING=new URLSearchParams(location.search).has('edit');
function buyMarkup(b){
 const text=(tag,k)=>`<${tag} ${EDITING?`data-lic="${k}" contenteditable="true" spellcheck="false" role="textbox" aria-label="${LICENSE_TEXT[k]}"`:''}>${escapeHtml(licenseText(k))}</${tag}>`;
 const half=(l,i)=>{const k=l.name.toLowerCase(),inside=`${text('b',k+'Name')}<span class="buy-price${fmt(l.price).length>12?' is-longer':fmt(l.price).length>9?' is-long':''}">${fmt(l.price)}</span>${text('small',k+'Short')}`;
  return EDITING?`<div class="buy-half">${inside}</div>`:`<button class="buy-half" data-buy="${b.id}" data-kind="${i}" aria-label="${escapeHtml(`${licenseText('head')}: ${b.title}, ${licenseName(l.name)}, ${fmt(l.price)}`)}">${inside}</button>`};
 return `<div class="buy" role="group" aria-label="${escapeHtml(licenseText('head')+': '+b.title)}"><span class="buy-head" ${EDITING?'':'aria-hidden="true"'}>${CART_ICON}${text('span','head')}</span><div class="buy-row">${licensesFor(b).map(half).join('')}<svg class="buy-bolt" viewBox="0 0 18 100" preserveAspectRatio="none" aria-hidden="true"><path d="M14 0 4 42 15 50 3 100"/></svg></div></div>`
}
/* Where the press happened. A key press has no place, so the middle of the button is used. */
const pressPoint=(e,button)=>{const r=button.getBoundingClientRect();return e.detail&&(e.clientX||e.clientY)?{x:e.clientX,y:e.clientY}:{x:r.left+r.width/2,y:r.top+r.height/2}};
/* The number goes up when the star lands. A beat is only sold once per order, so pressing it again just plays the star. */
function addToCart(id,kind,from){
 const b=beats.find(x=>x.id===id);if(!b)return;const l=licensesFor(b)[kind],fresh=!cart.some(c=>c.beatId===b.id);
 cart=cart.filter(c=>c.beatId!==b.id);cart.push({beatId:b.id,beat:b,license:l.name,price:l.price});save('cart',cart);
 if(fresh)onTheWay++;renderCart();
 flyToCart(from).catch(()=>{}).then(hit=>{if(fresh)onTheWay--;renderCart();bumpCart(hit);$('#cart-status').textContent=tr('{title} added to cart',{title:b.title})})
}
function bumpCart(hit){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;for(const n of ['#cart-count','#cart-float b'])$(n)?.animate([{transform:'none'},{transform:`scale(${hit?2.1:1.55})`,offset:.3},{transform:'none'}],{duration:hit?560:420,easing:'cubic-bezier(.3,0,.2,1)'})}
const ICON_PLAY=`<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>`,ICON_PAUSE=`<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6.5" y="5" width="3.8" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="13.7" y="5" width="3.8" height="14" rx="1" fill="currentColor" stroke="none"/></svg>`;
/* ---- Player: one audio element, moves on to the next beat by itself ---- */
const player=new Audio(),WAVE_BARS=72,wavePeaks=new Map();let nowPlaying=null,trackErrors=0;player.preload='auto';
const queue=()=>beats.filter(b=>b.audioUrl);
function setToggle(on){const t=$('#player-toggle');t.innerHTML=on?ICON_PAUSE:ICON_PLAY;t.dataset.on=on?'1':'0';t.setAttribute('aria-label',tr(on?'Pause':'Play'))}
function isToggleOn(){return $('#player-toggle').dataset.on==='1'}
function fmtTime(s){s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function setPlaying(on){setToggle(on);$('#player-bar').classList.toggle('is-playing',on);$$('.cover-play').forEach(x=>{const mine=on&&x.dataset.play===nowPlaying?.id;x.classList.toggle('is-playing',mine);x.innerHTML=mine?ICON_PAUSE:ICON_PLAY});liveCovers(on)}
/* The cover of the beat that plays is stamped once more and shows its real sound wave. */
function liveCovers(on=isToggleOn()){
 const peaks=nowPlaying&&wavePeaks.get(nowPlaying.id),at=nowPlaying?player.currentTime/trackLength():0;
 for(const button of $$('.cover-play')){
  const cover=button.closest('.track-card,.cover'),live=on&&button.dataset.play===nowPlaying?.id;cover.classList.toggle('is-live',live);if(!live)continue;
  const wave=cover.querySelector('.cover-wave');if(peaks&&wave.dataset.of!==nowPlaying.id){wave.dataset.of=nowPlaying.id;wave.innerHTML=Array.from({length:WAVE_BARS/2},(_,i)=>`<i style="--h:${Math.round(Math.max(peaks[i*2],peaks[i*2+1])*100)}%"></i>`).join('')}
  [...wave.children].forEach((bar,i,all)=>bar.classList.toggle('on',i<=at*all.length))
 }
}
function showTrack(b){
 $('#player-title').textContent=b.title;$('#player-artist').textContent=[tr(b.genre),b.bpm&&b.bpm+' BPM',b.key].filter(Boolean).join(' · ');
 const add=$('#player-add');add.textContent=`+ ${fmt(b.price)}`;add.setAttribute('aria-label',`${licenseText('head')}: ${b.title}, ${licenseName('Commercial')}, ${fmt(b.price)}`);add.onclick=e=>addToCart(b.id,0,pressPoint(e,add));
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
function openPlayer(id){
 const b=beats.find(x=>x.id===id);if(!b?.audioUrl)return;
 if(nowPlaying?.id===id){togglePreview();return}
 nowPlaying=b;player.src=b.audioUrl;showTrack(b);const bar=$('#player-bar');bar.classList.add('visible');bar.inert=false;
 drawWave(wavePeaks.get(id));updateWave();loadWave(b);
 const src=coverFile(b),art=$('#player-cover');art.style.backgroundImage=ownCover(b)?`url("${src}")`:'none';art.innerHTML=coverInside(b,true);if('mediaSession' in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:b.title,artist:'Ryan Made The Beat',artwork:[{src:new URL(src,location.href).href}]});
 playPreview()
}
function playPreview(){if(nowPlaying)player.play().catch(e=>{if(e.name==='NotAllowedError'){setPlaying(false);showToast(tr('Press play to start the preview.'))}})}
function stopPreview(){player.pause();nowPlaying=null;setPlaying(false);renderBoard()}
function togglePreview(){if(!nowPlaying)return;if(player.paused)playPreview();else player.pause()}
function stepTrack(n){const q=queue(),at=q.findIndex(b=>b.id===nowPlaying?.id);if(!q.length)return;const next=q[(at+n+q.length)%q.length];if(next.id===nowPlaying?.id){player.currentTime=0;playPreview()}else openPlayer(next.id)}
const trackLength=()=>isFinite(player.duration)&&player.duration>0?player.duration:30;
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
 player.addEventListener('timeupdate',updateWave);player.addEventListener('loadedmetadata',updateWave);
 player.addEventListener('playing',()=>{trackErrors=0;setPlaying(true)});player.addEventListener('pause',()=>setPlaying(false));
 player.addEventListener('ended',()=>stepTrack(1));
 player.addEventListener('error',()=>{if(!nowPlaying)return;setPlaying(false);showToast(tr('Could not load this preview.'));if(++trackErrors<queue().length)stepTrack(1)});
 startVolume();$('#player-toggle').onclick=togglePreview;$('#player-next').onclick=()=>stepTrack(1);$('#player-prev').onclick=()=>player.currentTime>3?seekTo(0):stepTrack(-1);
 $('#player-close').onclick=()=>{const bar=$('#player-bar');bar.classList.remove('visible');bar.inert=true;stopPreview()};
 const w=$('#player-wave'),at=e=>{const r=w.getBoundingClientRect();seekTo((e.clientX-r.left)/r.width*trackLength())};
 w.onpointerdown=e=>{w.setPointerCapture(e.pointerId);at(e)};w.onpointermove=e=>{if(w.hasPointerCapture(e.pointerId))at(e)};
 w.onkeydown=e=>{const d={ArrowRight:5,ArrowUp:5,ArrowLeft:-5,ArrowDown:-5}[e.key];if(d){e.preventDefault();seekTo(player.currentTime+d)}else if(e.key==='Home'){e.preventDefault();seekTo(0)}};
 if('mediaSession' in navigator)for(const [k,f] of [['play',playPreview],['pause',()=>player.pause()],['nexttrack',()=>stepTrack(1)],['previoustrack',()=>stepTrack(-1)]])navigator.mediaSession.setActionHandler(k,f);
}
function openCheckout(){if(!cart.length)return;$('#checkout-form').hidden=false;$('#checkout-sent').hidden=true;$('#checkout-problem').hidden=true;$('#checkout-order').innerHTML=cart.map(i=>`<div class="checkout-order-row"><span>${escapeHtml((beats.find(b=>b.id===i.beatId)||i.beat).title)}<small>${escapeHtml(licenseName(i.license))}</small></span><b>${fmt(i.price)}</b></div>`).join('');$('#checkout-total').textContent=fmtTotal(cart.map(i=>i.price));$('#checkout-money').textContent=moneyNote(cart.map(i=>i.price));$('#checkout-modal').classList.add('open')}
/* The cart is sent as a request. It is saved for the Studio when the store has room for it, and always opens as an email too. */
async function sendRequest(e){
 e.preventDefault();const f=e.target,send=f.querySelector('.pay-button'),problem=$('#checkout-problem'),val=n=>f.elements[n].value.trim();if(send.disabled||!cart.length)return;
 const to=$('.site-footer a[href^="mailto:"]').getAttribute('href').slice(7),title=i=>(beats.find(b=>b.id===i.beatId)||i.beat).title,total=cart.reduce((s,i)=>s+i.price,0);
 const who=val('name'),text=[...cart.map(i=>`${title(i)} · ${licenseName(i.license)} · ${i.price} SEK`),`${tr('Total')}: ${total} SEK`,'',`${tr('Name')}: ${val('name')}`,`${tr('Email')}: ${val('email')}`,...(val('phone')?[`${tr('Phone')}: ${val('phone')}`]:[]),...(val('message')?['',val('message')]:[])].join('\n');
 problem.hidden=true;send.disabled=true;let saved=false;
 try{await cloudFetch('rpc/request_beats',{p_items:cart.map(i=>({id:i.beatId,license:i.license})),p_name:val('name'),p_email:val('email'),p_phone:val('phone'),p_message:val('message')});saved=true}
 catch(err){const why={too_many_requests:'You already have several requests waiting. Call or email me instead.',no_beats:'These beats are no longer in the store. Pick another one.'}[err.message];if(why){problem.textContent=tr(why);problem.hidden=false;send.disabled=false;return}}
 send.disabled=false;$('#checkout-sent h3').textContent=tr(saved?'Your request is in.':'Press send in your email app.');$('#checkout-note').textContent=saved?tr('Press send in your email app too, so I see it right away.'):tr('The request reaches me when you send the email.');
 $('#checkout-mail').textContent=to;$('#checkout-mail').href='mailto:'+to;$('#checkout-text').value=`${tr('To')}: ${to}\n\n${text}`;f.hidden=true;$('#checkout-sent').hidden=false;$('#checkout-sent').scrollIntoView({block:'nearest'});
 if(saved){cart=[];save('cart',cart);renderCart();f.reset()}
 location.href=`mailto:${to}?subject=${encodeURIComponent(`Beat request · ${who}`)}&body=${encodeURIComponent(text)}`
}
function switchPanel(name){activePanel=name;$$('.admin-nav').forEach(n=>n.classList.toggle('active',n.dataset.panel===name));renderAdmin(name)}
function renderAdmin(panel='overview'){const host=$('#admin-content');const titleMap={overview:['OVERVIEW','Good morning, producer.'],beats:['BEAT LIBRARY','Your beats, in rhythm.'],orders:['SALES & TAX','Keep track of every sale.'],news:['NEWS','Share what’s happening.'],covers:['COVER ART','Make the cover.'],website:['WEBSITE','Edit your site.'],bookings:['BOOKINGS','Your studio time.'],appearance:['APPEARANCE','Your store, your style.']};$('#admin-breadcrumb').textContent=titleMap[panel][0];$('#admin-title').textContent=titleMap[panel][1];if(panel==='overview'){const total=orders.reduce((s,o)=>s+o.total,0),paid=orders.filter(o=>o.status==='Paid').reduce((s,o)=>s+o.total,0),unpaid=orders.length-paid;host.innerHTML=`<div class="admin-cards"><div class="metric-card"><div class="metric-top"><span>SALES · DEMO ORDERS</span><span><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg></span></div><div class="metric-value">${fmt(total)}</div><div class="metric-caption">All recorded orders</div></div><div class="metric-card"><div class="metric-top"><span>PAID ORDERS</span><span><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg></span></div><div class="metric-value">${orders.filter(o=>o.status==='Paid').length}</div><div class="metric-caption">Verified payments only</div></div><div class="metric-card"><div class="metric-top"><span>BEATS LIVE</span><span><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/></svg></span></div><div class="metric-value">${beats.filter(b=>b.status==='live').length}</div><div class="metric-caption">Visible in the library</div></div><div class="metric-card"><div class="metric-top"><span>UNPAID DEMO ORDERS</span><span><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v6"/><circle cx="12" cy="17" r=".8" fill="currentColor"/></svg></span></div><div class="metric-value">${unpaid}</div><div class="metric-caption">Test data · no payments are processed</div></div></div><div class="admin-grid"><section class="admin-card"><div class="admin-card-head"><h3>Sales over time</h3><small>ORDER TOTALS · DEMO</small></div><div class="revenue-chart">${renderRevenueChart()}</div><div class="chart-legend"><span>Last 6 months</span><span>${fmt(total)} total</span></div></section><section class="admin-card"><div class="admin-card-head"><h3>Recent orders</h3><button class="text-link" data-panel-jump="orders">All orders <svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></button></div><div class="orders-list">${orders.length?orders.slice(0,4).map(orderRow).join(''):'<div class="empty-state">Orders will appear here when recorded.</div>'}</div></section></div><div class="admin-grid"><section class="admin-card"><div class="admin-card-head"><h3>Before you start selling</h3><small>SELLER IN SWEDEN</small></div><div class="tax-note"><b>Before selling:</b> This store is a prototype. Before accepting payment, check whether your activity counts as a hobby or a business, and arrange payment processing, terms and bookkeeping.</div><div class="tax-note"><b>VAT status:</b> ${settings.taxMode}. Set the correct status and VAT treatment before real purchases. Under certain conditions, a VAT exemption may apply below SEK 120,000 in annual turnover. <a href="https://www.skatteverket.se/foretag/moms/momsregistrering/momsbefrielseforarsomsattningpahogst80000kronor.4.3152d9ac158968eb8fd1efe.html" target="_blank" rel="noreferrer">Swedish Tax Agency guide <svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg></a></div><button class="plain-button" data-panel-jump="orders">Open sales report <svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></button></section><section class="admin-card"><div class="admin-card-head"><h3>Quick actions</h3></div><div class="orders-list"><button class="plain-button" data-panel-jump="beats"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg> Add a beat</button><button class="plain-button" data-panel-jump="news"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg> Write a post</button><button class="plain-button" data-panel-jump="appearance"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/></svg> Customize appearance</button></div></section></div>`}
else if(panel==='orders'){const gross=orders.reduce((s,o)=>s+o.total,0),paid=orders.filter(o=>o.status==='Paid').reduce((s,o)=>s+o.total,0);host.innerHTML=`<div class="admin-section-head"><div><h3>Sales & tax records</h3><p>Review orders, export records and reconcile them with your payment provider.</p></div><button class="admin-action" id="export-csv"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/></svg> EXPORT CSV</button></div><div class="tax-note"><b>Swedish VAT information:</b> A VAT exemption may apply at annual turnover of up to SEK 120,000 if the conditions are met. The exemption ends with the sale that takes you over the threshold. Digital services to consumers in other EU countries may follow different VAT rules. Confirm your situation with the Swedish Tax Agency or an accountant before launch. <a href="https://www.skatteverket.se/foretag/moms/momsregistrering/momsbefrielseforarsomsattningpahogst80000kronor.4.3152d9ac158968eb8fd1efe.html" target="_blank" rel="noreferrer">Read more <svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg></a></div><div class="tax-dashboard-head"><select id="tax-mode"><option ${settings.taxMode==='Not VAT registered'?'selected':''}>Not VAT registered</option><option ${settings.taxMode==='VAT registered'?'selected':''}>VAT registered</option><option ${settings.taxMode==='Unsure — check'?'selected':''}>Unsure — check</option></select><select id="vat-rate"><option value="25" ${settings.vatRate===25?'selected':''}>25% standard</option><option value="6" ${settings.vatRate===6?'selected':''}>6% (check applicability)</option><option value="0" ${settings.vatRate===0?'selected':''}>0% / VAT exempt (check applicability)</option></select><button class="plain-button" id="save-tax">Save settings</button></div><div class="admin-cards"><div class="metric-card"><div class="metric-top">TOTAL ORDER VALUE</div><div class="metric-value">${fmt(gross)}</div><div class="metric-caption">including unpaid demo orders</div></div><div class="metric-card"><div class="metric-top">VERIFIED PAYMENTS</div><div class="metric-value">${fmt(paid)}</div><div class="metric-caption">confirmed orders</div></div><div class="metric-card"><div class="metric-top">VAT STATUS</div><div class="metric-value" style="font-size:17px">${settings.taxMode}</div><div class="metric-caption">set by the seller</div></div><div class="metric-card"><div class="metric-top">ESTIMATED VAT RESERVE</div><div class="metric-value">${fmt(settings.taxMode==='VAT registered'?paid*settings.vatRate/(100+settings.vatRate):0)}</div><div class="metric-caption">estimated on paid orders only · not tax advice</div></div></div><section class="admin-card" style="margin-top:15px"><div class="admin-card-head"><h3>Order register</h3><small>CUSTOMER DATA · LOCAL DEMO DATA</small></div><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>ORDER</th><th>DATE</th><th>CUSTOMER</th><th>PAYMENT</th><th>STATUS</th><th>AMOUNT</th></tr></thead><tbody>${orders.length?orders.map(o=>`<tr><td>${o.id}</td><td>${new Date(o.date).toLocaleDateString('en-GB')}</td><td>${o.email}</td><td>${o.method==='swish'?'Swish':'Card'}</td><td>${o.status}</td><td>${fmt(o.total)}</td></tr>`).join(''):'<tr><td colspan="6" class="empty-state">No orders yet.</td></tr>'}</tbody></table></div></section>`;$('#tax-mode').onchange=e=>{settings.taxMode=e.target.value};$('#vat-rate').onchange=e=>{settings.vatRate=Number(e.target.value)};$('#save-tax').onclick=()=>{settings.taxMode=$('#tax-mode').value;settings.vatRate=Number($('#vat-rate').value);save('settings',settings);renderAdmin('orders');showToast('VAT settings saved in this browser.')};$('#export-csv').onclick=exportOrders}
else if(panel==='news'){host.innerHTML=`<div class="admin-section-head"><div><h3>News</h3><p>Write updates with images, headings and styles.</p></div><button class="admin-action" id="new-post"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg> NEW POST</button></div><div class="admin-card admin-table-wrap"><table class="admin-table"><thead><tr><th>TITLE</th><th>DATE</th><th>CATEGORY</th><th>ACTIONS</th></tr></thead><tbody>${posts.map(p=>`<tr><td><b>${escapeHtml(p.title)}</b>${p.status==='draft'?' · Draft':''}</td><td>${escapeHtml(p.date)}</td><td>${escapeHtml(p.tag)}</td><td><button data-edit-post="${p.id}">Edit</button> <button data-delete-post="${p.id}">Remove</button></td></tr>`).join('')}</tbody></table></div><div id="old-posts"></div><div id="post-form-wrap"></div>`}
else if(panel==='appearance'){host.innerHTML=`<div class="admin-section-head"><div><h3>Appearance & store copy</h3><p>Edit the homepage headline, introduction and accent color. Changes go live when you save.</p></div></div><div class="appearance-grid"><div class="admin-card appearance-card"><div class="eyebrow">BRAND VOICE</div><label>Hero headline<input id="setting-headline" type="text" value="${escapeHtml(settings.headline)}" /></label><label style="display:block;margin-top:12px">Short introduction<input id="setting-copy" type="text" value="${escapeHtml(settings.heroCopy)}" /></label><label style="display:block;margin-top:12px">Accent color<input id="setting-accent" type="color" value="${settings.accent}" /></label><div class="swatch-row"><button class="swatch" style="background:#4169ff" data-accent="#4169ff" aria-label="Cobalt blue"></button><button class="swatch" style="background:#7957ff" data-accent="#7957ff" aria-label="Electric violet"></button><button class="swatch" style="background:#26b8e8" data-accent="#26b8e8" aria-label="Bright blue"></button><button class="swatch" style="background:#f4f4f1" data-accent="#f4f4f1" aria-label="Off-white"></button></div><button class="admin-action" id="save-appearance">SAVE APPEARANCE</button></div><div class="admin-card appearance-card"><div class="eyebrow">LIVE PREVIEW</div><div class="appearance-preview"><div>RYAN MADE THE BEAT · INDEPENDENT SOUND<br/><br/><b id="preview-headline">${escapeHtml(settings.headline)}</b><br/><br/><span id="preview-copy">${escapeHtml(settings.heroCopy)}</span></div></div></div></div>`;$('#setting-headline').oninput=e=>$('#preview-headline').textContent=e.target.value;$('#setting-copy').oninput=e=>$('#preview-copy').textContent=e.target.value;$('#setting-accent').oninput=e=>$('#preview-headline').style.color=e.target.value;$$('[data-accent]').forEach(x=>x.onclick=()=>{$('#setting-accent').value=x.dataset.accent;$('#preview-headline').style.color=x.dataset.accent});$('#save-appearance').onclick=()=>{settings.headline=$('#setting-headline').value.trim();settings.heroCopy=$('#setting-copy').value.trim();settings.accent=$('#setting-accent').value;save('settings',settings);applySettings();saveSite('settings',{headline:settings.headline,heroCopy:settings.heroCopy,accent:settings.accent}).then(()=>showToast('Saved. Visitors see it now.'),()=>showToast('Could not save. Try again.'))}}
host.querySelectorAll('[data-panel-jump]').forEach(el=>el.onclick=()=>switchPanel(el.dataset.panelJump));if(panel==='website')host.innerHTML=`<div class="admin-section-head"><div><h3>Pages</h3><p>Pick a page and a language, click any text or image and change it. You can switch language while you edit. Save stores both, and visitors see it right away. Shortcut on the site itself: hold Option, then click what you want to change, or drag the menu, the cards, the facts and the footer links to a new place.</p></div></div><div class="page-list">${[['index.html','Home'],['beats.html','Beats'],['news.html','News'],['about.html','About'],['book.html','Book']].map(([u,n])=>`<div class="admin-card"><h3>${n}</h3><div><a href="${u}?edit&amp;lang=sv" aria-label="Edit ${n} in Swedish">Svenska</a><a href="${u}?edit&amp;lang=en" aria-label="Edit ${n} in English">English</a></div></div>`).join('')}</div>`;if(panel==='website')renderWords(host);if(panel==='bookings')renderBookingsPanel(host);if(panel==='orders')renderRequests(host);if(panel==='covers')renderCoverPanel(host);if(panel==='beats')renderBeatPanel(host);else window.stopClip?.();if(panel==='news')wirePostAdmin()}
function renderRevenueChart(){const now=new Date(),months=Array.from({length:6},(_,i)=>new Date(now.getFullYear(),now.getMonth()-5+i,1)),values=months.map(d=>orders.filter(o=>{const x=new Date(o.date);return x.getFullYear()===d.getFullYear()&&x.getMonth()===d.getMonth()&&o.status==='Paid'}).reduce((sum,o)=>sum+o.total,0)),max=Math.max(...values,1);return values.map((value,i)=>`<div class="chart-col"><div class="chart-bar" style="--v:${Math.max(3,Math.round(value/max*100))}%" title="${fmt(value)}"></div><span>${months[i].toLocaleDateString('en-GB',{month:'short'}).toUpperCase()}</span></div>`).join('')}
function orderRow(o){return `<div class="order-item"><div class="order-avatar">${o.email.slice(0,1).toUpperCase()}</div><div class="order-item-main"><b>${o.email}</b><small>${o.id} · ${new Date(o.date).toLocaleDateString('en-GB')}</small></div><span class="order-pill">${o.status}</span><strong>${fmt(o.total)}</strong></div>`}
function escapeHtml(text){return String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function wirePostAdmin(){
 const btn=$('#new-post');btn.onclick=()=>showPostForm();wireOldPosts();
 $$('[data-edit-post]').forEach(button=>button.onclick=()=>showPostForm(posts.find(p=>p.id===button.dataset.editPost)));
 $$('[data-delete-post]').forEach(button=>button.onclick=async()=>{if(!confirm('Remove this post for good?'))return;try{await removePost(button.dataset.deletePost);posts=posts.filter(p=>p.id!==button.dataset.deletePost);renderAdmin('news');showToast('Post removed.')}catch{showToast('Could not remove the post. Try again.')}});
}
function exportOrders(){const rows=[['Order ID','Date','Email','Payment','Status','Amount SEK','VAT status','VAT rate','Licenses'],...orders.map(o=>[o.id,new Date(o.date).toISOString(),o.email,o.method,o.status,o.total,o.taxMode,o.vatRate,o.items.map(i=>`${i.title} (${i.license})`).join('; ')] )],csv=rows.map(r=>r.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(';')).join('\n'),blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ryan-made-the-beat-orders.csv';a.click();URL.revokeObjectURL(a.href)}
function applySettings(){const lines=String(settings.headline).trim().split(/(?<=[.,])\s+/);if($('#home-view h1'))$('#home-view h1').innerHTML=lines.map(l=>`<span>${escapeHtml(tr(l.replace(/[.,]$/,'')))}${/[.,]$/.test(l)?`<i>${l.slice(-1)}</i>`:''}</span>`).join('');if($('.hero-lede'))$('.hero-lede').textContent=tr(settings.heroCopy);document.documentElement.style.setProperty('--acid',settings.accent);window.applyEdits?.();heroStamp()}
/* What can be dragged to a new place: hold Option while signed in, or use the dots with ?edit. Saved as "order" in site_content.
   The last known order is used at once, so nothing moves on the next visit. */
const SORTS={nav:'.main-nav',cards:'.opp-grid',facts:'.hero-facts',foot:'.footer-links'};
for(const q of Object.values(SORTS))[...($(q)?.children||[])].forEach((el,i)=>{el.dataset.sort=el.dataset.nav||el.getAttribute('href')||String(i)});
const sortKids=group=>[...group.children].filter(el=>el.dataset.sort);
const firstOrder=Object.fromEntries(Object.entries(SORTS).filter(([,q])=>$(q)).map(([n,q])=>[n,sortKids($(q)).map(el=>el.dataset.sort)]));
function orderGroups(all){
 for(const [name,q] of Object.entries(SORTS)){
  const group=$(q),order=all?.[name];if(!group||!Array.isArray(order))continue;
  const now=sortKids(group),place=el=>{const i=order.indexOf(el.dataset.sort);return i<0?99:i},next=[...now].sort((a,b)=>place(a)-place(b));
  if(next.some((el,i)=>el!==now[i]))group.append(...next)
 }
}
orderGroups(load('site',{}).order);
function bindEvents(){document.addEventListener('click',e=>{const play=e.target.closest('[data-play]');if(play){openPlayer(play.dataset.play)}const buy=e.target.closest('[data-buy]');if(buy)addToCart(buy.dataset.buy,Number(buy.dataset.kind),pressPoint(e,buy));const remove=e.target.closest('[data-remove]');if(remove){cart.splice(Number(remove.dataset.remove),1);save('cart',cart);renderCart()}});$('.search-toggle').onclick=focusSearch;$('.cart-trigger').onclick=$('#cart-float').onclick=()=>$('#cart-drawer').classList.add('open');new IntersectionObserver(([e])=>$('#cart-float').classList.toggle('is-on',!e.isIntersecting)).observe($('.topbar'));$('.close-drawer').onclick=()=>$('#cart-drawer').classList.remove('open');$('#cart-drawer').onclick=e=>{if(e.target.id==='cart-drawer')e.currentTarget.classList.remove('open')};$('.modal-close').onclick=()=>$('#checkout-modal').classList.remove('open');$('#checkout-start').onclick=openCheckout;$('#checkout-form').onsubmit=sendRequest;$('#checkout-copy').onclick=async()=>{try{await navigator.clipboard.writeText($('#checkout-text').value);showToast(tr('Copied.'))}catch{$('#checkout-text').select()}};bindPlayer();if($('#beat-search'))$('#beat-search').oninput=applyBeatFilters;if($('#sort-beats'))$('#sort-beats').onchange=applyBeatFilters;if($('#genre-filters'))$('#genre-filters').onclick=e=>{const b=e.target.closest('[data-genre]');if(!b)return;$$('.filter-pill').forEach(x=>x.classList.toggle('active',x===b));applyBeatFilters()};$$('[data-panel]').forEach(b=>b.onclick=()=>switchPanel(b.dataset.panel));$('.mobile-menu').onclick=()=>{const nav=$('.main-nav'),open=nav.classList.toggle('open');$('.mobile-menu').setAttribute('aria-expanded',String(open));$('.mobile-menu').setAttribute('aria-label',tr(open?'Close menu':'Open menu'))};if($('#newsletter-form'))$('#newsletter-form').onsubmit=e=>{e.preventDefault();showToast(tr('Email signup is a demo. Connect an email service before launch.'));e.target.reset()};document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();focusSearch()}if(e.key==='Escape'){$$('.drawer-overlay,.modal-overlay').forEach(x=>x.classList.remove('open'));$('.main-nav').classList.remove('open');$('.mobile-menu')?.setAttribute('aria-expanded','false')}})}
/* Redraw script-made content in the new language; the music and forms are left alone. */
document.addEventListener('langchange',()=>{fillCurrencyMenus();renderBeats();renderJournal();renderCart();applySettings();setPlaying(isToggleOn());if(nowPlaying)showTrack(nowPlaying);$('.mobile-menu').setAttribute('aria-label',tr($('.main-nav').classList.contains('open')?'Close menu':'Open menu'))});
async function init(){migrateLegacyCopy();steadyLayout();await Promise.all([loadBeats(),loadSite(),loadPosts(),loadCurrency()]);if(siteData.settings)settings={...settings,...siteData.settings};setWords(siteData.words);orderGroups(siteData.order);renderBeats();renderJournal();renderCart();applySettings();fillCurrencyMenus();bindEvents();document.fonts.ready.then(steadyLayout);const params=new URLSearchParams(location.search);if($('#admin-view'))startStudio(params.get('panel')||'overview');if(params.get('focus')==='search')setTimeout(()=>$('#beat-search')?.focus(),50)}
/* Hover effects rest while the page moves, and the ticker stops when nobody sees it. */
function initFlow(){
 let rest;addEventListener('scroll',()=>{if(rest)clearTimeout(rest);else document.documentElement.classList.add('is-scrolling');rest=setTimeout(()=>{rest=0;document.documentElement.classList.remove('is-scrolling')},110)},{passive:true});
 const seen=new IntersectionObserver(l=>l.forEach(e=>e.target.classList.toggle('is-away',!e.isIntersecting)));$$('.ticker,.announcement').forEach(e=>seen.observe(e))
}
initFlow();
init();
