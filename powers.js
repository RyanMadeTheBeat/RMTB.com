/* Power attacks: a purchase can fly to the cart as fire, water, electricity or ice. Everything is drawn on one shared canvas, only while something is in the air. */
(()=>{
 const TAU=Math.PI*2,rnd=(a,b)=>a+Math.random()*(b-a),sprites={};
 let canvas,c,flights=[],running=false,last=0,scale=1;
 /* Soft round lights are painted once and then reused, that is what keeps phones quick. */
 function glow(...stops){
  const key=stops.join();if(sprites[key])return sprites[key];
  const e=document.createElement('canvas');e.width=e.height=64;const g=e.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);
  stops.forEach((s,i)=>r.addColorStop(i/(stops.length-1),s));g.fillStyle=r;g.fillRect(0,0,64,64);return sprites[key]=e
 }
 const put=(img,x,y,r,a=1)=>{if(r<=0||a<=0)return;c.globalAlpha=Math.min(1,a);c.drawImage(img,x-r,y-r,r*2,r*2)};
 const drop=(x,y,r,turn,long,a)=>{c.globalAlpha=a;c.save();c.translate(x,y);c.rotate(turn);const g=c.createLinearGradient(0,-r,0,r);g.addColorStop(0,'#c4f3ff');g.addColorStop(.4,'#38b3f0');g.addColorStop(1,'#0d56b8');c.fillStyle=g;c.beginPath();c.moveTo(-r*long,0);c.bezierCurveTo(-r*long*.45,-r*.5,-r*.55,-r,0,-r);c.arc(0,0,r,-Math.PI/2,Math.PI/2);c.bezierCurveTo(-r*.55,r,-r*long*.45,r*.5,-r*long,0);c.fill();c.fillStyle='#ffffffd0';c.beginPath();c.ellipse(r*.28,-r*.42,r*.3,r*.15,.5,0,TAU);c.fill();c.restore()};
 const shard=(x,y,r,turn,a)=>{c.globalAlpha=a;c.save();c.translate(x,y);c.rotate(turn);const face=(f,...p)=>{c.fillStyle=f;c.beginPath();p.forEach(([u,v],i)=>i?c.lineTo(u*r,v*r):c.moveTo(u*r,v*r));c.fill()};face('#e9fbff',[1.5,0],[.1,-.42],[-1.1,-.12],[-.1,.04]);face('#8ed8f5',[1.5,0],[-.1,.04],[-1.1,-.12],[-.9,.16],[.05,.42]);face('#ffffff',[1.5,0],[.1,-.42],[.2,-.1]);c.restore()};
 /* An arc bends with slow waves instead of jumping, so it crackles without flickering. */
 const arc=(x,y,turn,from,to,seed,t,a,w)=>{const n=6;c.beginPath();for(let i=0;i<=n;i++){const d=from+(to-from)*i/n,off=i?Math.sin(seed*7+i*2.4+t*.011)*Math.sin(i*1.7+seed+t*.006)*(to-from)*.24:0,px=x+Math.cos(turn)*d-Math.sin(turn)*off,py=y+Math.sin(turn)*d+Math.cos(turn)*off;i?c.lineTo(px,py):c.moveTo(px,py)}c.lineJoin='miter';c.globalAlpha=a*.35;c.lineWidth=w*4.2;c.strokeStyle='#ffc928';c.stroke();c.globalAlpha=a;c.lineWidth=w;c.strokeStyle='#fffbe0';c.stroke()};
 const FLAME=[glow('#fffef0','#ffe98a','#ffb52e80','#ff8a0000'),glow('#ffe27a','#ffa51f','#ff6a0070','#ff5a0000'),glow('#ff9a2e','#f2541bd0','#d92a0c55','#c81e0000'),glow('#a82a14b0','#6b1a1060','#3a121020','#20101000')];
 const MIST=glow('#eafcff90','#a8e4fa50','#6cc6ee20','#6cc6ee00'),VOLT=glow('#ffffff','#fff3a0','#ffd02a70','#ffc40000'),SEA=glow('#48c0ff66','#2a8fe640','#1c6fd01c','#1c6fd000');
 const KINDS={
  fire:{
   trail(f,x,y,v,k){for(let i=0;i<5*k;i++)f.parts.push({t:'flame',x:x+rnd(-7,7),y:y+rnd(-7,7),vx:v.x*.16+rnd(-34,34),vy:v.y*.16+rnd(-80,-14),r:rnd(13,25),life:rnd(.26,.52)});if(Math.random()<.6*k)f.parts.push({t:'ember',x,y,vx:v.x*.2+rnd(-80,80),vy:v.y*.2+rnd(-110,30),r:rnd(1.6,3.4),g:120,life:rnd(.4,.9)})},
   head(f,x,y,turn,t){put(FLAME[2],x,y,54,.8);put(FLAME[1],x,y,34);put(FLAME[0],x+Math.cos(turn)*4,y+Math.sin(turn)*4,20+Math.sin(t*.03)*1.5)},
   hit(f,x,y,k){for(let i=0;i<30*k;i++){const a=rnd(0,TAU),s=rnd(30,210);f.parts.push({t:'flame',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-50,drag:4,r:rnd(14,30),life:rnd(.3,.62)})}for(let i=0;i<18*k;i++){const a=rnd(0,TAU),s=rnd(120,340);f.parts.push({t:'ember',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-60,drag:2,g:260,r:rnd(1.6,3.6),life:rnd(.5,1)})}}},
  water:{
   trail(f,x,y,v,k){for(let i=0;i<1.7*k;i++)f.parts.push({t:'drop',x:x+rnd(-9,9),y:y+rnd(-9,9),vx:v.x*rnd(.2,.5)+rnd(-40,40),vy:v.y*rnd(.2,.5)+rnd(-60,30),g:620,r:rnd(2,6.5),life:rnd(.35,.7)})},
   head(f,x,y,turn,t){put(SEA,x,y,62);const w=Math.sin(t*.024)*1.6;drop(x,y,17+w*.5,turn,3.6+w*.2,.96);drop(x-Math.cos(turn)*30+Math.sin(t*.02)*7,y-Math.sin(turn)*30+Math.cos(t*.02)*7,7,turn,2.6,.85)},
   hit(f,x,y,k){f.parts.push({t:'ring',x,y,r:8,to:78,life:.5});f.parts.push({t:'ring',x,y,r:4,to:46,life:.62});for(let i=0;i<30*k;i++){const a=rnd(0,TAU),s=rnd(90,330);f.parts.push({t:'drop',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s*.8-140,g:900,r:rnd(2.2,7),life:rnd(.45,.85)})}}},
  volt:{
   trail(f,x,y,v,k){f.parts.push({t:'light',x,y,vx:0,vy:0,r:rnd(9,14),life:.24});if(Math.random()<.7*k)f.parts.push({t:'spark',x,y,vx:v.x*.2+rnd(-190,190),vy:v.y*.2+rnd(-190,190),drag:3,r:rnd(1.2,2.4),life:rnd(.25,.5)})},
   head(f,x,y,turn,t){put(VOLT,x,y,50,.55);for(let i=0;i<6;i++)arc(x,y,i*TAU/6+t*.0042+f.seed,9,34+Math.sin(t*.012+i*2)*8,f.seed+i,t,.95,1.7);put(VOLT,x,y,19)},
   hit(f,x,y,k){for(let i=0;i<9;i++)f.parts.push({t:'arc',x,y,turn:i*TAU/9+rnd(-.25,.25),to:rnd(60,112),seed:rnd(0,9),r:1,life:rnd(.34,.5)});f.parts.push({t:'light',x,y,vx:0,vy:0,r:74,life:.42});for(let i=0;i<20*k;i++){const a=rnd(0,TAU),s=rnd(120,420);f.parts.push({t:'spark',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,drag:3,g:240,r:rnd(1.3,2.8),life:rnd(.35,.75)})}}},
  ice:{
   trail(f,x,y,v,k){for(let i=0;i<2*k;i++)f.parts.push({t:'mist',x:x+rnd(-8,8),y:y+rnd(-8,8),vx:v.x*.1+rnd(-16,16),vy:v.y*.1+rnd(-10,22),r:rnd(12,26),life:rnd(.4,.75)});if(Math.random()<.65*k)f.parts.push({t:'shard',x:x+rnd(-10,10),y:y+rnd(-10,10),vx:v.x*.25+rnd(-40,40),vy:v.y*.25+rnd(-30,50),g:260,r:rnd(2.5,6),turn:rnd(0,TAU),spin:rnd(-7,7),life:rnd(.4,.8)})},
   head(f,x,y,turn,t){put(MIST,x,y,58);for(const [b,s,r] of [[-26,-13,9],[-20,14,10],[-42,2,7]])shard(x+Math.cos(turn)*b-Math.sin(turn)*s,y+Math.sin(turn)*b+Math.cos(turn)*s,r,turn,.95);shard(x,y,22,turn,1)},
   hit(f,x,y,k){for(let i=0;i<10*k;i++)f.parts.push({t:'mist',x,y,vx:rnd(-110,110),vy:rnd(-90,70),drag:3,r:rnd(22,46),life:rnd(.5,.9)});for(let i=0;i<20*k;i++){const a=rnd(0,TAU),s=rnd(110,360);f.parts.push({t:'shard',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-70,drag:1.2,g:620,r:rnd(4,12),turn:a,spin:rnd(-8,8),life:rnd(.5,.95)})}}}
 };
 const ADD={flame:1,ember:1,light:1,spark:1,arc:1};
 function paint(p,t){
  const u=p.age/p.life,out=1-u;
  if(p.t==='flame'){const n=Math.min(3,Math.floor(u*4));put(FLAME[n],p.x,p.y,p.r*(1-u*.55),n===3?out*1.6:Math.min(1,.35+out))}
  else if(p.t==='ember'){put(FLAME[1],p.x,p.y,p.r*2.4,out);put(FLAME[0],p.x,p.y,p.r,out)}
  else if(p.t==='light')put(VOLT,p.x,p.y,p.r*(1-u*.4),out*.7);
  else if(p.t==='mist')put(MIST,p.x,p.y,p.r*(1+u*.7),out*.8);
  else if(p.t==='drop')drop(p.x,p.y,p.r*(1-u*.35),Math.atan2(p.vy,p.vx),1.7,Math.min(1,out*2.4));
  else if(p.t==='shard')shard(p.x,p.y,p.r,p.turn,Math.min(1,out*2.2));
  else if(p.t==='spark'){const l=.026;c.globalAlpha=out;c.strokeStyle='#ffe978';c.lineWidth=p.r;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-p.vx*l,p.y-p.vy*l);c.stroke()}
  else if(p.t==='arc')arc(p.x,p.y,p.turn,6,6+p.to*Math.min(1,u*3.2),p.seed,t,out,1.9);
  else if(p.t==='ring'){const e=1-(1-u)**3,r=p.r+(p.to-p.r)*e;c.globalAlpha=out*.85;c.strokeStyle='#8fdcff';c.lineWidth=5*out+.5;c.beginPath();c.ellipse(p.x,p.y,r,r*.62,0,0,TAU);c.stroke()}
 }
 const ease=u=>u<.5?2*u*u:1-(2-2*u)**2/2;
 const spot=(f,u)=>{const a=(1-u)*(1-u),b=2*u*(1-u),d=u*u;return [a*f.from.x+b*f.via.x+d*f.to.x,a*f.from.y+b*f.via.y+d*f.to.y]};
 function frame(now){
  const dt=Math.min(.034,(now-last)/1000||.016);last=now;c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,innerWidth,innerHeight);
  const busy=flights.length>4?.4:flights.length>2?.65:1;
  for(const f of flights){
   const u=Math.min(1,(now-f.start)/f.time),[x,y]=spot(f,ease(Math.max(0,u))),K=KINDS[f.kind];
   if(!f.landed){
    const v={x:(x-f.x)/dt,y:(y-f.y)/dt},steps=Math.max(1,Math.min(4,Math.round(Math.hypot(x-f.x,y-f.y)/20)));
    if(Math.hypot(v.x,v.y)>20)f.turn=Math.atan2(v.y,v.x);
    for(let i=1;i<=steps;i++)K.trail(f,f.x+(x-f.x)*i/steps,f.y+(y-f.y)*i/steps,v,busy);
    f.x=x;f.y=y;if(u>=1){f.landed=true;K.hit(f,x,y,busy);f.done()}
   }
   for(const p of f.parts){p.age=(p.age||0)+dt;const d=p.drag?Math.exp(-p.drag*dt):1;p.vx=(p.vx||0)*d;p.vy=(p.vy||0)*d+(p.g||0)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.spin)p.turn+=p.spin*dt}
   f.parts=f.parts.filter(p=>p.age<p.life);
   for(const p of f.parts){c.globalCompositeOperation=ADD[p.t]?'lighter':'source-over';paint(p,now)}
   if(!f.landed){c.globalCompositeOperation=f.kind==='fire'||f.kind==='volt'?'lighter':'source-over';c.globalAlpha=1;K.head(f,x,y,f.turn,now)}
  }
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
  flights=flights.filter(f=>!f.landed||f.parts.length);
  if(flights.length)requestAnimationFrame(frame);else{running=false;c.clearRect(0,0,innerWidth,innerHeight);canvas.remove()}
 }
 function size(){scale=Math.min(2,devicePixelRatio||1);const w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}}
 /* Every power comes once before any of them comes back, and never the same one twice in a row. */
 let bag=[],before='';
 window.nextPower=()=>{if(!bag.length){bag=['star',...Object.keys(KINDS)].sort(()=>Math.random()-.5);if(bag[bag.length-1]===before)bag.reverse()}return before=bag.pop()};
 window.powerAttack=(kind,from,to,time)=>new Promise(done=>{
  if(!canvas){canvas=document.createElement('canvas');canvas.className='fly-power';canvas.setAttribute('aria-hidden','true');c=canvas.getContext('2d')}
  if(!running){size();document.body.append(canvas)}
  const dx=to.x-from.x,dy=to.y-from.y,bend=rnd(.1,.2)*(Math.random()<.5?-1:1);
  flights.push({kind,from,to,via:{x:from.x+dx/2-dy*bend,y:from.y+dy/2+dx*bend},time,start:performance.now(),x:from.x,y:from.y,turn:Math.atan2(dy,dx),seed:rnd(0,9),parts:[],done});
  setTimeout(done,time+400);
  if(!running){running=true;last=performance.now();requestAnimationFrame(frame)}
 })
})();
