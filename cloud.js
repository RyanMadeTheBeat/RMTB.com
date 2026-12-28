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

/* Website texts, covers and store settings: one row per page. The last copy is kept for quick starts. */
let siteData={};
async function loadSite(){try{siteData=Object.fromEntries((await cloudFetch('site_content?select=page,data')).map(r=>[r.page,r.data]));save('site',siteData)}catch(e){console.warn('Site content not loaded',e);siteData=load('site',{})}}
async function saveSite(page,data){cloudOk(await (await cloud()).from('site_content').upsert({page,data,updated_at:new Date().toISOString()}));siteData[page]=data}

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
