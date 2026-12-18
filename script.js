const rows = [...document.querySelectorAll('.beat-row')];
const nowPlaying = document.querySelector('#now-playing');
const playerPlay = document.querySelector('.player-play');
let active = null;
function setPlaying(row) {
  if (active === row) {
    active = null;
    rows.forEach(item => { item.querySelector('.play').classList.remove('is-playing'); item.querySelector('.play').textContent = '▶'; });
    nowPlaying.textContent = 'SELECT A BEAT';
    playerPlay.textContent = '▶';
    return;
  }
  rows.forEach(item => { item.querySelector('.play').classList.remove('is-playing'); item.querySelector('.play').textContent = '▶'; });
  active = row;
  row.querySelector('.play').classList.add('is-playing');
  row.querySelector('.play').textContent = 'Ⅱ';
  nowPlaying.textContent = row.dataset.title;
  playerPlay.textContent = 'Ⅱ';
}
rows.forEach(row => row.querySelector('.play').addEventListener('click', () => setPlaying(row)));
playerPlay.addEventListener('click', () => { if (active) setPlaying(active); else if (rows[0]) setPlaying(rows[0]); });
let cartCount = 0;
document.querySelectorAll('.add').forEach(button => button.addEventListener('click', () => {
  cartCount++;
  document.querySelector('.header-actions b').textContent = cartCount;
  button.textContent = '✓';
  setTimeout(() => button.textContent = '＋', 900);
}));

