/* Connection to Supabase. The publishable key is meant to be public: the database rules decide who may do what. */
const CLOUD={url:'https://kveggueubtzguhxsdwwz.supabase.co',key:'sb_publishable_oTt6xAlr5eLEqrr6NSt2Wg_px6o8ifd'};
const MEDIA_BASE=CLOUD.url+'/storage/v1/object/public/media/';
async function cloudFetch(path,body){
 const r=await fetch(`${CLOUD.url}/rest/v1/${path}`,{method:body?'POST':'GET',headers:{apikey:CLOUD.key,...(body&&{'content-type':'application/json'})},body:body&&JSON.stringify(body),signal:AbortSignal.timeout(8000)});
 const data=await r.json().catch(()=>null);if(!r.ok)throw new Error(data?.message||String(r.status));return data
}
/* The full library is only loaded where someone signs in: the Studio and the page editor. */
let cloudReady;
function cloud(){return cloudReady??=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='assets/vendor/supabase-2.121.0.js';s.onload=()=>resolve(supabase.createClient(CLOUD.url,CLOUD.key));s.onerror=()=>{cloudReady=undefined;reject(new Error('library'))};document.head.append(s)})}
const cloudOk=r=>{if(r.error)throw r.error;return r.data};
async function isAdmin(){const c=await cloud(),{data:{session}}=await c.auth.getSession();return !!session&&cloudOk(await c.rpc('is_admin'))===true}

/* Website texts, covers and store settings: one row per page. The last copy is kept for quick starts.
   publicSite is what visitors see. Everyone in the team also has an own version (mine): only what that person has changed,
   with the public text it started from. Nothing in it reaches visitors, or anyone else in the team, until it is published. */
let siteData={},publicSite={},mine={},mineReady=false,siteReady=false;
const VIEW='ryanbeats-view',signedInHere=()=>{try{return !!localStorage.getItem('sb-'+new URL(CLOUD.url).hostname.split('.')[0]+'-auth-token')}catch{return false}};
const seesPublic=()=>{try{return sessionStorage.getItem(VIEW)==='public'&&!new URLSearchParams(location.search).has('edit')&&document.body.dataset.page!=='studio'}catch{return false}};
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),alike=(a,b)=>{if(a===b)return true;if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((x,i)=>alike(x,b[i]));if(!plain(a)||!plain(b))return false;const k=Object.keys(a);return k.length===Object.keys(b).length&&k.every(x=>Object.hasOwn(b,x)&&alike(a[x],b[x]))};
/* Puts one person's changes on top of the public site. Only what they changed since "base" counts. If both changed the same thing, theirs is used and clash is told. */
function mergeSite(base,own,pub,clash=()=>{}){
 if(alike(own,base))return pub;if(alike(pub,base)||alike(pub,own))return own;
 if(plain(own)&&plain(pub)){const b=plain(base)?base:{},out={};for(const k of new Set([...Object.keys(pub),...Object.keys(own)])){const v=mergeSite(b[k],own[k],pub[k],clash);if(v!==undefined)out[k]=v}return out}
 const blocks=x=>Array.isArray(x)&&x.every(b=>plain(b)&&b.id);
 if(blocks(own)&&blocks(pub)){
  const by=x=>new Map((blocks(x)?x:[]).map(b=>[b.id,b])),B=by(base),O=by(own),P=by(pub),out=[];
  for(const b of own){const v=mergeSite(B.get(b.id),b,P.get(b.id),clash);if(v!==undefined)out.push(v)}
  for(const b of pub)if(!O.has(b.id)){const v=mergeSite(B.get(b.id),undefined,b,clash);if(v!==undefined)out.push(v)}
  return out
 }
 clash();return own
}
function mixSite(){siteData={...publicSite};if(mineReady&&!seesPublic())for(const [page,v] of Object.entries(mine)){const d=mergeSite(v.base,v.data,publicSite[page]??{});if(d!==undefined)siteData[page]=d}save('site',siteData);save('site-for',siteFor())}
/* The kept copy only counts for the same kind of visit: signed in or not, own version or the public one. */
const siteFor=()=>`${signedInHere()} ${seesPublic()}`;
async function loadMine(){
 mine={};mineReady=false;if(!signedInHere())return;
 if(await isAdmin()){mine=Object.fromEntries(cloudOk(await (await cloud()).from('site_versions').select('page,data,base')).map(r=>[r.page,{data:r.data,base:r.base}]));mineReady=true;loadUndo()}
}
/* Undo comes along only for the people who run the site. See undo.js. */
var asOne=(label,vars,fn)=>fn();
let undoAsked=false;
function loadUndo(){if(undoAsked)return;undoAsked=true;const s=document.createElement('script');s.src='undo.js?v=1';document.head.append(s)}
async function loadSite(){
 const own=loadMine().catch(e=>console.warn('Own version not loaded',e));
 try{publicSite=Object.fromEntries((await cloudFetch('site_content?select=page,data')).map(r=>[r.page,r.data]))}catch(e){console.warn('Site content not loaded',e);mineReady=false;await own;mineReady=false;siteData=load('site',{});return}
 await own;mixSite();siteReady=true
}
/* Saves in the person's own version. */
async function saveSite(page,data){
 if(!mineReady||!siteReady||seesPublic())throw new Error('Own version not loaded');
 const base=publicSite[page]??{};
 if(alike(data,base)){await dropMine(page);return}
 cloudOk(await (await cloud()).from('site_versions').upsert({page,data,base,updated_at:new Date().toISOString()}));mine[page]={data,base};mixSite();window.drawVersion?.()
}
async function dropMine(page){const c=await cloud(),{data:{session}}=await c.auth.getSession();let q=c.from('site_versions').delete().eq('user_id',session.user.id);if(page)q=q.eq('page',page);cloudOk(await q);if(page)delete mine[page];else mine={};mixSite();window.drawVersion?.()}
/* Changes a public row, and starts over from the newest text if someone else was quicker. */
async function changePublic(page,make){
 const c=await cloud();
 for(let n=0;n<4;n++){
  const row=cloudOk(await c.from('site_content').select('data,updated_at').eq('page',page).maybeSingle()),data=make(row?.data??{}),at=new Date().toISOString();
  const r=row?await c.from('site_content').update({data,updated_at:at}).eq('page',page).eq('updated_at',row.updated_at).select('page'):await c.from('site_content').insert({page,data,updated_at:at}).select('page');
  if(r.error&&r.error.code!=='23505')throw r.error;if(!r.error&&r.data.length){publicSite[page]=data;return data}
 }
 throw new Error('Busy')
}
/* What the whole store shares, like the price: straight to the public site. */
async function saveShared(page,changes){await changePublic(page,d=>({...d,...changes}));mixSite()}
/* Looks at the newest public site first, so nobody is overwritten without being asked. */
async function publishMine(ask){
 if(!mineReady)throw new Error('Own version not loaded');await loadMine();if(!mineReady)throw new Error('Own version not loaded');
 publicSite=Object.fromEntries((await cloudFetch('site_content?select=page,data')).map(r=>[r.page,r.data]));let clashes=0;
 for(const [page,v] of Object.entries(mine))mergeSite(v.base,v.data,publicSite[page]??{},()=>clashes++);
 if(!await ask(clashes)){mixSite();return false}
 for(const [page,v] of Object.entries({...mine})){await changePublic(page,d=>mergeSite(v.base,v.data,d)??{});await dropMine(page)}
 return true
}

