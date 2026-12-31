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