// Circle of Fifths: each outer major key is paired with its relative minor inside.
const keys = [
  {major:'C', minor:'Am', majorNotes:['C','D','E','F','G','A','B']},
  {major:'G', minor:'Em', majorNotes:['G','A','B','C','D','E','F♯']},
  {major:'D', minor:'Bm', majorNotes:['D','E','F♯','G','A','B','C♯']},
  {major:'A', minor:'F♯m', majorNotes:['A','B','C♯','D','E','F♯','G♯']},
  {major:'E', minor:'C♯m', majorNotes:['E','F♯','G♯','A','B','C♯','D♯']},
  {major:'B', minor:'G♯m', majorNotes:['B','C♯','D♯','E','F♯','G♯','A♯']},
  {major:'F♯', minor:'D♯m', majorNotes:['F♯','G♯','A♯','B','C♯','D♯','E♯']},
  {major:'D♭', minor:'B♭m', majorNotes:['D♭','E♭','F','G♭','A♭','B♭','C']},
  {major:'A♭', minor:'Fm', majorNotes:['A♭','B♭','C','D♭','E♭','F','G']},
  {major:'E♭', minor:'Cm', majorNotes:['E♭','F','G','A♭','B♭','C','D']},
  {major:'B♭', minor:'Gm', majorNotes:['B♭','C','D','E♭','F','G','A']},
  {major:'F', minor:'Dm', majorNotes:['F','G','A','B♭','C','D','E']}
];
const majorQualities = ['', 'm', 'm', '', '', 'm', '°'];
const minorQualities = ['m', '°', '', 'm', 'm', '', ''];
const progressions = {
  major: {
    emotional: {name:'THE OPEN ROAD', degrees:[5,3,1,4], description:'A reflective, modern loop that leaves space for a memorable topline.'},
    uplifting: {name:'THE CLASSIC', degrees:[1,5,6,4], description:'Familiar, balanced and full of lift. A strong place to start a hook.'},
    dark: {name:'SLOW BURN', degrees:[6,4,2,5], description:'A little tension and a late-night pull without losing its melodic centre.'}
  },
  minor: {
    emotional: {name:'AFTER HOURS', degrees:[1,6,3,7], description:'A moody, emotional loop with a natural sense of movement.'},
    uplifting: {name:'THE TURNAROUND', degrees:[6,3,7,1], description:'Starts reflective, then resolves with a satisfying lift back to the root.'},
    dark: {name:'NO WAY OUT', degrees:[1,4,6,5], description:'A darker minor progression with tension that keeps pulling forward.'}
  }
};
const svg = document.querySelector('#fifths-wheel');
let selected = {index:0, mode:'major'};
let selectedProgression = [];
let selectedVibe = 'emotional';
let hasInteractedWithHarmony = false;
const NS = 'http://www.w3.org/2000/svg';
function polar(radius, angle) { const a=(angle-90)*Math.PI/180; return {x:210+radius*Math.cos(a),y:210+radius*Math.sin(a)}; }
function ringPath(inner, outer, start, end) {
  const a=polar(outer,start), b=polar(outer,end), c=polar(inner,end), d=polar(inner,start);
  return `M ${a.x} ${a.y} A ${outer} ${outer} 0 0 1 ${b.x} ${b.y} L ${c.x} ${c.y} A ${inner} ${inner} 0 0 0 ${d.x} ${d.y} Z`;
}
function addSvg(tag, attrs, parent=svg) { const node=document.createElementNS(NS,tag); Object.entries(attrs).forEach(([k,v])=>node.setAttribute(k,v)); parent.appendChild(node); return node; }
function buildWheel() {
  keys.forEach((key,i)=>{
    const start=i*30-15, end=start+30, mid=i*30;
    const major=addSvg('path',{d:ringPath(127,194,start,end),class:'wheel-segment major','data-index':i,'data-mode':'major',tabindex:'0',role:'button','aria-label':`${key.major} major`});
    const minor=addSvg('path',{d:ringPath(64,124,start,end),class:'wheel-segment minor','data-index':i,'data-mode':'minor',tabindex:'0',role:'button','aria-label':`${key.minor} minor`});
    const p1=polar(159,mid), p2=polar(94,mid);
    addSvg('text',{x:p1.x,y:p1.y,class:'wheel-label','data-label-index':i,'data-label-mode':'major'}).textContent=key.major;
    addSvg('text',{x:p2.x,y:p2.y,class:'wheel-label minor-label','data-label-index':i,'data-label-mode':'minor'}).textContent=key.minor;
    [major,minor].forEach(segment=>{
      segment.addEventListener('click',()=>{hasInteractedWithHarmony=true;selectKey(i,segment.dataset.mode);});
      segment.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();hasInteractedWithHarmony=true;selectKey(i,segment.dataset.mode);}});
    });
  });
}
function chordNames(index,mode) {
  const notes=keys[index].majorNotes;
  const scale=mode==='major'?notes:[notes[5],notes[6],notes[0],notes[1],notes[2],notes[3],notes[4]];
  const qualities=mode==='major'?majorQualities:minorQualities;
  return scale.map((note,i)=>({note:note+qualities[i],degree:mode==='major'?['I','ii','iii','IV','V','vi','vii°'][i]:['i','ii°','III','iv','v','VI','VII'][i]}));
}
function selectKey(index,mode) {
  selected={index,mode};
  const key=keys[index];
  const label=mode==='major'?`${key.major} MAJOR`:`${key.minor} MINOR`;
  document.querySelector('#selected-key').textContent=mode==='major'?key.major:key.minor;
  document.querySelector('#selected-mode').textContent=label;
  document.querySelector('#key-label').textContent=label;
  svg.querySelectorAll('.wheel-segment').forEach(el=>el.classList.toggle('selected',Number(el.dataset.index)===index&&el.dataset.mode===mode));
  svg.querySelectorAll('.wheel-label').forEach(el=>el.classList.toggle('selected-label',Number(el.dataset.labelIndex)===index&&el.dataset.labelMode===mode));
  const chords=chordNames(index,mode);
  document.querySelector('#chord-grid').innerHTML=chords.map((c,i)=>`<button type="button" class="chord-chip" data-chord-index="${i}" aria-label="Play ${c.note}"><b>${c.note}</b><span>${c.degree}</span></button>`).join('');
  document.querySelectorAll('.chord-chip').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('.chord-chip').forEach(chip=>chip.classList.remove('is-auditioning'));button.classList.add('is-auditioning');auditionChord(chords[Number(button.dataset.chordIndex)].note);}));
  renderProgression();
  autoPlayProgression();
}
function renderProgression() {
  const mode=selected.mode, preset=progressions[mode][selectedVibe], chords=chordNames(selected.index,mode);
  selectedProgression=preset.degrees.map(degree=>chords[degree-1].note);
  document.querySelector('#progression-name').textContent=preset.name;
  document.querySelector('#progression-chords').innerHTML=selectedProgression.map((chord,i)=>`<span>${chord}</span>`).join('');
  document.querySelector('#progression-description').textContent=preset.description;
}
document.querySelectorAll('.vibe-tab').forEach(button=>button.addEventListener('click',()=>{
  hasInteractedWithHarmony=true;
  selectedVibe=button.dataset.vibe;
  document.querySelectorAll('.vibe-tab').forEach(tab=>tab.classList.toggle('active',tab===button));
  renderProgression();
  autoPlayProgression();
}));
document.querySelector('#copy-progression').addEventListener('click',async()=>{
  const text=selectedProgression.join(' – ');
  const button=document.querySelector('#copy-progression');
  try { await navigator.clipboard.writeText(text); button.textContent='COPIED ✓'; }
  catch { button.textContent=text; }
  setTimeout(()=>button.textContent='COPY CHORDS ↗',1600);
});
buildWheel();
selectKey(0,'major');

