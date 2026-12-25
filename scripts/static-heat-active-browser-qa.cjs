'use strict';
// Isolated localhost only. Run on an exact checked-in build; BASELINE=1 is the negative control.
const assert = require('node:assert/strict');
const { chromium, webkit } = require(process.env.PW_PACKAGE || 'playwright');
const origin = new URL(process.env.APP_URL || 'http://127.0.0.1:4173').origin;
assert(['localhost', '127.0.0.1'].includes(new URL(origin).hostname));
const baseline = process.env.BASELINE === '1';
const labels = {
  en: { start:'Start training', zero:'0 | No pain', stop:'Stop training', complete:'Complete session', save:'Save log', recover:'Use recovery mode today', heatHint:'Remove the heat and stop right away if it feels too hot, burns, or causes discomfort, sharp pain, numbness, or dizziness.', genericHint:'Move slowly, stay in control, and keep breathing. Stop right away for sharp pain, numbness, or dizziness.', heatLabel:'Heat and relaxation', progress:(n)=>`Current set 1 of ${n===1?1:2}. Do ${n===1?1:5} reps.`, newProgress:'Current set 1 of 1. Heat and relaxation.', reps:n=>`Do ${n} reps` },
  'zh-TW': { start:'開始訓練', zero:'0｜沒有疼痛', stop:'停止訓練', complete:'完成訓練', save:'儲存紀錄', recover:'今天使用恢復模式', heatHint:'過熱、皮膚灼熱、不適、尖銳疼痛、麻木或頭暈，請立即移開熱源並停止。', genericHint:'慢慢做，保持呼吸。任何尖銳疼痛、麻、暈，請立即停止。', heatLabel:'熱敷與放鬆', progress:(n)=>`目前第 1 組，共 ${n===1?1:2} 組。請做 ${n===1?1:5} 次。`, newProgress:'目前第 1 組，共 1 組。熱敷與放鬆。', reps:n=>`做 ${n} 次` }
};
async function run(browser, engine, width, lang, heat, mode) {
  const L=labels[lang], id=heat?'neck-heat-relax':'neck-rotation-stretch';
  const ctx=await browser.newContext({ viewport:{width,height:844}, isMobile:true, hasTouch:true, serviceWorkers:'block' });
  try {
    await ctx.route('**/*', r => new URL(r.request().url()).origin===origin ? r.continue() : r.abort());
    await ctx.addInitScript(({lang, expectedOrigin}) => {
      if(window.top !== window || location.origin !== expectedOrigin)return;
      if(localStorage.getItem('qa-seeded'))return;
      const now=new Date();
      localStorage.setItem('qa-seeded','true');
      localStorage.setItem('rehab.language.v1',lang);
      localStorage.setItem('rehab.onboardingSeen.v1','true');
      localStorage.setItem('rehab.safetyGate.v1',JSON.stringify({completed:true,blocked:false,redFlags:[],safetyDate:now.toLocaleDateString('en-CA'),completedAt:now.toISOString()}));
      localStorage.setItem('rehab.trainingLogs.v2','[]');
    },{lang,expectedOrigin:origin});
    const p=await ctx.newPage(), errors=[];p.on('pageerror',e=>errors.push(e.message));
    // Heat-only warning parity from actual detail and direct pre-start surfaces.
    const heatWarnings=lang==='en'?['prevent burns','reduced temperature sensation','acute injury','electric blanket is for warmth']:['避免燙傷','溫度感覺遲鈍','急性受傷','電熱毯僅供保暖'];
    const heatStops=lang==='en'?['Remove the heat immediately','sharp pain','numbness','dizziness']:['立即移開熱源','尖銳疼痛','麻木','頭暈'];
    if(!baseline){
      await p.goto(origin+'/exercise/'+id);
      const detailSafety=p.locator('#safety');await detailSafety.waitFor();
      if(heat)for(const warning of [...heatWarnings,...heatStops])assert((await detailSafety.innerText()).includes(warning),`detail safety missing: ${warning}`);
      else for(const warning of heatWarnings)assert(!(await detailSafety.innerText()).includes(warning),`neighbor safety leaked: ${warning}`);
    }
    await p.goto(origin+'/session/'+id);
    if(!baseline){
      const pre=p.locator('[aria-labelledby="heat-safety-title"]');
      if(heat){await pre.waitFor();for(const warning of heatWarnings)assert((await pre.innerText()).includes(warning),`pre-start safety missing: ${warning}`);}
      else assert.equal(await pre.count(),0,'no extra warning on movement control');
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    }
    const start=p.getByRole('button',{name:L.start,exact:true});
    await start.waitFor();assert(await start.isDisabled(),'missing pain remains blocked');
    if(mode==='normal') await p.getByRole('button',{name:L.zero,exact:true}).click();
    else { await p.locator('input[type=range]').fill('4'); await p.getByRole('checkbox',{name:L.recover}).setChecked(mode==='checked'); }
    assert(await start.isEnabled());await start.click();
    const card=p.locator('section.card').filter({has:p.locator('[role=status][aria-live=polite]')});await card.waitFor();
    const fixed=heat&&!baseline;
    const hint=card.locator('h1 + p');assert.equal(await hint.innerText(),fixed?L.heatHint:L.genericHint);
    const progress=card.locator('[role=status][aria-live=polite]');
    assert.equal(await progress.getAttribute('aria-label'),fixed?L.newProgress:L.progress(heat?1:5));
    assert.equal(await progress.locator('div').last().innerText(),fixed?L.heatLabel:L.reps(heat?1:5));
    assert.equal(await card.locator('details').count(),1);await card.locator('summary').click();assert(await card.locator('details').evaluate(e=>e.open));
    if(heat&&!baseline)for(const warning of [...heatWarnings,...heatStops])assert((await card.locator('details').innerText()).includes(warning),`active safety missing: ${warning}`);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    const completed=heat&&mode==='normal';
    await p.getByRole('button',{name:completed?L.complete:L.stop,exact:true}).click();
    const save=p.getByRole('button',{name:L.save,exact:true});await save.waitFor();assert(await save.isDisabled());
    await p.getByRole('button',{name:L.zero,exact:true}).click();
    await save.click();await p.locator('#session-saved-title').waitFor();
    const logs=await p.evaluate(()=>JSON.parse(localStorage.getItem('rehab.trainingLogs.v2')));
    assert.equal(logs.length,1);const log=logs[0];
    assert.equal(log.exerciseId,id);assert.equal(log.plannedSets,heat?1:2);assert.equal(log.plannedReps,heat?1:5);assert.equal(log.painBefore,mode==='normal'?0:4);assert.equal(log.painAfter,0);assert.equal(log.recoveryMode,mode==='checked');assert.equal(log.stoppedEarly,!completed);assert.equal(log.setsCompleted,completed?1:0);assert.equal(log.repsCompleted,completed?1:0);
    assert.deepEqual(errors,[]);console.log('PASS',JSON.stringify({engine,width,lang,id,mode,baseline}));
  }finally{await ctx.close();}
}
(async()=>{let total=0;const engines=process.env.ENGINES?.split(',')||['chromium','webkit'];for(const name of engines){const engine=name==='chromium'?chromium:webkit;const launch=name==='chromium'&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{};const browser=await engine.launch(launch);try{for(const width of [320,375,390])for(const lang of ['zh-TW','en'])for(const heat of [true,false])for(const mode of ['normal','unchecked','checked']){await run(browser,name,width,lang,heat,mode);total++;}}finally{await browser.close();}}console.log('TOTAL',total);})().catch(e=>{console.error(e);process.exit(1)});
