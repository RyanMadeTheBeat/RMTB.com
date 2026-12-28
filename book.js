/* Studio calendar: used by the public booking page and the Studio bookings panel. Loaded before app.js. */
const BOOK_EMAIL='ryan.cornelio@gmail.com',DAY_NAMES=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],MONTHS_AHEAD=6,BOOK_PHONE='076-058 12 67';
/* Swedish time, wherever the visitor is. Booking from 18:00 the evening before needs a phone call. */
const swedishNow=()=>new Date().toLocaleString('sv-SE',{timeZone:'Europe/Stockholm'});
function needsCall(day){const [today,clock]=swedishNow().split(' '),t=new Date(today+'T12:00');t.setDate(t.getDate()+1);return day===isoDay(t)&&clock>='18:00'}
const isoDay=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const longDay=iso=>new Date(iso+'T12:00').toLocaleDateString(dateLocale(),{weekday:'long',day:'numeric',month:'long',year:'numeric'});
async function fetchAvailability(){const r=await fetch('availability.json',{cache:'no-cache'});if(!r.ok)throw new Error(r.status);return r.json()}
function daySlots(av,iso){const all=av.slots[new Date(iso+'T12:00').getDay()]||[],b=av.blocked[iso];return all.map(t=>({time:t,free:b!=='all'&&!(b||[]).includes(t)}))}
function mountCalendar(host,av,{owner=false,onPick}){
 const today=swedishNow().split(' ')[0],now=new Date(today+'T12:00'),first=new Date(now.getFullYear(),now.getMonth(),1);let offset=0,day='',time='';
 function render(focus){
  const m=new Date(first.getFullYear(),first.getMonth()+offset,1),count=new Date(m.getFullYear(),m.getMonth()+1,0).getDate(),lead=(m.getDay()+6)%7;let cells='<span></span>'.repeat(lead);
  for(let n=1;n<=count;n++){const iso=isoDay(new Date(m.getFullYear(),m.getMonth(),n)),past=iso<=today,s=daySlots(av,iso),free=s.filter(x=>x.free).length,state=past?'past':!s.length?'closed':!free?'booked':free<s.length?'some':'open',off=past||!s.length||(!owner&&!free),words=tr({past:'not available',closed:'closed',booked:'fully booked',some:'{free} of {all} times open',open:'open'}[state],{free,all:s.length});cells+=`<button type="button" class="cal-day is-${state}${iso===day?' is-picked':''}" data-day="${iso}" ${off?'disabled':''} aria-pressed="${iso===day}" aria-label="${longDay(iso)}, ${words}">${n}</button>`}
  const slots=day?daySlots(av,day):[];
  host.innerHTML=`<div class="cal-head"><button type="button" data-move="-1" aria-label="${tr('Previous month')}" ${offset?'':'disabled'}>←</button><b aria-live="polite">${m.toLocaleDateString(dateLocale(),{month:'long',year:'numeric'})}</b><button type="button" data-move="1" aria-label="${tr('Next month')}" ${offset<MONTHS_AHEAD?'':'disabled'}>→</button></div><div class="cal-grid">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<i>${tr(d)}</i>`).join('')}${cells}</div><div class="cal-key"><span class="k-open">${tr('Open')}</span><span class="k-booked">${tr('Booked or closed')}</span></div>${day?`<div class="cal-slots"><p>${longDay(day)}</p>${slots.map(s=>`<button type="button" class="cal-slot${s.free?'':' is-booked'}${s.time===time?' is-picked':''}" data-time="${s.time}" ${s.free||owner?'':'disabled'} aria-pressed="${owner?!s.free:s.time===time}">${s.time}${s.free?'':' · '+tr('Booked')}</button>`).join('')}${owner?`<button type="button" class="cal-slot" data-all>${av.blocked[day]==='all'?'Open whole day':'Block whole day'}</button>`:''}</div>`:''}`;
  if(focus)host.querySelector(focus)?.focus()
 }
 host.onclick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.move){offset+=Number(b.dataset.move);render(`[data-move="${b.dataset.move}"]`)}
  else if(b.dataset.day){day=b.dataset.day;time='';render(`[data-day="${day}"]`);onPick?.(day,'')}
  else if(owner&&day){const all=daySlots(av,day).map(s=>s.time);let cur=av.blocked[day]==='all'?all:[...(av.blocked[day]||[])];if('all' in b.dataset)cur=av.blocked[day]==='all'?[]:'all';else{const t=b.dataset.time;cur=cur.includes(t)?cur.filter(x=>x!==t):[...cur,t]}if(cur==='all'||cur.length)av.blocked[day]=cur;else delete av.blocked[day];render('all' in b.dataset?'[data-all]':`[data-time="${b.dataset.time}"]`);onPick?.(day)}
  else if(b.dataset.time){time=b.dataset.time;render(`[data-time="${time}"]`);onPick?.(day,time)}};
 document.addEventListener('langchange',()=>render());render();
}
async function initBooking(){
 const f=$('#book-form');if(!f)return;const pick={day:'',time:''},out=$('#book-choice'),whenText=()=>tr('{day} at {time}',{day:longDay(pick.day),time:pick.time});
 const type=new URLSearchParams(location.search).get('type');if([...f.type.options].some(o=>o.value===type))f.type.value=type;
 const sync=()=>{const late=!!pick.time&&needsCall(pick.day);$('#book-late').hidden=!late;f.phone.required=late;const s=f.type.value==='session';out.textContent=pick.time?whenText():tr(pick.day?'Now pick a time.':s?'Pick a day in the calendar.':'Pick a day if you want to meet. Optional.')};
 f.type.onchange=sync;document.addEventListener('langchange',sync);sync();let calendar=true;
 try{mountCalendar($('#book-calendar'),await fetchAvailability(),{onPick:(d,t)=>{pick.day=d;pick.time=t;if(t)out.classList.remove('is-missing');sync()}})}catch{calendar=false;$('#book-calendar').textContent=tr('The calendar could not load. Write the day and time you want in your message.')}
 if(BOOK_PHONE)$('#book-late').insertAdjacentHTML('beforeend',` <a href="tel:${BOOK_PHONE.replace(/\D/g,'').replace(/^0/,'+46')}">${tr('Call {phone}',{phone:BOOK_PHONE})}</a>`);
 f.onsubmit=e=>{e.preventDefault();if(calendar&&f.type.value==='session'&&!pick.time){sync();out.classList.add('is-missing');$('#book-calendar').scrollIntoView({behavior:'smooth',block:'center'});return}
  out.classList.remove('is-missing');const kind=f.type.selectedOptions[0].text,when=pick.time?whenText():tr('Not chosen');
  const text=[`${tr('Name')}: ${f.elements.name.value.trim()}`,`${tr('Email')}: ${f.email.value.trim()}`,`${tr('Phone')}: ${f.phone.value.trim()||'-'}`,`${tr('Project')}: ${kind}`,`${tr('Time')}: ${when}${pick.time&&needsCall(pick.day)?` (${tr('short notice, confirm by phone')})`:''}`,`${tr('Social')}: ${f.social.value.trim()||'-'}`,`Budget: ${f.budget.value.trim()||'-'}`,'',f.message.value.trim()].join('\n');
  $('#book-text').value=`${tr('To')}: ${BOOK_EMAIL}\n\n${text}`;$('#book-sent').hidden=false;$('#book-sent').scrollIntoView({behavior:'smooth',block:'nearest'});
  location.href=`mailto:${BOOK_EMAIL}?subject=${encodeURIComponent(`${kind}${pick.time?` · ${pick.day} ${pick.time}`:''} · ${f.elements.name.value.trim()}`)}&body=${encodeURIComponent(text)}`};
 $('#book-copy').onclick=async()=>{try{await navigator.clipboard.writeText($('#book-text').value);showToast(tr('Copied.'))}catch{$('#book-text').select()}};
}
async function renderBookingsPanel(host){
 let av=load('availability',null);if(!av)try{av=await fetchAvailability()}catch{av={slots:{},blocked:{}}}
 if(activePanel!=='bookings')return;
 const keep=()=>save('availability',av);
 host.innerHTML=`<div class="admin-section-head"><div><h3>Studio calendar</h3><p>Click a day, then a time, to mark it as booked or open it again.</p></div><button class="admin-action" id="cal-download">DOWNLOAD CALENDAR FILE</button></div><div class="tax-note"><b>To publish:</b> replace availability.json in the project with the downloaded file and push. Until then changes stay in this browser.</div><div class="cover-maker"><div class="admin-card"><div class="calendar" id="owner-calendar"></div></div><form class="admin-form" id="hours-form"><h4>Weekly times</h4>${[1,2,3,4,5,6,0].map(d=>`<label>${DAY_NAMES[d]}<input name="d${d}" value="${escapeHtml((av.slots[d]||[]).join(', '))}" placeholder="Closed"/></label>`).join('')}<button class="plain-button">Save times</button></form></div>`;
 const draw=()=>mountCalendar($('#owner-calendar'),av,{owner:true,onPick:keep});draw();
 $('#hours-form').onsubmit=e=>{e.preventDefault();const next={};for(let d=0;d<7;d++){const list=e.target.elements['d'+d].value.split(',').map(x=>x.trim()).filter(Boolean);if(list.some(t=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(t))){showToast(`Write ${DAY_NAMES[d]} times like 12:00, 15:00`);return}next[d]=[...new Set(list)].sort()}av.slots=next;keep();draw();showToast('Times saved in this browser.')};
 $('#cal-download').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(av,null,2)],{type:'application/json'}));a.download='availability.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
}
document.addEventListener('DOMContentLoaded',initBooking);