// Browser-native sound engine. These are original synth patches inspired by broad
// production aesthetics, not artist recordings, samples or exact sound-alikes.
let selectedInstrument = 'bells';
let playMode = 'chord';
let audioContext = null;
let progressionTimer = null;
let progressionStep = 0;
let activeVoices = [];
const instrumentButtons = [...document.querySelectorAll('.instrument-button')];
const playProgressionButton = document.querySelector('#play-progression');
const pitchClasses = {'C':0,'B♯':0,'C♯':1,'D♭':1,'D':2,'D♯':3,'E♭':3,'E':4,'F♭':4,'E♯':5,'F':5,'F♯':6,'G♭':6,'G':7,'G♯':8,'A♭':8,'A':9,'A♯':10,'B♭':10,'B':11,'C♭':11};
function getAudio() {
  const AudioCtor=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtor){playProgressionButton.textContent='AUDIO NOT SUPPORTED';return null;}
  if(!audioContext) audioContext=new AudioCtor();
  if(audioContext.state==='suspended') audioContext.resume();
  return audioContext;
}
function chordMidi(chord) {
  const match=chord.match(/^([A-G](?:♯|♭)?)(m|°)?$/); if(!match)return [60,64,67];
  const root=pitchClasses[match[1]]??0, quality=match[2];
  const intervals=quality==='°'?[0,3,6]:quality==='m'?[0,3,7]:[0,4,7];
  return intervals.map(v=>60+root+v);
}
function hz(midi){return 440*Math.pow(2,(midi-69)/12);}
function envelope(gain,when,peak,attack,decay,sustain,release){
  gain.gain.cancelScheduledValues(when);gain.gain.setValueAtTime(.0001,when);
  gain.gain.exponentialRampToValueAtTime(Math.max(.001,peak),when+attack);
  gain.gain.exponentialRampToValueAtTime(Math.max(.0008,peak*sustain),when+attack+decay);
  gain.gain.setValueAtTime(Math.max(.0008,peak*sustain),when+attack+decay);
  gain.gain.exponentialRampToValueAtTime(.0001,when+attack+decay+release);
}
function oscVoice(freq,when,duration,{type='sine',peak=.1,detune=0,attack=.006,decay=.2,sustain=.15,release=.3,destination=audioContext.destination}={}){
  const ctx=audioContext,osc=ctx.createOscillator(),gain=ctx.createGain();
  osc.type=type;osc.frequency.setValueAtTime(freq,when);osc.detune.setValueAtTime(detune,when);
  envelope(gain,when,peak,attack,decay,sustain,Math.max(.04,duration-attack-decay));
  osc.connect(gain);gain.connect(destination);osc.start(when);osc.stop(when+duration+.08);
  activeVoices.push(osc);osc.onended=()=>{activeVoices=activeVoices.filter(v=>v!==osc);};
}
function bellVoice(midi,when,velocity=1){
  const f=hz(midi),ctx=audioContext;
  const out=ctx.createGain();out.gain.value=.78;out.connect(ctx.destination);
  // Bright FM-like metallic partials with fast transient and inharmonic bell modes.
  [[1,.22,1.35],[2.01,.12,.92],[3.9,.055,.58],[6.7,.025,.34],[9.2,.012,.22]].forEach(([ratio,level,tail])=>{
    const osc=ctx.createOscillator(),g=ctx.createGain();osc.type='sine';osc.frequency.setValueAtTime(f*ratio,when);
    g.gain.setValueAtTime(.0001,when);g.gain.exponentialRampToValueAtTime(level*velocity,when+.003);
    g.gain.exponentialRampToValueAtTime(.0001,when+tail);osc.connect(g);g.connect(out);osc.start(when);osc.stop(when+tail+.03);
  });
  // Short, filtered stereo-ish delay adds the bouncing syncopated character.
  const delay=ctx.createDelay(.4),feedback=ctx.createGain(),filter=ctx.createBiquadFilter(),wet=ctx.createGain();
  delay.delayTime.value=.19;feedback.gain.value=.18;filter.type='lowpass';filter.frequency.value=4200;wet.gain.value=.16;
  out.connect(delay);delay.connect(filter);filter.connect(wet);wet.connect(ctx.destination);filter.connect(feedback);feedback.connect(delay);
  setTimeout(()=>{try{out.disconnect();delay.disconnect();filter.disconnect();wet.disconnect();feedback.disconnect();}catch{}},1600);
}
function playLead(midi,when,duration=1.05){
  const ctx=audioContext,f=hz(midi),mix=ctx.createGain(),filter=ctx.createBiquadFilter(),amp=ctx.createGain();
  mix.gain.value=.22;filter.type='lowpass';filter.frequency.setValueAtTime(1900,when);filter.frequency.exponentialRampToValueAtTime(6500,when+.16);filter.Q.value=.7;
  envelope(amp,when,.24,.025,.18,.72,Math.max(.15,duration-.2));mix.connect(filter);filter.connect(amp);amp.connect(ctx.destination);
  [-11,0,11].forEach(det=>{const o=ctx.createOscillator();o.type='sawtooth';o.frequency.setValueAtTime(f,when);o.detune.setValueAtTime(det,when);o.connect(mix);o.start(when);o.stop(when+duration+.08);});
  const sub=ctx.createOscillator(),sg=ctx.createGain();sub.type='triangle';sub.frequency.value=f/2;sg.gain.value=.12;sub.connect(sg);sg.connect(amp);sub.start(when);sub.stop(when+duration+.08);
}
function playBass(midi,when){const f=hz(midi-12);oscVoice(f,when,.78,{type:'sawtooth',peak:.23,attack:.004,decay:.13,sustain:.08,release:.52});oscVoice(f/2,when,.72,{type:'sine',peak:.2,attack:.006,decay:.2,sustain:.05,release:.45});}
function playPiano(midi,when){const f=hz(midi);[[1,.2,1.1],[2,.075,.7],[3,.035,.43],[4.2,.012,.25]].forEach(([r,a,d])=>oscVoice(f*r,when,d,{type:'triangle',peak:a,attack:.003,decay:d*.35,sustain:.02,release:d*.6}));}
function playGuitar(midi,when){const f=hz(midi);oscVoice(f,when,.95,{type:'triangle',peak:.19,attack:.002,decay:.16,sustain:.08,release:.72});oscVoice(f*2.01,when,.46,{type:'sine',peak:.055,attack:.002,decay:.12,sustain:.025,release:.3});oscVoice(f*3,when,.24,{type:'sine',peak:.018,attack:.002,decay:.08,sustain:.01,release:.15});}
function playNote(midi,when){
  if(selectedInstrument==='bells')bellVoice(midi,when);
  else if(selectedInstrument==='lead')playLead(midi,when);
  else if(selectedInstrument==='bass')playBass(midi,when);
  else if(selectedInstrument==='piano')playPiano(midi,when);
  else playGuitar(midi,when);
}
function playChord(chord,when){
  const notes=chordMidi(chord);
  if(playMode==='single'){playNote(notes[0],when);return;}
  // Instrument-appropriate voicing and spacing keeps the presets from sounding like one generic synth.
  const voicing=selectedInstrument==='bass'?[notes[0]-12]:selectedInstrument==='lead'?[notes[0]+12,notes[1]+12,notes[2]+12]:notes;
  voicing.forEach((midi,i)=>playNote(midi,when+i*(selectedInstrument==='bells'?.035:.012)));
}
function auditionChord(chord){hasInteractedWithHarmony=true;const ctx=getAudio();if(!ctx)return;stopProgression();playChord(chord,ctx.currentTime+.025);}
document.querySelectorAll('.note-mode-button').forEach(button=>button.addEventListener('click',()=>{
  playMode=button.dataset.playMode;
  document.querySelectorAll('.note-mode-button').forEach(b=>{const on=b===button;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
}));
function stopProgression(){if(progressionTimer)clearInterval(progressionTimer);progressionTimer=null;progressionStep=0;playProgressionButton.classList.remove('is-playing');playProgressionButton.textContent='Ⅱ STOP';playProgressionButton.hidden=true;}
function startProgression(){
  const ctx=getAudio();if(!ctx)return;if(progressionTimer){stopProgression();return;}if(!selectedProgression.length)return;
  playProgressionButton.hidden=false;playProgressionButton.classList.add('is-playing');playProgressionButton.textContent='Ⅱ STOP';
  const playNext=()=>{if(progressionStep>=selectedProgression.length){stopProgression();return;}playChord(selectedProgression[progressionStep],ctx.currentTime+.025);progressionStep++;};
  playNext();progressionTimer=setInterval(playNext,1120);
}
function autoPlayProgression(){
  if(!hasInteractedWithHarmony)return;
  // A key or mood selection is itself the play action: audition the new loop immediately.
  stopProgression();
  startProgression();
}
instrumentButtons.forEach(button=>button.addEventListener('click',()=>{
  hasInteractedWithHarmony=true;
  selectedInstrument=button.dataset.instrument;
  instrumentButtons.forEach(item=>{const on=item===button;item.classList.toggle('active',on);item.setAttribute('aria-pressed',String(on));});
  autoPlayProgression();
}));
playProgressionButton.addEventListener('click',stopProgression);
playProgressionButton.hidden=true;