const toPost=r=>({...r.data,id:r.id,status:r.status});
async function loadPosts(){try{posts=(await cloudFetch('posts?select=id,status,data&status=eq.live&order=published_on.desc,data->>created.desc')).map(toPost);save('news',posts)}catch(e){console.warn('News not loaded',e);posts=load('news',[])}}
async function loadAllPosts(){posts=cloudOk(await (await cloud()).from('posts').select('id,status,data').order('published_on',{ascending:false}).order('data->>created',{ascending:false})).map(toPost)}
async function savePost({id,status,...data}){cloudOk(await (await cloud()).from('posts').upsert({id,status,data}))}
async function removePost(id){cloudOk(await (await cloud()).from('posts').delete().eq('id',id))}

/* Photos are scaled down before upload so pages stay fast. */
async function shrinkImage(file){
 if(!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type))return file;
 let bmp;try{bmp=await createImageBitmap(file)}catch{return file}
 const k=Math.min(1,2000/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
 const make=(t,q)=>new Promise(r=>c.toBlob(r,t,q));let out=await make('image/webp',.86);
 if(out?.type!=='image/webp')out=file.type==='image/png'?await make('image/png'):await make('image/jpeg',.88);
 return out&&(out.size<file.size||k<1)?out:file
}
async function uploadMedia(file){
 const f=file.type.startsWith('image/')?await shrinkImage(file):file,ext=(f.type.split('/')[1]||'bin').replace(/[^a-z0-9]/g,'').replace('jpeg','jpg').slice(0,8),path=`${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
 cloudOk(await (await cloud()).storage.from('media').upload(path,f,{contentType:f.type,cacheControl:'31536000'}));return MEDIA_BASE+path
}


/* Beats. Visitors only get the live ones; the Studio also gets drafts. */
/* The database wants a key, so a beat without one is saved as '-'. */
const toBeat=({audio_url,cover_url,created_at,...b})=>({...b,key:b.key==='-'?'':b.key,audioUrl:audio_url||'',cover:cover_url||'',created:created_at});
const fromBeat=({audioUrl,cover,created,...b})=>({...b,key:b.key||'-',audio_url:audioUrl||null,cover_url:cover||null});
async function loadBeats(){try{beats=(await cloudFetch('beats?select=*&status=eq.live&order=position,created_at.desc')).map(toBeat);save('beats-live',beats)}catch(e){console.warn('Beats not loaded',e);beats=load('beats-live',[])}}
async function loadAllBeats(){beats=cloudOk(await (await cloud()).from('beats').select('*').order('position').order('created_at',{ascending:false})).map(toBeat)}
async function addBeat(b){return toBeat(cloudOk(await (await cloud()).from('beats').insert(fromBeat(b)).select().single()))}
async function updateBeat(id,changes){const r=cloudOk(await (await cloud()).from('beats').update(changes).eq('id',id).select());if(!r.length)throw new Error('Beat not found');return toBeat(r[0])}
async function removeBeat(id){cloudOk(await (await cloud()).from('beats').delete().eq('id',id))}
/* Clears out a file nobody uses any more. If it fails, the file just stays. */
async function dropMedia(url){if(!String(url).startsWith(MEDIA_BASE))return;try{await (await cloud()).storage.from('media').remove([url.slice(MEDIA_BASE.length)])}catch{}}
