const original = '/exercise-visuals/movements/';
const repo = 'https://github.com/f8qtn9kycq-crypto/rehab-workout/blob/eed70ab/src/data/exercises.ts';
const fallbackMode = new URLSearchParams(location.search).get('png') === '1';
const exercises = [
  {id:'shoulder-neck-chin-tuck', name:['下巴內收','Chin tuck'], line:'L311-L334',
    steps:[
      ['chin-start','雙眼平視，頭頂向上延伸。','Look straight ahead and lengthen through the crown.'],
      ['chin-retract','下巴輕輕往後收，不低頭。','Gently glide the chin back without looking down.','chin'],
      ['chin-start','放鬆，回到起始姿勢。','Relax and return to the starting position.'],
    ]},
  {id:'hip-sit-to-stand', name:['坐到站','Sit to stand'], line:'L252-L282',
    steps:[
      ['sit','坐在穩固椅子上，雙腳平放。','Sit on a stable chair with both feet flat.'],
      ['stand','身體微微前傾，再站起。','Lean slightly forward, then stand.'],
      ['sit','臀部向後，慢慢坐回。','Move the hips back and sit down slowly.'],
    ]},
  {id:'shoulder-neck-band-row-low', name:['低位彈力帶划船','Low band row'], line:'L521-L547',
    steps:[
      ['reach','坐姿示意。彈力帶固定在穩定的胸口高度位置。','Seated example. Use a stable anchor at chest height.'],
      ['row','手肘靠近身體，慢慢往後帶。','Keep the elbows near your sides and draw them back slowly.','row'],
      ['reach','不聳肩，慢慢回到起始位置。','Return slowly without shrugging.'],
    ]},
];
const words = [
  {lang:'English', eyebrow:'圖解設計預覽', heading:'動作分解圖', title:'動作圖解試作', sub:'同一動作，比較原圖與新版。只供設計審閱。', choose:'選擇動作', original:'原圖', demo:'新版', before:'上一步', after:'下一步', still:'箭頭只標示往後的方向，不代表距離。', fallback:'新版圖未載入，顯示原圖。', old:'目前動作庫的 PNG。', source:'動作資料與出處', footer:'文字沿用動作庫；插圖尚待人工核對，不是新增的練習處方。'},
  {lang:'繁體中文', eyebrow:'Illustration pilot', heading:'Movement in steps', title:'Movement illustration pilot', sub:'Compare the current artwork with the pilot. For design review only.', choose:'Choose an exercise', original:'Original', demo:'Pilot', before:'Previous', after:'Next', still:'The arrow shows the backward direction, not the distance.', fallback:'The pilot image did not load. Showing the original.', old:'Current exercise library PNG.', source:'Exercise data and source notes', footer:'Cues come from the exercise library. Pilot artwork still needs human review and is not a new prescription.'},
];
const paths = {chin:'M 62 22 H 53 M 56 19 L 53 22 L 56 25', row:'M 22 45 H 8 M 12 41 L 8 45 L 12 49'};
let lang=0, selected=0, page=0, mode='demo';
const el = id => document.getElementById(id);
function button(label, attrs, callback) {
  const b=document.createElement('button'); b.type='button'; b.textContent=label;
  for (const [key,value] of Object.entries(attrs)) b.setAttribute(key,value);
  b.addEventListener('click',callback);
  return b;
}
function render(focusId) {
  const w=words[lang], ex=exercises[selected], [asset,zh,en,arrow]=ex.steps[page];
  document.documentElement.lang=lang ? 'en' : 'zh-Hant';
  document.title=w.title+' · Rehab Workout';
  el('language').textContent=w.lang; el('language').lang=lang ? 'zh-Hant' : 'en';
  for (const id of ['eyebrow','heading','sub']) el(id).textContent=w[id];
  el('exercises').setAttribute('aria-label',w.choose);
  el('exercises').replaceChildren(...exercises.map((x,i)=>{
    const card=button(x.name[lang],{id:'exercise-'+i,'aria-pressed':String(i===selected)},()=>{ selected=i; page=0; render('exercise-'+i); });
    const thumb=new Image(); thumb.alt=''; thumb.width=48; thumb.height=48;
    thumb.addEventListener('error',()=>{thumb.src=original+x.id+'.png';},{once:true});
    thumb.src=fallbackMode ? original+x.id+'.png' : './assets/'+x.steps[0][0]+'.webp';
    card.prepend(thumb);
    return card;
  }));
  const panel=el('panel');
  panel.innerHTML=`<div class="panel-heading"><h2 id="exercise-title"></h2><div class="modes"></div></div>
  <div class="frame"><img id="pose" alt=""><svg class="overlay" width="320" height="250" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true" hidden><path fill="none" stroke="#214d45" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" paint-order="stroke" vector-effect="non-scaling-stroke"/></svg></div>
  <p class="caption" aria-live="polite"></p><div class="controls"></div>`;
  panel.querySelector('h2').textContent=ex.name[lang];
  panel.querySelector('.modes').append(...['original','demo'].map(key=>button(w[key],{id:key,'aria-pressed':String(key===mode)},()=>{mode=key; render(key);})));
  const img=el('pose'), overlay=panel.querySelector('svg'), caption=panel.querySelector('.caption'), controls=panel.querySelector('.controls');
  const note=state=>{
    caption.replaceChildren(document.createTextNode(state==='demo' ? [zh,en][lang] : w[state]));
    if (state==='demo'&&arrow==='chin') { const hint=document.createElement('span'); hint.textContent=w.still; caption.append(hint); }
  };
  if (mode==='demo'&&!fallbackMode) {
    img.alt=ex.name[lang]+' '+(page+1)+' / '+ex.steps.length;
    img.className='preview'; note('demo');
    img.addEventListener('error',()=>{ img.src=original+ex.id+'.png'; img.alt=ex.name[lang]; overlay.setAttribute('hidden',''); note('fallback'); },{once:true});
    if (arrow) { overlay.querySelector('path').setAttribute('d',paths[arrow]); img.addEventListener('load',()=>{if(img.src.endsWith('.webp')) overlay.removeAttribute('hidden');},{once:true}); }
    img.src='./assets/'+asset+'.webp';
  } else {
    img.alt=ex.name[lang];
    img.src=original+ex.id+'.png'; note(mode==='demo'?'fallback':'old');
  }
  controls.hidden=mode!=='demo';
  const prior=button('‹ '+w.before,{id:'prev'},()=>{page--;render(page===0?'next':'prev');});
  const next=button(w.after+' ›',{id:'next'},()=>{page++;render(page===ex.steps.length-1?'prev':'next');});
  const output=document.createElement('output'); output.textContent=(page+1)+' / '+ex.steps.length;
  prior.disabled=page===0; next.disabled=page===ex.steps.length-1; controls.append(prior,output,next);
  const reference=document.createElement('a'); reference.textContent=w.source; reference.href=repo+'#'+ex.line;
  el('footer').replaceChildren(document.createTextNode(w.footer+' '),reference);
  if (focusId) el(focusId)?.focus();
}
el('language').addEventListener('click',()=>{lang=1-lang;render('language');});
render();
