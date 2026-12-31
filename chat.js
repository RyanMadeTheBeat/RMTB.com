/* Team chat in the Studio: one channel for everyone, and private messages between two people. The database rules decide who may read what. */
const chat={me:null,members:[],messages:[],to:null,ready:null,drafts:{}};
const chatSeen=()=>load('chat-seen-'+chat.me,{}),chatRoom=m=>m.recipient?(m.sender===chat.me?m.recipient:m.sender):'all';
const chatNew=room=>{const since=chatSeen()[room]||'';return chat.messages.filter(m=>m.sender!==chat.me&&chatRoom(m)===room&&m.created_at>since).length};
function chatRead(room){const last=chat.messages.filter(m=>chatRoom(m)===room).at(-1);if(last)save('chat-seen-'+chat.me,{...chatSeen(),[room]:last.created_at})}
function chatBadge(){
 const nav=$('.admin-nav[data-panel=chat]'),n=['all',...chat.members.map(m=>m.user_id)].reduce((s,r)=>s+chatNew(r),0);if(!nav)return;
 nav.querySelector('.chat-count')?.remove();if(n)nav.insertAdjacentHTML('beforeend',`<b class="chat-count" aria-label="${n} new">${n}</b>`)
}
async function chatFetch(){
 const c=await cloud(),[people,list]=await Promise.all([c.from('team_members').select('user_id,name').order('name'),c.from('team_messages').select('*').order('created_at',{ascending:false}).limit(400)]);
 chat.members=cloudOk(people);chat.messages=cloudOk(list).reverse()
}
/* Runs when the Studio opens, so new messages are counted on every panel. */
function startChat(user){
 return chat.ready??=(async()=>{
  chat.me=user.id;const c=await cloud();await chatFetch();
  if(!chat.members.some(m=>m.user_id===chat.me)){const first=(user.email||'').split(/[.@+_-]/)[0]||'New',name=(first[0].toUpperCase()+first.slice(1)).slice(0,40);cloudOk(await c.from('team_members').insert({name}));await chatFetch()}
  const changed=()=>{if(activePanel==='chat')drawChat();chatBadge()};
  c.channel('studio-chat').on('postgres_changes',{event:'*',schema:'public',table:'team_messages'},async p=>{
   if(p.eventType==='DELETE')chat.messages=chat.messages.filter(m=>m.id!==p.old.id);
   else if(p.eventType==='INSERT'&&!chat.messages.some(m=>m.id===p.new.id)){
    chat.messages.push(p.new);if(!chat.members.some(m=>m.user_id===p.new.sender))await chatFetch().catch(()=>{});
    if(p.new.sender!==chat.me&&activePanel!=='chat')showToast(`${chatName(p.new.sender)}: ${p.new.body.slice(0,80)}`)
   }
   changed()}).subscribe();
  /* A phone that has been asleep catches up when it wakes. */
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)chatFetch().then(changed).catch(()=>{})});
  chatBadge()
 })().catch(e=>{chat.ready=null;throw e})
}
const chatName=id=>chat.members.find(m=>m.user_id===id)?.name||'Someone';
function chatTime(t){const d=new Date(t),today=d.toDateString()===new Date().toDateString();return d.toLocaleString('en-GB',{timeZone:'Europe/Stockholm',...(!today&&{day:'numeric',month:'short'}),hour:'2-digit',minute:'2-digit'})}
async function renderChat(host){
 host.innerHTML='<p role="status">Loading the chat…</p>';
 try{const c=await cloud(),{data:{session}}=await c.auth.getSession();await startChat(session.user)}catch(e){console.error(e);if(activePanel==='chat')host.innerHTML='<div class="tax-note">The chat could not load. Check your connection and open it again.</div>';return}
 if(activePanel!=='chat')return;
 host.innerHTML=`<div class="chat"><div class="chat-rooms" role="group" aria-label="Conversations"></div><p class="chat-who"></p><div class="chat-list" role="log" aria-label="Messages" tabindex="0"></div><form class="chat-form"><textarea name="body" rows="1" maxlength="2000" required aria-label="Message" placeholder="Write a message"></textarea><button class="admin-action">Send</button></form><form class="chat-name"><label>Your name in the chat<input name="name" maxlength="40" required value="${escapeHtml(chatName(chat.me))}"/></label><button class="plain-button">Save name</button></form></div>`;
 const form=host.querySelector('.chat-form'),box=form.body,grow=()=>{box.style.height='auto';box.style.height=Math.min(box.scrollHeight+2,160)+'px'};
 box.oninput=()=>{chat.drafts[chat.to||'all']=box.value;grow()};
 box.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(hover:hover)').matches){e.preventDefault();form.requestSubmit()}};
 form.onsubmit=async e=>{e.preventDefault();const body=box.value.trim(),to=chat.to,b=form.querySelector('button');if(!body||b.disabled)return;b.disabled=true;
  try{const m=cloudOk(await (await cloud()).from('team_messages').insert({body,recipient:to}).select().single());if(!chat.messages.some(x=>x.id===m.id))chat.messages.push(m);chat.drafts[to||'all']='';if(chat.to===to){box.value='';grow()}drawChat()}
  catch(err){console.error(err);showToast('Could not send. Your text is still here, try again.')}b.disabled=false;box.focus()};
 host.querySelector('.chat-rooms').onclick=e=>{const b=e.target.closest('[data-room]');if(!b)return;chat.to=b.dataset.room==='all'?null:b.dataset.room;box.value=chat.drafts[b.dataset.room]||'';grow();drawChat();box.focus()};
 host.querySelector('.chat-list').onclick=async e=>{const id=e.target.closest('[data-unsend]')?.dataset.unsend;if(!id||!confirm('Remove this message for everyone?'))return;try{cloudOk(await (await cloud()).from('team_messages').delete().eq('id',id));chat.messages=chat.messages.filter(m=>m.id!==id);drawChat()}catch{showToast('Could not remove the message. Try again.')}};
 host.querySelector('.chat-name').onsubmit=async e=>{e.preventDefault();const name=e.target.elements.name.value.trim();if(!name)return;try{cloudOk(await (await cloud()).from('team_members').update({name}).eq('user_id',chat.me));chat.members.find(m=>m.user_id===chat.me).name=name;drawChat();showToast('Name saved.')}catch{showToast('Could not save the name. Try again.')}};
 box.value=chat.drafts[chat.to||'all']||'';grow();drawChat()
}
function drawChat(){
 const host=$('#admin-content .chat');if(!host)return;const room=chat.to||'all',others=chat.members.filter(m=>m.user_id!==chat.me);chatRead(room);
 host.querySelector('.chat-rooms').innerHTML=[{user_id:'all',name:'Everyone'},...others].map(m=>{const n=chatNew(m.user_id);return `<button type="button" data-room="${escapeHtml(m.user_id)}" aria-pressed="${m.user_id===room}">${escapeHtml(m.name)}${n?` <b class="chat-count">${n}</b>`:''}</button>`}).join('');
 host.querySelector('.chat-who').textContent=chat.to?`Private. Only you and ${chatName(chat.to)} see this conversation.`:others.length?'Everyone in the team sees this.':'Everyone in the team sees this. More names show up here once they have opened the Studio.';
 const list=host.querySelector('.chat-list'),rows=chat.messages.filter(m=>chatRoom(m)===room);
 list.innerHTML=rows.length?rows.map(m=>`<div class="chat-message${m.sender===chat.me?' is-mine':''}"><span>${m.sender===chat.me?'You':escapeHtml(chatName(m.sender))} · ${chatTime(m.created_at)}</span><p>${escapeHtml(m.body)}</p>${m.sender===chat.me?`<button type="button" data-unsend="${escapeHtml(m.id)}">Remove</button>`:''}</div>`).join(''):'<p class="chat-empty">No messages yet. Write the first one.</p>';
 list.scrollTop=list.scrollHeight;chatBadge()
}
