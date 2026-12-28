/* Studio > Website > All words: every menu, button, form and message on the site, in both languages.
   Only what differs from the built-in text is saved, as "words" in site_content. */
const wordEdits=new Map();
const hiddenWords=()=>new Set([...Object.values(LICENSE_TEXT),'MP3 lease','WAV lease','Unlimited lease','Custom license','Choose license +','MAKE IT YOURS','License terms are shown before purchase.','{title} added to cart','Instant delivery','MP3 file · 10,000 streams · 1 music video','WAV + MP3 · 50,000 streams · 1 music video','WAV + MP3 + stems · unlimited streaming','Custom agreement · confirm terms with the seller']);
const builtIn=(key,l)=>l==='sv'&&Object.hasOwn(SV,key)?SV[key]:key;
const wordNow=(key,l)=>wordEdits.get(key)?.[l]??siteData.words?.[key]?.[l]??builtIn(key,l);
const placeholders=t=>[...new Set(t.match(/\{\w+\}/g)||[])];
const missingIn=(key,l)=>placeholders(key).filter(p=>!wordNow(key,l).includes(p));
function renderWords(host){
 const hidden=hiddenWords(),keys=[...new Set([...SAME,...Object.keys(SV)])].filter(k=>!hidden.has(k));let all=false;
 const box=document.createElement('section');box.className='words';
 box.innerHTML=`<div class="admin-section-head"><div><h3>All words</h3><p>Menus, buttons, forms, the cart, the checkout and every message. Search for the words you see on the site. Texts you have already changed on a page are changed on that page.</p></div></div><label class="words-search">Search<input type="search" id="word-search" placeholder="For example: Book, varukorg, Send request"/></label><p id="word-count" role="status"></p><ul class="word-list admin-form"></ul><button type="button" class="plain-button" id="word-more"></button><div class="word-foot"><span id="word-note" role="status"></span><button type="button" class="admin-action" id="word-save">SAVE</button></div>`;
 host.append(box);
 const q=s=>box.querySelector(s),list=q('.word-list'),search=q('#word-search');
 const field=(key,l)=>{const v=wordNow(key,l),name=l==='sv'?'Svenska':'English';return `<label>${name}${Math.max(v.length,key.length)>60?`<textarea data-l="${l}" rows="3">${escapeHtml(v)}</textarea>`:`<input data-l="${l}" value="${escapeHtml(v)}"/>`}</label>`};
 const foot=()=>{const n=wordEdits.size;q('#word-save').disabled=!n;q('#word-save').textContent=n?`SAVE ${n} ${n===1?'CHANGE':'CHANGES'}`:'SAVE'};
 const mark=(li,key)=>{const bad=['sv','en'].flatMap(l=>missingIn(key,l).map(p=>`${l==='sv'?'Svenska':'English'}: keep ${p}, the site fills it in.`));li.querySelector('.word-help').textContent=bad.join(' ');li.querySelector('[data-word-reset]').hidden=['sv','en'].every(l=>wordNow(key,l)===builtIn(key,l));for(const f of li.querySelectorAll('[data-l]'))f.setAttribute('aria-invalid',String(!!missingIn(key,f.dataset.l).length))};
 const draw=()=>{
  const s=search.value.trim().toLowerCase(),hits=keys.filter(k=>!s||[k,wordNow(k,'sv'),wordNow(k,'en')].some(t=>t.toLowerCase().includes(s))),shown=all?hits:hits.slice(0,20);
  list.innerHTML=shown.map(k=>`<li class="word-row" data-word="${escapeHtml(k)}">${field(k,'sv')}${field(k,'en')}<p class="word-help"></p><button type="button" class="plain-button" data-word-reset>Use the original</button></li>`).join('');
  for(const li of list.children)mark(li,li.dataset.word);
  q('#word-count').textContent=hits.length?`${hits.length} ${hits.length===1?'text':'texts'}${s?' found':''}`:'Nothing found. Is it a heading or paragraph? Then click it on the page above.';
  q('#word-more').hidden=shown.length===hits.length;q('#word-more').textContent=`Show all ${hits.length}`;foot()
 };
 search.oninput=()=>{all=false;draw()};q('#word-more').onclick=()=>{all=true;draw()};
 list.oninput=e=>{const li=e.target.closest('[data-word]'),l=e.target.dataset.l;if(!l)return;const key=li.dataset.word;wordEdits.set(key,{...wordEdits.get(key),[l]:e.target.value});q('#word-note').textContent='';mark(li,key);foot()};
 list.onclick=e=>{if(!e.target.closest('[data-word-reset]'))return;const li=e.target.closest('[data-word]'),key=li.dataset.word;wordEdits.set(key,{sv:builtIn(key,'sv'),en:builtIn(key,'en')});for(const f of li.querySelectorAll('[data-l]'))f.value=builtIn(key,f.dataset.l);mark(li,key);foot();li.querySelector('[data-l]').focus()};
 q('#word-save').onclick=async e=>{
  const bad=[...wordEdits.keys()].find(k=>missingIn(k,'sv').length||missingIn(k,'en').length);
  if(bad){search.value=bad;all=false;draw();q('#word-note').textContent='This text lost a part in {brackets}. Put it back, then save.';return}
  e.target.disabled=true;q('#word-note').textContent='Saving…';
  const saving=new Map(wordEdits),words=mergeWords(siteData.words,Object.fromEntries(saving));
  try{await saveSite('words',words);for(const [k,v] of saving)if(wordEdits.get(k)===v)wordEdits.delete(k);q('#word-note').textContent='Saved. Visitors see it now.';if(box.isConnected&&!list.contains(document.activeElement))draw()}
  catch(err){console.error(err);q('#word-note').textContent='Could not save. Check your connection and try again.'}foot()
 };
 draw()
}
addEventListener('beforeunload',e=>{if(wordEdits.size)e.preventDefault()});
