/* Studio-only tools: sign-in, the News editor and the cover art maker. Loaded before app.js; shares its helpers. */
const POST_STYLES=[['clean','Clean'],['magazine','Magazine'],['bold','Bold']];
function showPostForm(post){
 const editing=!!post,style=post?.style||'clean',wrap=$('#post-form-wrap');
 const tools=[['bold','<b>B</b>','Bold'],['italic','<i>I</i>','Italic'],['h2','H1','Large heading'],['h3','H2','Small heading'],['blockquote','“ ”','Quote'],['insertUnorderedList','• List','Bullet list'],['insertOrderedList','1. List','Numbered list'],['link','Link','Add link'],['image','+ Image','Insert image'],['insertHorizontalRule','Line','Divider'],['clear','Clear','Clear formatting'],['undo','Undo','Undo']];
 wrap.innerHTML=`<form class="admin-form" id="post-form"><h4>${editing?'Edit post':'New post'}</h4><div class="form-grid"><label>Title<input name="title" required maxlength="90" value="${escapeHtml(post?.title||'')}" /></label><label>Tag<input name="tag" value="${escapeHtml(post?.tag||'NEWS')}" maxlength="28" /></label><label class="full">Short intro<textarea name="excerpt" required maxlength="240">${escapeHtml(post?.excerpt||'')}</textarea></label><label class="full">Cover image<input name="cover" type="file" accept="image/*" /></label>
 <fieldset class="full style-picker"><legend>Style</legend>${POST_STYLES.map(([id,name])=>`<label><input type="radio" name="style" value="${id}" ${id===style?'checked':''}/><span>${name}</span></label>`).join('')}</fieldset>
 <div class="full"><span class="field-label" id="post-body-label">Story</span><div class="editor-tools" role="toolbar" aria-label="Text tools">${tools.map(([c,l,t])=>`<button type="button" data-cmd="${c}" title="${t}" aria-label="${t}">${l}</button>`).join('')}</div><div class="post-editor post-body" data-style="${style}" id="post-body" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="post-body-label">${postBodyHtml(post||{})}</div><input type="file" id="inline-image" accept="image/*" hidden /></div>
 <label class="full">Video or audio<input name="media" type="file" accept="video/*,audio/*" multiple /><small>Up to 4 files, 25 MB each.${post?.media?.length?` ${post.media.length} already attached.`:''}</small></label>
 <label>Written in<select name="lang"><option value="en">English</option><option value="sv" ${post?.lang==='sv'?'selected':''}>Swedish</option></select></label>
 <details class="full post-alt" ${post?.alt?.title?'open':''}><summary>Add the other language (optional)</summary><p>Visitors who read the site in the other language see this text instead.</p><label>Title<input name="altTitle" maxlength="90" value="${escapeHtml(post?.alt?.title||'')}"/></label><label>Short intro<textarea name="altExcerpt" maxlength="240">${escapeHtml(post?.alt?.excerpt||'')}</textarea></label><label>Story<textarea name="altBody" rows="8" maxlength="20000">${escapeHtml(post?.alt?.body||'')}</textarea></label></details></div><div class="form-actions"><button type="button" class="plain-button" id="cancel-post">Cancel</button><button class="plain-button" name="status" value="draft">Save draft</button><button class="admin-action" name="status" value="live">${editing&&post.status!=='draft'?'SAVE POST':'PUBLISH POST'}</button></div></form>`;
 const form=$('#post-form'),editor=$('#post-body'),picker=$('#inline-image');let range=null;
 hydrateMedia(editor);
 const remember=()=>{const s=getSelection();if(s.rangeCount&&editor.contains(s.anchorNode))range=s.getRangeAt(0).cloneRange()};
 const restore=()=>{editor.focus();if(range){const s=getSelection();s.removeAllRanges();s.addRange(range)}};
 ['keyup','mouseup','blur'].forEach(t=>editor.addEventListener(t,remember));
 editor.addEventListener('paste',e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))});
 document.execCommand('defaultParagraphSeparator',false,'p');
 $('.editor-tools').onmousedown=e=>e.preventDefault();
 $('.editor-tools').onclick=e=>{const c=e.target.closest('[data-cmd]')?.dataset.cmd;if(!c)return;
  if(c==='image'){remember();picker.click();return}
  if(c==='link'){remember();const url=prompt('Link address','https://');if(!url)return;if(!/^(https?:|mailto:)/i.test(url)){showToast('A link must start with https:// or mailto:');return}restore();if(getSelection().isCollapsed)document.execCommand('insertHTML',false,`<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>`);else document.execCommand('createLink',false,url);return}
  restore();
  if(['h2','h3','blockquote'].includes(c)){const on=document.queryCommandValue('formatBlock').toLowerCase()===c;document.execCommand('formatBlock',false,on?'p':c)}
  else if(c==='clear'){document.execCommand('removeFormat');document.execCommand('formatBlock',false,'p')}
  else document.execCommand(c)};
 picker.onchange=async()=>{const file=picker.files[0];picker.value='';if(!file)return;if(file.size>25*1024*1024){showToast('Images must be 25 MB or smaller.');return}try{const key=await storePostMedia(file),url=await getPostMediaUrl(key),alt=escapeHtml(file.name.replace(/\.[^.]+$/,''));restore();document.execCommand('insertHTML',false,`<img src="${url}" data-media="${key}" alt="${alt}"><p><br></p>`)}catch{showToast('Could not upload the image. Try again.')}};
 form.querySelectorAll('[name=style]').forEach(r=>r.onchange=()=>editor.dataset.style=r.value);
 $('#cancel-post').onclick=()=>wrap.innerHTML='';
 form.scrollIntoView({behavior:'smooth',block:'start'});
 form.onsubmit=async e=>{e.preventDefault();const d=new FormData(form),status=e.submitter?.value||'live',cover=d.get('cover'),files=d.getAll('media').filter(f=>f.size),old=post?.media||[];
  if(files.length+old.length>4){showToast('Choose up to 4 media files.');return}
  if([cover,...files].some(f=>f?.size>25*1024*1024)){showToast('Each file must be 25 MB or smaller.');return}
  const buttons=form.querySelectorAll('.form-actions button');buttons.forEach(b=>b.disabled=true);
  try{const media=[...old];for(const f of files)media.push({key:await storePostMedia(f),type:f.type.startsWith('video/')?'video':'audio',name:f.name});
   const item={...(post||{}),created:post?.created||new Date().toISOString(),id:post?.id||crypto.randomUUID(),date:post?.date||new Date().toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}).toUpperCase(),title:d.get('title').trim(),excerpt:d.get('excerpt').trim(),tag:d.get('tag').trim()||'NEWS',style:d.get('style'),lang:d.get('lang'),alt:d.get('altTitle').trim()?{title:d.get('altTitle').trim(),excerpt:d.get('altExcerpt').trim(),body:d.get('altBody').trim()}:undefined,status,html:cleanHtml(editor.innerHTML),cover:cover?.size?await storePostMedia(cover):post?.cover,image:post?.image||'journal-'+(posts.length%3+1),media};
   delete item.body;await savePost(item);posts=editing?posts.map(p=>p.id===post.id?item:p):[item,...posts];if(status!=='draft'&&new URLSearchParams(location.search).get('post')){location.href='news.html';return}renderAdmin('news');showToast(status==='draft'?'Draft saved. Only you can see it.':'Published. Visitors see it now.')
  }catch(err){console.error(err);showToast('Could not save. Check your connection and try again.');buttons.forEach(b=>b.disabled=false)}};
}

