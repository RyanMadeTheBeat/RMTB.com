/* Edit the site in place: open any page with ?edit (Studio > Website). Text keeps the page's own typography. */
(()=>{
const page=document.body.dataset.page,editing=new URLSearchParams(location.search).has('edit');
const SKIP='.hero-disc,form,.featured-grid,.beat-grid,.journal-grid,.calendar,.library-controls,.library-bottom,.ticker,#artist-grid,#artist-page,.book-sent,.listen-pill,.edit-bar,.plug-side,.plug-sounds div';
const hash=s=>{let h=5381;for(const c of s.replace(/\s+/g,' ').trim())h=(h*33^c.codePointAt(0))>>>0;return h.toString(36)};
const english=el=>{const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let t='';while(w.nextNode())t+=langSource.get(w.currentNode)??w.currentNode.nodeValue;return t};
const firstSrc=new Map(),nodes=new Map(),add=(el,base)=>{let k=base,n=2;while(nodes.has(k))k=base+'-'+n++;nodes.set(k,el);el.dataset.key=k};
document.querySelectorAll('main :is(h1,h2,h3,p,li,small,.eyebrow,.library-note,.about-stats b,.about-stats span,.manifesto>span,.newsletter-scribble),.site-footer p').forEach(el=>{if(!el.closest(SKIP)&&!el.querySelector('svg,img,button,input')&&el.textContent.trim())add(el,'t'+hash(english(el)))});
document.querySelectorAll('main :is(a.button,a.text-link)').forEach(a=>{const t=[...a.childNodes].find(n=>n.nodeType===3&&n.data.trim());if(a.closest(SKIP)||!t)return;const s=document.createElement('span');s.className='edit-label';t.before(s);s.append(t);s.after(' ');add(s,'l'+hash(english(s)))});
document.querySelectorAll('main img').forEach(el=>{if(!el.closest(SKIP)){firstSrc.set(el,el.getAttribute('src'));add(el,'i'+hash(el.getAttribute('src').split('?')[0]))}});
const OK=new Set(['B','STRONG','I','EM','BR','SPAN','A','U']);
function clean(html){const d=new DOMParser().parseFromString(String(html||''),'text/html');[...d.body.querySelectorAll('*')].forEach(el=>{if(['SCRIPT','STYLE','TEMPLATE','IFRAME'].includes(el.tagName)){el.remove();return}if(!OK.has(el.tagName)){el.replaceWith(...el.childNodes);return}const href=el.getAttribute('href'),cls=el.tagName==='SPAN'&&el.getAttribute('class');[...el.attributes].forEach(a=>el.removeAttribute(a.name));if(cls)el.className=cls;if(el.tagName==='A'&&/^(https?:|mailto:|tel:|[a-z0-9-]+\.html)/i.test(href||''))el.setAttribute('href',href)});return d.body.innerHTML}
/* Edits made before the server was connected are offered as an unsaved start. */
let draft=null,afterApply=null;
const local=()=>editing&&!siteData[page]&&load('edits',{})[page],read=()=>({items:{},blocks:[],...(draft||local()||siteData[page])});
const blockEl=id=>[...document.querySelectorAll('.added-block')].find(b=>b.dataset.key===id);
function place(b,anchor){const el=document.createElement(b.type==='image'?'figure':'div');el.className='added-block';el.dataset.key=b.id;el.dataset.type=b.type;el.dataset.layout=b.layout||'wide';
 if(b.type==='image'){const i=document.createElement('img');i.alt=b.alt||'';i.dataset.media=b.media;el.append(i);getPostMediaUrl(b.media).then(u=>{if(u)i.src=u})}else el.innerHTML=clean(b.html[LANG]??Object.values(b.html)[0]);
 const at=anchor?.closest('a')||anchor;if(at)at.after(el);else document.querySelector('main>section')?.append(el);return el}
let started=false;
/* Swaps an edited text in and out in place, so changing language never reloads the page. */
const swapped=new Map();
function swapText(el,html,raw,force){
 const old=swapped.get(el);
 if(old&&(force||el.firstChild===old.first)){el.replaceChildren(...old.nodes);const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);while(w.nextNode())trNode(w.currentNode)}
 swapped.delete(el);if(html==null)return;
 const nodes=[...el.childNodes];el.innerHTML=raw?html:clean(html);if(!el.firstChild)el.append('');swapped.set(el,{nodes,first:el.firstChild})
}
window.applyEdits=async()=>{const d=read();document.querySelectorAll('.added-block').forEach(x=>x.remove());
 for(const [k,e] of Object.entries(d.items)){const el=nodes.get(k);if(!el)continue;if(e.hidden)el.classList.add('edit-hidden');if(el.tagName!=='IMG')swapText(el,e.html?.[LANG]);if(e.media)getPostMediaUrl(e.media).then(u=>{if(u)el.src=u})}
 for(const b of d.blocks)place(b,nodes.get(b.after)||blockEl(b.after));
 if(editing&&!started){started=true;let ok=false;try{ok=await isAdmin()}catch{}if(!ok){location.href='studio.html?panel=website';return}startEditing(d,!!local())}
 afterApply?.()};
/* Dragging something to a new place among its neighbours. The neighbours move, never the dragged one, so the pointer keeps its hold. */
let newOrder=null,orderChanged=null,saving=Promise.resolve(),dropped=0;
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function moveBeside(el,other){
 const kids=sortKids(el.parentElement),a=kids.indexOf(el),b=kids.indexOf(other),was=kids.map(k=>[k.offsetLeft,k.offsetTop]);
 if(b>a)el.before(...kids.slice(a+1,b+1));else el.after(...kids.slice(b,a));
 if(!calm())kids.forEach((k,i)=>{const x=was[i][0]-k.offsetLeft,y=was[i][1]-k.offsetTop;if(k!==el&&(x||y))k.animate([{transform:`translate(${x}px,${y}px)`},{transform:'none'}],{duration:220,easing:'cubic-bezier(.2,.7,.3,1)'})})
}
function sorted(group){
 const name=Object.keys(SORTS).find(n=>group.matches(SORTS[n]));newOrder={...newOrder,[name]:sortKids(group).map(k=>k.dataset.sort)};
 if(editing){orderChanged?.(name);return}
 saving=saving.then(async()=>{const order=newOrder;if(!order)return;newOrder=null;try{await saveSite('order',{...siteData.order,...order});showToast(tr('Saved in your own version.'))}catch(e){console.error(e);if(!newOrder)orderGroups({...Object.fromEntries(Object.keys(order).map(n=>[n,firstOrder[n]])),...siteData.order});showToast(seesPublic()?tr('Show your own version first, then make changes.'):'Could not save the new order. Sign in to the Studio and try again.')}})
}
function dragSort(el,e){
 const group=el.parentElement,nav=group.matches('.main-nav'),kids=()=>sortKids(group),ids=()=>kids().map(k=>k.dataset.sort).join('|'),first=ids(),[x0,y0]=[e.clientX+scrollX,e.clientY+scrollY],fx=el.offsetLeft,fy=el.offsetTop,row=kids().every(k=>Math.abs(k.offsetTop-fy)<4),col=kids().every(k=>Math.abs(k.offsetLeft-fx)<4);let on=false;
 const move=v=>{
  if(v.pointerId!==e.pointerId)return;const dx=v.clientX+scrollX-x0,dy=v.clientY+scrollY-y0;
  if(!on){if(Math.hypot(dx,dy)<6)return;on=true;el.classList.add('is-dragged');document.body.classList.add('is-sorting')}
  const x=fx+(nav&&col?0:dx),y=fy+(nav&&row?0:dy);
  if(row||col){
   const pos=row?'offsetLeft':'offsetTop',size=row?'offsetWidth':'offsetHeight',edge=row?x:y,all=kids(),i=all.indexOf(el),mid=o=>o[pos]+o[size]/2;
   const after=all.slice(i+1).filter(o=>edge+el[size]>mid(o)).pop(),before=all.slice(0,i).find(o=>edge<mid(o));if(after||before)moveBeside(el,after||before)
  }else{
   const far=o=>Math.hypot(o.offsetLeft+o.offsetWidth/2-x-el.offsetWidth/2,o.offsetTop+o.offsetHeight/2-y-el.offsetHeight/2),near=kids().reduce((a,b)=>far(b)<far(a)?b:a);if(near!==el)moveBeside(el,near)
  }
  el.style.transform=`translate(${x-el.offsetLeft}px,${y-el.offsetTop}px)`
 };
 const end=v=>{
  if(v.pointerId!==e.pointerId)return;removeEventListener('pointermove',move);removeEventListener('pointerup',end);removeEventListener('pointercancel',end);if(!on)return;
  dropped=performance.now();const from=el.style.transform;el.style.transform='';el.classList.remove('is-dragged');document.body.classList.remove('is-sorting');if(!calm())el.animate([{transform:from},{transform:'none'}],{duration:200,easing:'ease-out'});
  if(ids()!==first)sorted(group)
 };
 addEventListener('pointermove',move);addEventListener('pointerup',end);addEventListener('pointercancel',end)
}
/* A drop is not a click, also when Option was let go first. */
addEventListener('click',e=>{if(dropped&&performance.now()-dropped<80){e.preventDefault();e.stopImmediatePropagation()}},true);
addEventListener('dragstart',e=>{if(document.body.matches('.is-peeking,.is-sorting')||editing&&e.target.closest?.('[data-sort]'))e.preventDefault()},true);
addEventListener('pointerdown',e=>{if(e.button||!(document.body.classList.contains('is-peeking')||e.altKey&&document.body.classList.contains('is-editing'))||e.target.closest?.('.menu-grip'))return;const el=e.target.closest?.('[data-sort]');if(el){e.preventDefault();dragSort(el,e)}},true);
/* Hold Option while signed in to see what can be changed on this page. A click opens the editor at the same place. */
const signedIn=signedInHere,PEEK='ryanbeats-peek';
const recall=()=>{try{const v=JSON.parse(sessionStorage.getItem(PEEK));sessionStorage.removeItem(PEEK);return v?.page===page?v:null}catch{return null}};
const jump=(to,v)=>{sessionStorage.setItem(PEEK,JSON.stringify({page,...v}));location.href=to};
const here=()=>location.pathname.split('/').pop()||'index.html',beatId=new URLSearchParams(location.search).get('b'),keepBeat=beatId?'&b='+encodeURIComponent(beatId):'';
/* Which text was clicked, remembered by its words and its place in line, since the page may settle a little differently in the editor. */
const wordsIn=box=>{const w=document.createTreeWalker(box,NodeFilter.SHOW_TEXT);while(w.nextNode())if(langSource.has(w.currentNode))return langSource.get(w.currentNode).trim()};
function spotAt(e){
 const half=e.target.closest('.buy-half'),buy=e.target.closest('.buy');if(buy)return {q:`[data-lic=${!half?'head':half===buy.querySelector('.buy-half')?'commercialName':'exclusiveName'}]`,n:[...document.querySelectorAll('.buy')].indexOf(buy)};
 const box=e.target.closest('a,label')||e.target,word=wordsIn(box);if(!word)return null;const q=`[data-word=${CSS.escape(word)}]`,where=['.topbar','.announcement','main','.site-footer'].find(p=>e.target.closest(p));return {q:(where?where+' ':'')+q,n:0}
}
let peeked=null;
if(!editing&&page!=='studio'&&page!=='admin'){
 let wait,hint;const stop=()=>{clearTimeout(wait);wait=0;hint?.remove();hint=null;document.body.classList.remove('is-peeking')};
 const show=()=>{document.body.classList.add('is-peeking');hint=document.createElement('div');hint.className='edit-bar is-peek';hint.setAttribute('role','status');hint.innerHTML='<span>Click to change. Drag the menu and the cards to move them.</span>';document.body.append(hint)};
 addEventListener('keydown',e=>{if(e.key!=='Alt'||e.ctrlKey||e.metaKey||e.shiftKey){if(wait)stop();return}if(e.repeat||wait||!signedIn()||e.target.closest?.('input,textarea,select'))return;wait=setTimeout(show,220)});
 addEventListener('keyup',e=>{if(e.key==='Alt'&&wait)stop()});addEventListener('blur',stop);document.addEventListener('visibilitychange',stop);
 for(const type of ['mousedown','click'])addEventListener(type,e=>{
  if(!hint)return;e.preventDefault();e.stopImmediatePropagation();if(type!=='click')return;
  const own=e.target.closest('[data-key]')||!e.target.closest('.topbar,.announcement,.ticker,.buy,form,.site-footer')&&document.elementsFromPoint(e.clientX,e.clientY).find(x=>x.dataset.key)||null,card=!e.target.closest('.buy')&&e.target.closest('.track-card,.journal-card,.featured-grid,.beat-grid,.beat-page,.artist-card,#artist-page');
  if(card&&card.matches('.artist-card')){location.href=card.href;return}if(card&&card.matches('#artist-page')){stop();window.artistForm?.();return}
  if(card){location.href='studio.html?panel='+(card.matches('.journal-card')?'news':'beats');return}
  jump(here()+'?edit&lang='+LANG+keepBeat,{y:scrollY,key:own?.dataset.key,top:own?.getBoundingClientRect().top,spot:own?null:spotAt(e)})
 },true);
 const back=recall();if(back?.back){const go=()=>scrollTo({top:back.y,behavior:'instant'});go();addEventListener('load',go,{once:true});afterApply=()=>{afterApply=null;go()}}
}else if(editing)peeked=recall();
function startEditing(d,fromLocal){
 let current=null,dirty=fromLocal,pick=null,items=structuredClone(d.items);const before=new Map(),blockStart=new Map();let blocks=structuredClone(d.blocks||[]);document.body.classList.add('is-editing');
 const bar=document.createElement('div');bar.className='edit-bar';bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Edit page');
 bar.innerHTML=`<div class="edit-lang" role="group" aria-label="Language to edit"><button data-l="sv">Svenska</button><button data-l="en">English</button></div><span id="edit-state">Click a text or image</span><button data-step="-1" aria-label="Undo" title="Undo (Cmd Z)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 5 4.5 9l4 4"/><path d="M4.5 9H14a5 5 0 0 1 0 10H8"/></svg></button><button data-step="1" aria-label="Redo" title="Redo (Shift Cmd Z)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15.5 5 4 4-4 4"/><path d="M19.5 9H10a5 5 0 0 0 0 10h6"/></svg></button><button data-e="bold"><b>B</b></button><button data-e="italic"><i>I</i></button><button data-e="link">Link</button><button data-e="text">+ Text</button><button data-e="image">+ Image</button><button data-e="layout">Image size</button><button data-e="remove">Remove</button><button data-e="reset">Reset page</button><a href="studio.html?panel=website">Close</a><button data-e="save" class="is-main">Save</button><input type="file" accept="image/*" hidden/>`;
 document.body.append(bar);const file=bar.querySelector('input'),state=bar.querySelector('#edit-state');if(fromLocal)state.textContent='Older changes, not saved';
 const touch=()=>{dirty=true;state.textContent='Not saved';clearTimeout(snapWait);snapWait=setTimeout(snap,450);arrows()};
 /* The buy block looks the same on every beat, so one change shows on all of them. */
 let licDirty=false;window.licenseDraft=structuredClone(siteData.licenses||{});
 document.addEventListener('input',e=>{const el=e.target.closest?.('[data-lic]');if(!el)return;const k=el.dataset.lic,v=el.textContent.replace(/\s+/g,' ').trim().slice(0,80);licenseDraft[k]={...licenseDraft[k],[LANG]:v};document.querySelectorAll(`[data-lic="${k}"]`).forEach(x=>{if(x!==el)x.textContent=v});licDirty=true;touch()});
 /* Menu, top line, ticker, forms and footer: the same words everywhere, so they are saved for the whole site. */
 let wordChanges={};const LOCKED='script,style,svg,option,button,.edit-bar,.lang-switch,.track-card,.journal-card,.calendar,.both,.modal-overlay,.drawer-overlay,.player-bar,.toast,[data-key],[contenteditable],.admin-trigger';
 const openWords=()=>{
  document.querySelectorAll('[data-word]').forEach(el=>{el.textContent=tr(el.dataset.word)});
  const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),found=[];while(walk.nextNode()){const n=walk.currentNode;if(n.data.trim()&&langSource.has(n)&&!n.parentElement.closest(LOCKED))found.push(n)}
  for(const n of found){const key=langSource.get(n).trim(),[,a,,z]=n.data.match(/^(\s*)([\s\S]*?)(\s*)$/),el=document.createElement('span');el.dataset.word=key;el.contentEditable='true';el.spellcheck=false;el.textContent=tr(key);n.replaceWith(a,el,z)}
 };
 document.addEventListener('input',e=>{const el=e.target.closest?.('[data-word]');if(!el)return;const key=el.dataset.word,v=el.textContent;wordChanges[key]={...wordChanges[key],[LANG]:v};WORDS=mergeWords(siteData.words,wordChanges);document.querySelectorAll('[data-word]').forEach(x=>{if(x!==el&&x.dataset.word===key)x.textContent=v});touch()});
 document.addEventListener('focusin',e=>{const own=e.target.closest?.('[data-lic],[data-word]');if(own){select(null);state.textContent=own.dataset.lic?'Changes on every beat':'Changes on every page'}});
 document.addEventListener('click',e=>{const b=e.target.closest?.('button');if(b&&!b.closest('.edit-bar,.lang-switch,.cover')&&b.textContent.trim())state.textContent='Button words: Studio, Website, All words'});
 document.addEventListener('click',e=>{if(e.target.closest?.('.buy-price'))showToast('Prices are set in Studio, Beat library.')});
 /* Dots on the menu and the cards, for touch screens and the arrow keys. Everywhere else: hold Option and drag. */
 orderChanged=name=>{touch();state.textContent=name==='nav'?'Menu order changed, not saved':'Order changed, not saved'};
 for(const el of document.querySelectorAll('.main-nav>[data-sort],.opp-grid>[data-sort]')){
  const grip=document.createElement('button');grip.type='button';grip.className='menu-grip';grip.title='Drag to move';grip.setAttribute('aria-label','Move '+(el.querySelector('h3')||el).textContent.replace(/\d+/g,'').trim()+'. Drag, or use the arrow keys.');grip.innerHTML='<svg viewBox="0 0 10 16" fill="currentColor" aria-hidden="true"><circle cx="2.5" cy="3" r="1.4"/><circle cx="7.5" cy="3" r="1.4"/><circle cx="2.5" cy="8" r="1.4"/><circle cx="7.5" cy="8" r="1.4"/><circle cx="2.5" cy="13" r="1.4"/><circle cx="7.5" cy="13" r="1.4"/></svg>';el.prepend(grip);
  grip.onclick=e=>{e.preventDefault();e.stopPropagation()};
  grip.onkeydown=e=>{const step={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];if(!step)return;e.preventDefault();const kids=sortKids(el.parentElement),other=kids[kids.indexOf(el)+step];if(!other)return;moveBeside(el,other);sorted(el.parentElement)};
  grip.onpointerdown=e=>{if(e.button)return;e.preventDefault();e.stopPropagation();grip.focus({preventScroll:true});grip.setPointerCapture(e.pointerId);dragSort(el,e)}
 }
 /* Undo and redo while you edit: texts in both languages, photos, removed things, words and order. */
 const steps=[];let at=0,saved=null,snapWait;
 const orderNow=()=>({...firstOrder,...siteData.order}),whole=()=>structuredClone({items,blocks,lic:window.licenseDraft,words:mergeWords(siteData.words,wordChanges),order:{...orderNow(),...newOrder}});
 function arrows(){bar.querySelector('[data-step="-1"]').disabled=!at&&(!dirty||fromLocal&&steps.length===1&&!snapWait);bar.querySelector('[data-step="1"]').disabled=at>=steps.length-1}
 function snap(){clearTimeout(snapWait);snapWait=0;collect();const s=whole();if(!alike(s,steps[at])){steps.splice(at+1);steps.push(s);if(steps.length>100)steps.shift();at=steps.length-1}arrows()}
 function step(way){
  snap();if(!steps[at+way])return;const was=steps[at];at+=way;const s=structuredClone(steps[at]);document.activeElement?.blur();select(null);
  items=s.items;blocks=s.blocks;window.licenseDraft=s.lic;licDirty=!alike(s.lic,siteData.licenses||{});
  wordChanges={};const own=siteData.words||{};for(const k of new Set([...Object.keys(own),...Object.keys(s.words)]))if(!alike(own[k],s.words[k]))wordChanges[k]={sv:s.words[k]?.sv??(Object.hasOwn(SV,k)?SV[k]:k),en:s.words[k]?.en??k};WORDS=mergeWords(own,wordChanges);
  newOrder=alike(s.order,orderNow())?null:s.order;orderGroups(s.order);
  document.querySelectorAll('[data-lic]').forEach(el=>{el.textContent=licenseText(el.dataset.lic)});
  nodes.forEach((el,k)=>{el.classList.remove('edit-hidden');if(el.tagName!=='IMG')swapText(el,null,false,true);else if(was.items[k]?.media&&!items[k]?.media)el.src=firstSrc.get(el)});
  draft={items,blocks};dirty=!saved||!alike(steps[at],saved);window.applyEdits();arrows();
  const key=[...new Set([...Object.keys(was.items),...Object.keys(s.items)])].find(k=>!alike(was.items[k],s.items[k]))||[...was.blocks,...s.blocks].find(b=>!alike(was.blocks.find(x=>x.id===b.id),s.blocks.find(x=>x.id===b.id)))?.id,el=key&&(nodes.get(key)||blockEl(key));
  if(el){const r=el.getBoundingClientRect();if(r.height&&(r.top<90||r.bottom>innerHeight-110))el.scrollIntoView({block:'center',behavior:calm()?'instant':'smooth'});select(el)}
 }
 addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(!(e.metaKey||e.ctrlKey)||e.altKey||!['z','y'].includes(k)||k==='y'&&e.metaKey)return;e.preventDefault();step(e.shiftKey||k==='y'?1:-1)},true);
 document.addEventListener('beforeinput',e=>{if(/^history(Undo|Redo)$/.test(e.inputType)){e.preventDefault();step(e.inputType==='historyUndo'?-1:1)}},true);
 const text=el=>{el.contentEditable='true';el.spellcheck=false};
 /* You edit a copy. The page's own text waits untouched, so each language can be put back when you switch. */
 const begin=()=>{
  nodes.forEach((el,k)=>{if(el.tagName==='IMG')return;const own=swapped.get(el);if(!own||own.first!==el.firstChild)swapText(el,el.innerHTML,true);before.set(k,el.innerHTML);text(el)});
  blockStart.clear();document.querySelectorAll('.added-block[data-type=text]').forEach(el=>{blockStart.set(el.dataset.key,el.innerHTML);text(el)});
  bar.querySelectorAll('[data-l]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.l===LANG)))
 };
 const collect=()=>{
  nodes.forEach((el,k)=>{if(el.tagName!=='IMG'&&el.innerHTML!==before.get(k)){items[k]={...items[k],html:{...items[k]?.html,[LANG]:clean(el.innerHTML)}};before.set(k,el.innerHTML)}});
  const old=new Map(blocks.map(b=>[b.id,b]));
  blocks=[...document.querySelectorAll('.added-block')].map(el=>{const id=el.dataset.key;let p=el.previousElementSibling;while(p&&!p.dataset.key&&!p.querySelector('[data-key]'))p=p.previousElementSibling;const after=p?.dataset.key||p?.querySelector('[data-key]')?.dataset.key||'';
   if(el.dataset.type==='image')return {id,after,type:'image',layout:el.dataset.layout,media:el.querySelector('img').dataset.media};
   const html={...old.get(id)?.html};if(!Object.keys(html).length||el.innerHTML!==blockStart.get(id)){html[LANG]=clean(el.innerHTML);blockStart.set(id,el.innerHTML)}return {id,after,type:'text',html}})
 };
 window.beforeLang=()=>{collect();draft={items,blocks};document.activeElement?.blur();select(null);nodes.forEach(el=>{if(el.tagName!=='IMG')swapText(el,null,false,true)})};
 afterApply=()=>{begin();openWords();state.textContent=dirty?'Not saved':'Click a text or image'};

 const select=el=>{current?.classList.remove('edit-current');current=el;el?.classList.add('edit-current')};
 const target=t=>t.closest?.('.added-block')||t.closest?.('[data-key]');
 const imageAt=e=>document.elementsFromPoint(e.clientX,e.clientY).find(x=>x.tagName==='IMG'&&(x.dataset.key||x.closest('.added-block')));
 const choose=fn=>{pick=fn;file.value='';file.click()};
 const store=async f=>{if(f.size>25*1024*1024){showToast('Images must be 25 MB or smaller.');return null}try{return await storePostMedia(f)}catch{showToast('Could not upload the image. Try again.');return null}};
 file.onchange=()=>{if(file.files[0])pick?.(file.files[0])};
 document.addEventListener('click',e=>{if(e.target.closest('.edit-bar'))return;const a=e.target.closest('main a,.site-footer a,main button,.announcement a,.main-nav a,[data-word]');if(a)e.preventDefault();if(e.target.closest('.topbar'))return;
  const el=target(e.target),img=(!el||el.tagName==='IMG'||el.dataset.type==='image')?imageAt(e):null;if(!el&&!img)return;e.stopPropagation();const sel=img?img.closest('.added-block')||img:el,again=current===sel;select(sel);
  if(img&&again)choose(async f=>{const key=await store(f);if(!key)return;img.src=await getPostMediaUrl(key);if(img.dataset.key)items[img.dataset.key]={...items[img.dataset.key],media:key};else img.dataset.media=key;touch()});
  else if(img)state.textContent='Click the image again to replace it'},true);
 document.addEventListener('focusin',e=>{const el=target(e.target);if(el&&!e.target.closest('.edit-bar'))select(el)});
 document.addEventListener('input',e=>{if(target(e.target))touch()});
 document.addEventListener('paste',e=>{if(!target(e.target)&&!e.target.closest?.('[data-lic],[data-word]'))return;e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))});
 document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.closest?.('[data-lic],[data-word]')){e.preventDefault();e.target.blur()}else if(e.key==='Enter'&&target(e.target)){e.preventDefault();document.execCommand('insertLineBreak')}if((e.metaKey||e.ctrlKey)&&e.key==='s'){e.preventDefault();saveAll()}});
 addEventListener('beforeunload',e=>{if(dirty)e.preventDefault()});
 const needs=()=>{if(current)return true;showToast('Click a text or image on the page first.');return false};
 const insert=b=>{const el=place({...b,id:'b'+Date.now().toString(36)},current);if(b.type==='text'){text(el);el.focus()}select(el);el.scrollIntoView({block:'center',behavior:'smooth'});touch()};
 async function saveAll(){
  const button=bar.querySelector('[data-e=save]');button.disabled=true;state.textContent='Saving…';
  collect();
  try{for(const x of [...Object.values(items),...blocks])if(x.media)x.media=await moveLocalMedia(x.media);const data={items,blocks};await asOne('Changed the page {name}',{name:{home:'Home',news:'News',about:'About',book:'Book',collab:'Collab',artists:'Artists',plugins:'Plugins'}[page]||'Beats',own:1},async()=>{await saveSite(page,data);if(licDirty){const gone=Object.keys(siteData.licenses||{}).filter(k=>!(k in licenseDraft)).map(k=>[k,undefined]);await saveSite('licenses',{...siteData.licenses,...licenseDraft,...Object.fromEntries(gone)});licDirty=false}if(Object.keys(wordChanges).length){await saveSite('words',mergeWords(siteData.words,wordChanges));wordChanges={}}if(newOrder){const order=newOrder;await saveSite('order',{...siteData.order,...order});if(newOrder===order)newOrder=null}});draft=null;d=data;const all=load('edits',{});delete all[page];save('edits',all);dirty=false;snap();saved=steps[at];state.textContent='Saved';showToast(tr('Saved in your own version.'))}catch(e){console.error(e);state.textContent='Not saved';showToast('Could not save. Check your connection and try again.')}button.disabled=false}
 bar.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault()};
 begin();openWords();collect();steps.push(whole());if(!fromLocal)saved=steps[0];arrows();
 if(peeked){
  if(peeked.spot?.q?.startsWith('.topbar'))openMenu(true);
  const close=bar.querySelector('a');close.href=here()+'?lang='+LANG+keepBeat;close.addEventListener('click',()=>{close.href=here()+'?lang='+LANG+keepBeat;sessionStorage.setItem(PEEK,JSON.stringify({page,back:true,y:scrollY}))});
  const el=peeked.key&&nodes.get(peeked.key),go=()=>scrollTo({top:el?scrollY+el.getBoundingClientRect().top-peeked.top:peeked.y,behavior:'instant'});go();
  const list=peeked.spot?document.querySelectorAll(peeked.spot.q):[],spot=el||list[peeked.spot?.n]||list[0];if(spot){if(spot.isContentEditable)spot.focus({preventScroll:true});if(el)select(el)}
  document.fonts.ready.then(go)
 }
 /* A short press on Option closes the editor again, at the same place on the page. Option together with another key or the mouse still works as usual, and unsaved changes are asked about first. */
 let tap=0;addEventListener('keydown',e=>{if(!e.repeat)tap=e.key==='Alt'&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey?performance.now():0},true);
 for(const type of ['pointerdown','blur'])addEventListener(type,()=>{tap=0},true);
 addEventListener('keyup',e=>{if(e.key!=='Alt'||!tap||performance.now()-tap>600)return;tap=0;e.preventDefault();jump(here()+'?lang='+LANG+keepBeat,{back:true,y:scrollY})},true);
 bar.onclick=async e=>{const l=e.target.closest('[data-l]')?.dataset.l;if(l){setLang(l);return}const way=e.target.closest('[data-step]')?.dataset.step;if(way){step(Number(way));return}const c=e.target.closest('[data-e]')?.dataset.e;if(!c)return;
  if(c==='save')saveAll();
  else if(c==='reset'){if(!confirm('Remove your own unpublished changes on this page? The public site stays as it is.'))return;try{await dropMine(page);const all=load('edits',{});delete all[page];save('edits',all);dirty=false;location.reload()}catch{showToast('Could not reset the page. Try again.')}}
  else if(!needs())return;
  else if(c==='bold'||c==='italic'){document.execCommand(c);touch()}
  else if(c==='link'){const url=prompt('Link address','https://');if(url&&/^(https?:|mailto:|tel:)/i.test(url)){document.execCommand('createLink',false,url);touch()}}
  else if(c==='text')insert({type:'text',html:{[LANG]:'New text'}});
  else if(c==='image')choose(async f=>{const media=await store(f);if(media)insert({type:'image',media,layout:'wide'})});
  else if(c==='layout'){if(current.dataset.type!=='image'){showToast('Pick an image you have added.');return}const l=['wide','medium','small'];current.dataset.layout=l[(l.indexOf(current.dataset.layout)+1)%3];touch()}
  else if(c==='remove'){if(current.classList.contains('added-block'))current.remove();else{items[current.dataset.key]={...items[current.dataset.key],hidden:true};current.classList.add('edit-hidden')}select(null);touch()}};
}
})();
