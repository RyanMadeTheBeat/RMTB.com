/* Undo for the people who run the site. Loaded only when signed in. Everything that is saved passes through here and is kept
   in a list in this browser, one list per person, so it can be put back later, also after a reload.
   Undoing only puts back what that change touched. Anything changed afterwards stays. */
(()=>{
const me=(()=>{try{return JSON.parse(localStorage.getItem('sb-'+new URL(CLOUD.url).hostname.split('.')[0]+'-auth-token')).user.id}catch{return 'me'}})();
const KEY='undo-'+me,FRESH='ryanbeats-undo-fresh',MOST=40,SIZE=1500000,copy=x=>x===undefined?undefined:structuredClone(x);
const list=()=>{const l=load(KEY,[]);return Array.isArray(l)?l:[]};
function keep(l){l=l.slice(0,MOST);while(l.length>1&&JSON.stringify(l).length>SIZE)l.pop();for(;;)try{localStorage.setItem('ryanbeats-'+KEY,JSON.stringify(l));break}catch{if(!l.length)break;l.pop()}paint()}
let quiet=0,group=null,fresh=null,busy=false;
const PAGES={home:'Home',library:'Beats',beats:'Beats',beat:'Beats',news:'News',about:'About',book:'Book',collab:'Collab',artists:'Artists'};
const siteLabel=page=>({'artist-list':['Changed the artists'],order:['Changed the order on the site'],words:['Changed words on the site'],licenses:['Changed the words by the buy buttons'],settings:['Changed the text on the home page']}[page]||['Changed the page {name}',{name:PAGES[page]||page,own:1}]);
function commit(label,vars,steps){
 if(!steps.length)return;const e={id:crypto.randomUUID(),at:Date.now(),label,vars,steps};keep([e,...list()]);
 if(document.body.classList.contains('is-editing'))return;
 offer(e.id,false);setTimeout(()=>{if(fresh?.id===e.id&&!fresh.shown)showToast(say(e))},500)
}
function record(step,[label,vars]){if(quiet)return;if(alike(step.before??null,step.after??null))return;if(group)group.push(step);else commit(label,vars,[step])}
/* Several saves that belong together become one line in the list. */
asOne=async(label,vars,fn)=>{if(group||quiet)return fn();const mine=group=[];try{return await fn()}finally{group=null;commit(label,vars,mine)}};
const hush=async fn=>{quiet++;try{return await fn()}finally{quiet--}};

const raw={saveSite,dropMine,changePublic,publishMine,updateBeat,addBeat,removeBeat,savePost,removePost,dropMedia,showToast};
saveSite=async(page,data)=>{const before=copy(siteData[page]??{});await hush(()=>raw.saveSite(page,data));record({kind:'site',page,before,after:copy(siteData[page]??{})},siteLabel(page))};
dropMine=async page=>{
 if(quiet||group?.publish)return raw.dropMine(page);
 const pages=page?[page]:Object.keys(mine),before=pages.map(p=>copy(siteData[p]??{}));await raw.dropMine(page);
 commit('Removed my changes',null,pages.map((p,i)=>({kind:'site',page:p,before:before[i],after:copy(siteData[p]??{})})).filter(s=>!alike(s.before,s.after)))
};
changePublic=async(page,make)=>{let before;const after=await raw.changePublic(page,d=>{before=copy(d);return make(d)});record({kind:'public',page,before,after:copy(after)},page==='licenses'?['Changed the price of Exclusive']:siteLabel(page));return after};
publishMine=async ask=>{const steps=group=Object.assign([],{publish:true});try{return await raw.publishMine(ask)}finally{group=null;commit('Published my changes',null,[...steps])}};
const rowOf=b=>b&&{...fromBeat(b),created_at:b.created},pick=(o,k)=>Object.fromEntries(k.map(x=>[x,o[x]??null]));
updateBeat=async(id,changes)=>{
 const old=beats.find(b=>b.id===id),now=await raw.updateBeat(id,changes);
 if(old){const a=rowOf(old),b=rowOf(now),k=Object.keys(b).filter(x=>x!=='created_at'&&!alike(a[x]??null,b[x]??null)),name=now.title,one=x=>k.length===1&&k[0]===x;
  record({kind:'beat',id,before:pick(a,k),after:pick(b,k)},[one('status')?(now.status==='live'?'Put {name} in the store':'Hid {name} from the store'):one('cover_url')?'Changed the cover on {name}':one('position')?'Moved {name}':'Changed {name}',{name}])}
 return now
};
addBeat=async b=>{const n=await raw.addBeat(b);record({kind:'beatrow',id:n.id,before:null,after:rowOf(n)},['Added {name}',{name:n.title}]);return n};
removeBeat=async id=>{const b=beats.find(x=>x.id===id);await raw.removeBeat(id);if(b)record({kind:'beatrow',id,before:rowOf(b),after:null},['Removed {name}',{name:b.title}])};
savePost=async p=>{const old=copy(posts.find(x=>x.id===p.id)??null);await raw.savePost(p);record({kind:'post',id:p.id,before:old,after:JSON.parse(JSON.stringify(p))},[old?'Changed the post {name}':'Wrote the post {name}',{name:p.title}])};
removePost=async id=>{const p=copy(posts.find(x=>x.id===id));await raw.removePost(id);if(p)record({kind:'post',id,before:p,after:null},['Removed the post {name}',{name:p.title}])};
/* A file that can still be brought back is not thrown away. */
dropMedia=async url=>{if(url&&JSON.stringify(list()).includes(JSON.stringify(url)))return;return raw.dropMedia(url)};

/* ---- Putting back ---- */
async function newest(steps){
 const c=await cloud(),need=k=>steps.some(s=>s.kind===k),rows={};
 if(need('beat')||need('beatrow'))rows.beats=new Map(cloudOk(await c.from('beats').select('*')).map(r=>[r.id,r]));
 if(need('post'))rows.posts=new Map(cloudOk(await c.from('posts').select('id,status,data')).map(r=>[r.id,toPost(r)]));
 return rows
}
async function run(e,redo){
 const order=redo?e.steps:[...e.steps].reverse(),rows=await newest(order),ends=s=>redo?[s.before,s.after]:[s.after,s.before];
 /* Changed again since then? Then ask, so nothing newer disappears by surprise. */
 const later=order.some(s=>{const [from]=ends(s);if(s.kind==='beat'){const r=rows.beats.get(s.id);return r&&Object.keys(from).some(k=>k!=='position'&&!alike(r[k]??null,from[k]??null))}if(s.kind==='post'){const p=rows.posts.get(s.id)??null;return !alike(JSON.parse(JSON.stringify(p)),JSON.parse(JSON.stringify(from)))}if(s.kind==='beatrow'&&from){const r=rows.beats.get(s.id);return r&&Object.keys(from).some(k=>!['position','created_at'].includes(k)&&!alike(r[k]??null,from[k]??null))}return false});
 if(later&&!confirm(tr('This has been changed again since then. Go on anyway?')))return false;
 if(order.some(s=>s.kind==='beat'&&!rows.beats.has(s.id))){raw.showToast(tr('That beat is removed. Bring the beat back first.'));return false}
 await hush(async()=>{const c=await cloud();
  for(const s of order){const [from,to]=ends(s);
   if(s.kind==='site')await raw.saveSite(s.page,mergeSite(from,to,siteData[s.page]??{})??{});
   else if(s.kind==='public'){
    await raw.changePublic(s.page,d=>mergeSite(from,to,d)??{});mixSite();
    /* What was published goes back to the own version, so the work is not lost. */
    if(e.label==='Published my changes'&&!seesPublic())await raw.saveSite(s.page,redo?siteData[s.page]??{}:mergeSite(to,from,publicSite[s.page]??{})??{})
   }
   else if(s.kind==='beat')await raw.updateBeat(s.id,to);
   else if(s.kind==='beatrow'){if(!to)await raw.removeBeat(s.id);else if(!rows.beats.has(s.id))cloudOk(await c.from('beats').insert(to))}
   else if(s.kind==='post'){if(to)await raw.savePost(to);else await raw.removePost(s.id)}
  }});
 return true
}
async function flip(id){
 const e=list().find(x=>x.id===id);if(!e||busy)return;const redo=!!e.undone;
 if(e.steps.some(s=>s.kind==='site')&&(!mineReady||seesPublic())){raw.showToast(tr('Show your own version first, then undo.'));return}
 if(!redo&&e.label==='Published my changes'&&!confirm(tr('Take back what you published? Visitors see the site as it was before. Your changes stay in your own version.')))return;
 busy=true;paint();
 try{
  if(!await run(e,redo))return;
  keep(list().map(x=>x.id===id?{...x,undone:!redo}:x));const note=redo?'Done again.':'Undone.';offer(id,!redo);
  if(document.body.dataset.page==='studio'){
   await Promise.all([loadAllBeats(),loadAllPosts()]);if(siteData.settings)settings={...settings,...siteData.settings};
   if(!$('#beat-form,#post-form')&&!(typeof wordEdits==='object'&&wordEdits.size)&&['beats','news','website','artists','appearance','overview'].includes(activePanel))renderAdmin(activePanel);
   document.dispatchEvent(new Event('storechange'));box?.close();showToast(tr(note))
  }else{sessionStorage.setItem('ryanbeats-note',note);location.reload()}
 }catch(err){console.error(err);raw.showToast(tr('Could not undo. Check your connection and try again.'))}
 finally{busy=false;paint()}
}

/* ---- The button in the message, and the list ---- */
const say=e=>tr(e.label,e.vars&&{...e.vars,...(e.vars.own&&{name:tr(e.vars.name)})});
function offer(id,undone){fresh={id,undone,at:Date.now(),shown:false};sessionStorage.setItem(FRESH,JSON.stringify(fresh))}
function button(){
 const t=$('#toast');if(!fresh||Date.now()-fresh.at>9000||!t)return;const id=fresh.id,b=document.createElement('button');b.type='button';b.textContent=tr(fresh.undone?'Redo':'Undo');b.onclick=()=>{t.classList.remove('show');flip(id)};
 t.append(b);fresh.shown=true;sessionStorage.removeItem(FRESH);fresh=null;clearTimeout(toastTimer);const hide=()=>{toastTimer=setTimeout(()=>{if(t.matches(':hover,:focus-within'))hide();else t.classList.remove('show')},7000)};hide()
}
showToast=message=>{raw.showToast(message);button()};
const when=at=>{const d=new Date(at),day=new Date().toDateString()===d.toDateString(),l=LANG==='sv'?'sv-SE':'en-GB',time=d.toLocaleTimeString(l,{hour:'2-digit',minute:'2-digit'});return day?time:d.toLocaleDateString(l,{day:'numeric',month:'short'})+' '+time};
let box;
function paint(){
 const l=list();$('.undo-toggle')?.classList.toggle('is-empty',!l.length);if(!box?.open)return;
 box.innerHTML=`<header><h2>${tr('Latest changes')}</h2><button type="button" class="undo-close" aria-label="${tr('Close')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>
 ${l.length?`<ul>${l.map(e=>`<li class="${e.undone?'is-undone':''}"><div><b>${escapeHtml(say(e))}</b><small>${escapeHtml(when(e.at))}${e.undone?' · '+tr('Undone'):''}</small></div><button type="button" data-flip="${escapeHtml(e.id)}" ${busy?'disabled':''}>${tr(e.undone?'Redo':'Undo')}</button></li>`).join('')}</ul>`:`<p>${tr('Nothing to undo yet. What you change from now on shows up here.')}</p>`}
 <footer>${tr('The list is kept in this browser and shows your own changes.')}</footer>`
}
function open(){
 if(!box){box=document.createElement('dialog');box.className='undo-dialog';box.setAttribute('aria-label',tr('Latest changes'));document.body.append(box);box.onclick=e=>{if(e.target===box||e.target.closest('.undo-close')){box.close();return}const id=e.target.closest('[data-flip]')?.dataset.flip;if(id)flip(id)}}
 if(!box.open)box.showModal();paint();(box.querySelector('[data-flip]')||box.querySelector('.undo-close')).focus()
}
if(!new URLSearchParams(location.search).has('edit')){
 const b=document.createElement('button');b.type='button';b.className='icon-btn undo-toggle';const name=()=>{b.title=tr('Latest changes');b.setAttribute('aria-label',b.title)};name();document.addEventListener('langchange',()=>{name();paint()});
 b.innerHTML='<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 5 4.5 9l4 4"/><path d="M4.5 9H14a5 5 0 0 1 0 10H8"/></svg>';b.onclick=open;$('.search-toggle').before(b);paint();
 addEventListener('storage',e=>{if(e.key==='ryanbeats-'+KEY)paint()});
 addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='z'&&!e.defaultPrevented&&!e.target.closest?.('input,textarea,select,[contenteditable],#admin-content .cover-maker')&&!document.querySelector('dialog[open]')){e.preventDefault();open()}});
 try{const f=JSON.parse(sessionStorage.getItem(FRESH));if(f&&Date.now()-f.at<9000){fresh=f;if($('#toast')?.classList.contains('show'))button()}else sessionStorage.removeItem(FRESH)}catch{}
}
})();