/* ---- Cover art maker ---- */
const COVER_STYLES=[['cobalt','Cobalt'],['storm','Storm'],['street','Street'],['court','Court'],['summer','Summer'],['winter','Winter']];
function seeded(n){return()=>{n=(n*1664525+1013904223)%4294967296;return n/4294967296}}
function drawCover(canvas,size,o){
 canvas.width=canvas.height=size;const c=canvas.getContext('2d',{willReadFrequently:true}),u=size/1000,blue='#4169ff',white='#f4f4f1',black='#08090b';
 c.fillStyle=black;c.fillRect(0,0,size,size);
 if(o.image){const w=o.image.width,h=o.image.height,k=Math.max(size/w,size/h)*o.zoom;c.drawImage(o.image,(size-w*k)*o.x,(size-h*k)*o.y,w*k,h*k)}
 else{const g=c.createRadialGradient(size*.65,size*.35,0,size*.65,size*.35,size*.8);g.addColorStop(0,'#c4c7d0');g.addColorStop(.45,'#50535e');g.addColorStop(1,black);c.fillStyle=g;c.fillRect(0,0,size,size)}
 const st=o.style,clamp=v=>v<0?0:v>255?255:v;
 if(st==='street'){
  const n=110,t=document.createElement('canvas');t.width=t.height=n;const tc=t.getContext('2d');tc.drawImage(canvas,0,0,n,n);const p=tc.getImageData(0,0,n,n).data,s=size/n;
  c.fillStyle=black;c.fillRect(0,0,size,size);c.fillStyle=white;c.beginPath();
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,l=(p[i]*.3+p[i+1]*.59+p[i+2]*.11)/255,r=Math.sqrt(l)*s*.66;if(r<s*.08)continue;const X=(x+(y%2?.75:.25))*s,Y=(y+.5)*s;c.moveTo(X+r,Y);c.arc(X,Y,r,0,7)}
  c.fill()
 }else{
  const im=c.getImageData(0,0,size,size),p=im.data;
  for(let i=0;i<p.length;i+=4){const r=p[i],g=p[i+1],b=p[i+2],l=(r*.3+g*.59+b*.11)/255;let R,G,B;
   if(st==='cobalt'){const q=clamp(((l-.5)*1.2+.5)*255)/255;if(q<.55){const k=q/.55;R=8+57*k;G=9+96*k;B=11+244*k}else{const k=(q-.55)/.45;R=65+179*k;G=105+139*k;B=255-14*k}}
   else if(st==='summer'){R=(r-128)*1.08+146;G=(g-128)*1.08+144;B=(b-128)*1.08+138}
   else if(st==='winter'){const v=l*255;R=(v*.75+r*.25)*.86+16;G=(v*.75+g*.25)*.94+18;B=(v*.75+b*.25)*1.04+26}
   else{const v=((l-.5)*(st==='storm'?1.55:1.25)+(st==='storm'?.42:.38))*255;R=v*.95;G=v*.97;B=v*1.05}
   p[i]=clamp(R);p[i+1]=clamp(G);p[i+2]=clamp(B)}
  c.putImageData(im,0,0)
 }
 c.lineCap='round';c.lineJoin='round';
 if(st==='storm'){
  const v=c.createRadialGradient(size/2,size*.45,size*.25,size/2,size*.45,size*.8);v.addColorStop(0,'#08090b00');v.addColorStop(1,'#08090bf0');c.fillStyle=v;c.fillRect(0,0,size,size);
  const rnd=seeded(11),bolt=(x,y,ang,len,w)=>{c.beginPath();c.moveTo(x*u,y*u);const kids=[];for(let i=0;i<len;i++){ang+=(rnd()-.5)*.9;x+=Math.cos(ang)*26;y+=Math.abs(Math.sin(ang))*30;c.lineTo(x*u,y*u);if(w>2&&rnd()<.3)kids.push([x,y,ang+(rnd()<.5?-.8:.8)])}c.shadowColor=blue;c.shadowBlur=26*u;c.strokeStyle='#eef1ff';c.lineWidth=w*u;c.stroke();c.shadowBlur=0;kids.forEach(k=>bolt(...k,6,w*.4))};
  bolt(130,-10,1.4,17,5);bolt(880,-10,1.8,14,6)
 }
 if(st==='court'){
  c.strokeStyle=blue;c.lineWidth=9*u;c.strokeRect(45*u,45*u,910*u,910*u);
  c.beginPath();c.moveTo(45*u,500*u);c.lineTo(955*u,500*u);c.stroke();c.beginPath();c.arc(500*u,500*u,140*u,0,7);c.stroke();
  c.beginPath();c.arc(500*u,45*u,330*u,0,Math.PI);c.stroke();c.beginPath();c.arc(500*u,955*u,330*u,Math.PI,0);c.stroke()
 }
 if(st==='winter'){const rnd=seeded(7);for(let i=0;i<260;i++){const r=(1+rnd()*rnd()*7)*u;c.globalAlpha=.35+rnd()*.6;c.fillStyle='#fff';c.beginPath();c.arc(rnd()*size,rnd()*size,r,0,7);c.fill()}c.globalAlpha=1}
 const top=o.pos==='top';
 if(o.title||o.artist){const g=c.createLinearGradient(0,top?0:size,0,top?size*.5:size*.5);g.addColorStop(0,'#08090bd9');g.addColorStop(1,'#08090b00');c.fillStyle=g;c.fillRect(0,0,size,size)}
 const words=o.title.trim().toUpperCase().split(/\s+/).filter(Boolean),face=n=>`900 ${n}px "Barlow Condensed", sans-serif`;let fs=230*u,lines=[];
 for(;fs>40*u;fs-=6*u){c.font=face(fs);lines=[];let line='';for(const w of words){const next=line?line+' '+w:w;if(c.measureText(next).width>840*u&&line){lines.push(line);line=w}else line=next}if(line)lines.push(line);if(lines.length<=3&&lines.every(l=>c.measureText(l).width<=840*u))break}
 const lh=fs*.86,artist=o.artist.trim().toUpperCase(),block=lines.length*lh;let y=top?80*u+fs*.72:size-(artist?145:85)*u-block+lh;
 c.fillStyle=white;c.textBaseline='alphabetic';lines.forEach((l,i)=>{c.font=face(fs);c.fillText(l,80*u,y);if(i===lines.length-1&&l){const w=c.measureText(l).width;c.fillStyle=blue;c.beginPath();c.arc(80*u+w+fs*.1,y-fs*.075,fs*.075,0,7);c.fill()}y+=lh});
 if(artist){let as=44*u;do{c.font=`700 ${as}px "Barlow Condensed", sans-serif`;as-=u}while(c.measureText(artist).width>840*u&&as>12*u);c.fillStyle=white;c.fillText(artist,80*u,top?y-lh+80*u:size-80*u)}
}
function renderCoverPanel(host){
 const o={image:null,title:'',artist:'Puzzle Entertainment',style:'cobalt',pos:'bottom',zoom:1,x:.5,y:.5};
 host.innerHTML=`<div class="admin-section-head"><div><h3>Cover art maker</h3><p>Upload an image, pick a style and download a 3000 × 3000 cover.</p></div></div><div class="cover-maker"><div class="admin-card cover-stage"><canvas id="cover-canvas" role="img" aria-label="Cover preview"></canvas></div><form class="admin-form" id="cover-form"><label>Image<input name="image" type="file" accept="image/*" /></label><label>Title<input name="title" maxlength="60" placeholder="Beat or song title" /></label><label>Artist line<input name="artist" maxlength="60" value="${o.artist}" /></label><fieldset class="style-picker"><legend>Style</legend>${COVER_STYLES.map(([id,n])=>`<label><input type="radio" name="style" value="${id}" ${id===o.style?'checked':''}/><span>${n}</span></label>`).join('')}</fieldset><fieldset class="style-picker"><legend>Text position</legend><label><input type="radio" name="pos" value="bottom" checked/><span>Bottom</span></label><label><input type="radio" name="pos" value="top"/><span>Top</span></label></fieldset><label>Zoom<input name="zoom" type="range" min="1" max="3" step=".05" value="1"/></label><label>Move sideways<input name="x" type="range" min="0" max="1" step=".01" value=".5"/></label><label>Move up or down<input name="y" type="range" min="0" max="1" step=".01" value=".5"/></label><button type="button" class="admin-action" id="cover-download">DOWNLOAD PNG</button><label>Use on a beat<select name="beat">${beats.map(b=>`<option value="${escapeHtml(b.id)}">${escapeHtml(b.title)}</option>`).join('')}</select></label><button type="button" class="plain-button" id="cover-use" ${beats.length?'':'disabled'}>Use this cover</button></form></div>`;
 const f=$('#cover-form'),cv=$('#cover-canvas');let queued=false;
 const draw=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;drawCover(cv,700,o)})};
 const blob=size=>new Promise((res,rej)=>{const big=document.createElement('canvas');drawCover(big,size,o);big.toBlob(b=>b?res(b):rej(new Error('export')),'image/png')});
 f.onsubmit=e=>e.preventDefault();
 f.oninput=async e=>{const t=e.target;if(t.name==='image'){if(!t.files[0])return;try{o.image=await createImageBitmap(t.files[0])}catch{showToast('That image could not be opened. Try a JPG or PNG.');return}}else if(['zoom','x','y'].includes(t.name))o[t.name]=Number(t.value);else if(t.name in o)o[t.name]=t.value;draw()};
 $('#cover-download').onclick=async()=>{try{const a=document.createElement('a');a.href=URL.createObjectURL(await blob(3000));a.download=(o.title.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-')||'cover')+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}catch{showToast('Could not create the file.')}};
 $('#cover-use').onclick=async()=>{try{const key=await storePostMedia(await blob(1000));const n=await updateBeat(f.beat.value,{cover_url:key});beats=beats.map(b=>b.id===n.id?n:b);showToast(n.status==='live'?'Cover is live in the store.':'Cover saved.')}catch{showToast('Could not save the cover.')}};
 Promise.all([document.fonts.load('900 40px "Barlow Condensed"'),document.fonts.load('700 40px "Barlow Condensed"')]).then(draw,draw);
}

/* ---- Sign-in ---- */
async function startStudio(panel){
 const view=$('#admin-view');let ok=false,offline=false;
 try{ok=await isAdmin()}catch{offline=true}
 if(!ok){showLogin(panel,offline);return}
 $('#studio-login')?.remove();view.hidden=false;if(!mineReady)try{await loadMine();mixSite();if(siteData.settings)settings={...settings,...siteData.settings};drawVersion()}catch(e){console.warn(e)}
 const c=await cloud(),{data:{session}}=await c.auth.getSession();$('.user-chip b').textContent=session.user.email;
 $('#logout').onclick=async e=>{e.preventDefault();await c.auth.signOut({scope:'local'});localStorage.removeItem('ryanbeats-site');sessionStorage.removeItem(VIEW);location.href='studio.html'};
 try{await Promise.all([loadAllPosts(),loadAllBeats()])}catch{showToast('Some content could not load. Reload the page.')}
 startChat(session.user).catch(e=>console.warn('Chat not loaded',e));
 switchPanel(panel);
 const wanted=panel==='news'&&new URLSearchParams(location.search).get('post');if(wanted){const p=posts.find(x=>x.id===wanted);if(p||wanted==='new'){showPostForm(p);$('#post-form-wrap').scrollIntoView({block:'start'});$('#post-form [name=title]').focus({preventScroll:true})}}
 c.channel('studio-bookings').on('postgres_changes',{event:'*',schema:'public',table:'bookings'},p=>{if(p.eventType==='INSERT')showToast(`New booking: ${p.new.name}, ${p.new.day} ${p.new.start_time.slice(0,5)}`);if(activePanel==='bookings')renderBookingsPanel($('#admin-content'))}).subscribe();
}
function showLogin(panel,offline){
 $('#studio-login')?.remove();
 $('#admin-view').insertAdjacentHTML('beforebegin',`<section id="studio-login" class="studio-login"><form class="admin-form"><img class="studio-mark" src="assets/brand/puzzle-mark.webp" width="192" height="192" alt="Puzzle Entertainment"/><h1>Studio</h1><label>Email<input name="email" type="email" autocomplete="username" required/></label><label>Password<input name="password" type="password" autocomplete="current-password" required/></label><p role="alert">${offline?'No contact with the server. Check your connection and try again.':''}</p><button class="admin-action">LOG IN</button></form></section>`);
 const f=$('#studio-login form'),note=f.querySelector('[role=alert]'),b=f.querySelector('button');
 f.onsubmit=async e=>{e.preventDefault();b.disabled=true;note.textContent='';try{const c=await cloud(),{error}=await c.auth.signInWithPassword({email:f.email.value.trim(),password:f.password.value});if(error)note.textContent=error.status===400?'Wrong email or password.':'Could not log in. Try again in a moment.';else if(await isAdmin()){await startStudio(panel);return}else{await c.auth.signOut({scope:'local'});note.textContent='This account cannot open the Studio.'}}catch{note.textContent='No contact with the server. Check your connection and try again.'}b.disabled=false};
}
/* Posts written before the server was connected live in this browser only. Offer to bring them along as drafts. */
function wireOldPosts(){
 const old=load('posts',[]).filter(p=>/^j\d{6,}$/.test(p.id)),host=$('#old-posts');if(!old.length)return;
 host.innerHTML=`<div class="tax-note"><b>${old.length} older ${old.length===1?'post is':'posts are'} saved in this browser only.</b> <button type="button" class="plain-button" id="import-old">Bring in as drafts</button></div>`;
 $('#import-old').onclick=async e=>{e.target.disabled=true;try{const move=key=>moveLocalMedia(key);for(const p of old){const html=p.html?await moveHtmlMedia(p.html):undefined,media=[];for(const m of p.media||[]){const key=await move(m.key);if(key)media.push({...m,key})}await savePost({...p,id:crypto.randomUUID(),created:new Date().toISOString(),status:'draft',...(html!=null&&{html}),cover:p.cover?await move(p.cover):undefined,media});save('posts',load('posts',[]).filter(x=>x.id!==p.id))}await loadAllPosts();renderAdmin('news');showToast('Your older posts are now drafts.')}catch{e.target.disabled=false;showToast('Could not bring them in. Try again.')}}
}
async function moveHtmlMedia(html){const d=new DOMParser().parseFromString(html,'text/html');for(const i of d.querySelectorAll('img[data-media]')){const key=await moveLocalMedia(i.dataset.media);if(key){i.dataset.media=key;i.removeAttribute('src')}else i.remove()}return d.body.innerHTML}
/* Requests sent from the cart. */
async function renderRequests(host){
 let c,list;try{c=await cloud();list=cloudOk(await c.from('beat_requests').select('*').order('created_at',{ascending:false}).limit(200))}catch{return}
 if(activePanel!=='orders')return;host.querySelector('#beat-requests')?.remove();const e=escapeHtml,box=document.createElement('section');box.id='beat-requests';
 const row=r=>`<article class="booking is-${r.status==='done'?'confirmed':'pending'}"><div><h4>${e(r.items.map(i=>`${i.title} (${i.license})`).join(', '))}</h4><p><b>${e(r.name)}</b> · ${e(String(r.total))} SEK · ${e(new Date(r.created_at).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}))}</p>${r.message?`<p class="booking-text">${e(r.message)}</p>`:''}<p><a href="mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent('Puzzle Entertainment · '+r.items.map(i=>i.title).join(', '))}">${e(r.email)}</a>${r.phone?` · <a href="tel:${e(r.phone.replace(/[^+\d]/g,''))}">${e(r.phone)}</a>`:''}</p></div><div class="booking-actions"><span>${{new:'New',answered:'Answered',done:'Done'}[r.status]}</span>${r.status==='new'?`<button class="admin-action" data-request="${e(r.id)}" data-to="answered">MARK AS ANSWERED</button>`:''}${r.status==='answered'?`<button class="admin-action" data-request="${e(r.id)}" data-to="done">PAID AND SENT</button>`:''}</div></article>`;
 box.innerHTML=`<div class="admin-section-head"><div><h3>Beat requests</h3><p>Sent from the cart. Click the email address to reply.</p></div></div><div class="booking-list">${list.map(row).join('')||'<div class="admin-card empty-state">No requests yet.</div>'}</div>`;
 host.prepend(box);
 box.querySelectorAll('[data-request]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{cloudOk(await c.from('beat_requests').update({status:b.dataset.to}).eq('id',b.dataset.request));renderRequests(host)}catch{b.disabled=false;showToast('Could not save. Check your connection and try again.')}})
}
