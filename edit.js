/* Edit the site in place: open any page with ?edit (Studio > Website). Text keeps the page's own typography. */
(()=>{
const page=document.body.dataset.page,editing=new URLSearchParams(location.search).has('edit');
const SKIP='form,.featured-grid,.beat-grid,.journal-grid,.calendar,.library-controls,.library-bottom,.ticker,.book-sent,.listen-pill,.edit-bar';
const hash=s=>{let h=5381;for(const c of s.replace(/\s+/g,' ').trim())h=(h*33^c.codePointAt(0))>>>0;return h.toString(36)};
const english=el=>{const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let t='';while(w.nextNode())t+=langSource.get(w.currentNode)??w.currentNode.nodeValue;return t};
const nodes=new Map(),add=(el,base)=>{let k=base,n=2;while(nodes.has(k))k=base+'-'+n++;nodes.set(k,el);el.dataset.key=k};
document.querySelectorAll('main :is(h1,h2,h3,p,li,small,.eyebrow,.library-note,.about-stats b,.about-stats span,.manifesto>span,.newsletter-scribble),.site-footer p').forEach(el=>{if(!el.closest(SKIP)&&!el.querySelector('svg,img,button,input')&&el.textContent.trim())add(el,'t'+hash(english(el)))});
document.querySelectorAll('main :is(a.button,a.text-link)').forEach(a=>{const t=[...a.childNodes].find(n=>n.nodeType===3&&n.data.trim());if(a.closest(SKIP)||!t)return;const s=document.createElement('span');s.className='edit-label';t.before(s);s.append(t);s.after(' ');add(s,'l'+hash(english(s)))});
document.querySelectorAll('main img').forEach(el=>{if(!el.closest(SKIP))add(el,'i'+hash(el.getAttribute('src').split('?')[0]))});
const OK=new Set(['B','STRONG','I','EM','BR','SPAN','A','U']);
function clean(html){const d=new DOMParser().parseFromString(String(html||''),'text/html');[...d.body.querySelectorAll('*')].forEach(el=>{if(['SCRIPT','STYLE','TEMPLATE','IFRAME'].includes(el.tagName)){el.remove();return}if(!OK.has(el.tagName)){el.replaceWith(...el.childNodes);return}const href=el.getAttribute('href'),cls=el.tagName==='SPAN'&&el.getAttribute('class');[...el.attributes].forEach(a=>el.removeAttribute(a.name));if(cls)el.className=cls;if(el.tagName==='A'&&/^(https?:|mailto:|tel:|[a-z0-9-]+\.html)/i.test(href||''))el.setAttribute('href',href)});return d.body.innerHTML}
/* Edits made before the server was connected are offered as an unsaved start. */
let draft=null,afterApply=null;
const local=()=>editing&&!siteData[page]&&load('edits',{})[page],read=()=>draft||local()||siteData[page]||{items:{},blocks:[]};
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
function startEditing(d,fromLocal){
 let current=null,dirty=fromLocal,pick=null;const items=structuredClone(d.items),before=new Map(),blockStart=new Map();let blocks=structuredClone(d.blocks||[]);document.body.classList.add('is-editing');
 const bar=document.createElement('div');bar.className='edit-bar';bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Edit page');
 bar.innerHTML=`<div class="edit-lang" role="group" aria-label="Language to edit"><button data-l="sv">Svenska</button><button data-l="en">English</button></div><span id="edit-state">Click a text or image</span><button data-e="bold"><b>B</b></button><button data-e="italic"><i>I</i></button><button data-e="link">Link</button><button data-e="text">+ Text</button><button data-e="image">+ Image</button><button data-e="layout">Image size</button><button data-e="remove">Remove</button><button data-e="reset">Reset page</button><a href="studio.html?panel=website">Close</a><button data-e="save" class="is-main">Save</button><input type="file" accept="image/*" hidden/>`;
 document.body.append(bar);const file=bar.querySelector('input'),state=bar.querySelector('#edit-state');if(fromLocal)state.textContent='Older changes, not saved';
 const touch=()=>{dirty=true;state.textContent='Not saved'};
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
 document.addEventListener('click',e=>{if(e.target.closest('.edit-bar'))return;const a=e.target.closest('main a,.site-footer a,main button,.announcement a,.main-nav a,[data-word]');if(a)e.preventDefault();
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
  try{for(const x of [...Object.values(items),...blocks])if(x.media)x.media=await moveLocalMedia(x.media);const data={items,blocks};await saveSite(page,data);if(licDirty){await saveSite('licenses',{...siteData.licenses,...licenseDraft});licDirty=false}if(Object.keys(wordChanges).length){await saveSite('words',mergeWords(siteData.words,wordChanges));wordChanges={}}draft=null;d=data;const all=load('edits',{});delete all[page];save('edits',all);dirty=false;state.textContent='Saved';showToast('Saved. Visitors see it now.')}catch(e){console.error(e);state.textContent='Not saved';showToast('Could not save. Check your connection and try again.')}button.disabled=false}
 bar.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault()};
 begin();openWords();
 bar.onclick=async e=>{const l=e.target.closest('[data-l]')?.dataset.l;if(l){setLang(l);return}const c=e.target.closest('[data-e]')?.dataset.e;if(!c)return;
  if(c==='save')saveAll();
  else if(c==='reset'){if(!confirm('Remove all your changes on this page?'))return;try{await saveSite(page,{items:{},blocks:[]});const all=load('edits',{});delete all[page];save('edits',all);dirty=false;location.reload()}catch{showToast('Could not reset the page. Try again.')}}
  else if(!needs())return;
  else if(c==='bold'||c==='italic'){document.execCommand(c);touch()}
  else if(c==='link'){const url=prompt('Link address','https://');if(url&&/^(https?:|mailto:|tel:)/i.test(url)){document.execCommand('createLink',false,url);touch()}}
  else if(c==='text')insert({type:'text',html:{[LANG]:'New text'}});
  else if(c==='image')choose(async f=>{const media=await store(f);if(media)insert({type:'image',media,layout:'wide'})});
  else if(c==='layout'){if(current.dataset.type!=='image'){showToast('Pick an image you have added.');return}const l=['wide','medium','small'];current.dataset.layout=l[(l.indexOf(current.dataset.layout)+1)%3];touch()}
  else if(c==='remove'){if(current.classList.contains('added-block'))current.remove();else{items[current.dataset.key]={...items[current.dataset.key],hidden:true};current.classList.add('edit-hidden')}select(null);touch()}};
}
})();
