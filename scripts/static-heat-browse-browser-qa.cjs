'use strict';
// Compare exactly released baseline and candidate. Only synthetic data on isolated localhost.
const assert=require('node:assert/strict');
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const origins=[process.env.BASE_URL,process.env.APP_URL].map(u=>new URL(u).origin);
assert(new Set(origins).size===2&&origins.every(u=>['127.0.0.1','localhost'].includes(new URL(u).hostname)));
const heat='neck-heat-relax',rotation='neck-rotation-stretch',ytw='catalog-prone-ytw';
const labels={en:{duration:'15 min',query:'Heat and relaxation position',dose:['sets','reps','sec rest'],start:'Start training',zero:'0 | No pain'},'zh-TW':{duration:'15 分鐘',query:'熱敷與放鬆擺位',dose:['組','次','秒休息'],start:'開始訓練',zero:'0｜沒有疼痛'}};
const doseSelector='div.grid.grid-cols-3.gap-2.text-center.text-sm';
const card=(p,id)=>p.locator('article').filter({has:p.locator(`a[href^="/exercise/${id}"]`)});
const text=loc=>loc.evaluate(e=>e.innerText.replace(/\s+/g,' ').trim());
async function snapshots(browser,origin,width,lang,old){
 const l=labels[lang],ctx=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 try{
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await ctx.addInitScript(({lang,origin})=>{if(window.top!==window||location.origin!==origin||localStorage.getItem('qa-seeded'))return;const now=new Date();localStorage.setItem('qa-seeded','true');localStorage.setItem('rehab.language.v1',lang);localStorage.setItem('rehab.onboardingSeen.v1','true');localStorage.setItem('rehab.safetyGate.v1',JSON.stringify({completed:true,blocked:false,redFlags:[],safetyDate:now.toLocaleDateString('en-CA'),completedAt:now.toISOString()}));localStorage.setItem('rehab.trainingLogs.v2','[]');},{lang,origin});
  const page=await ctx.newPage(),errors=[],result={};page.on('pageerror',e=>errors.push(e.message));
  async function go(path){await page.goto(origin+path);await page.locator('main,.page').first().waitFor();}
  async function verifyDose(loc,id){
   await loc.waitFor();const grid=loc.locator(doseSelector),hasGrid=id===rotation||(id===heat&&old);
   assert.equal(await grid.count(),hasGrid?1:0,`dose ${old?'baseline':'candidate'} ${id}`);
   if(hasGrid){const expected=id===heat?[1,1,0]:[2,5,20];assert.deepEqual(await grid.locator(':scope > div').evaluateAll(es=>es.map(e=>e.innerText.replace(/\s+/g,' ').trim())),expected.map((v,i)=>`${v} ${l.dose[i]}`));}
   return loc.evaluate((el,{selector,id})=>{const copy=el.cloneNode(true);if(id==='neck-heat-relax')copy.querySelector(selector)?.remove();return{html:copy.innerHTML,links:[...copy.querySelectorAll('a')].map(a=>a.getAttribute('href'))};},{selector:doseSelector,id});
  }
  const checkOverflow=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  for(const [surface,route] of [['filtered','/exercises?mode=all&bodyArea=shoulder_neck'],['shoulder','/shoulder-neck']]){
   await go(route);for(const id of [heat,rotation]){const c=card(page,id);result[surface+id]=await verifyDose(c,id);if(id===heat){assert((await text(c)).includes(l.duration),'duration badge retained');assert(result[surface+id].links.some(a=>a.includes('#record')),'record link retained');}}
   await checkOverflow();
  }
  await go('/exercises?mode=all&bodyArea=all&q='+encodeURIComponent(l.query));const searched=card(page,heat);result.search=await verifyDose(searched,heat);assert((await text(searched)).includes(l.duration));await checkOverflow();
  await go('/exercises?mode=all&bodyArea=shoulder');result.ytw=await verifyDose(card(page,ytw),ytw);await checkOverflow();
  for(const id of [heat,rotation]){
   await go('/exercise/'+id+'#start');const start=page.locator('#start');result[id+'start']=await verifyDose(start,id);
   const overview=page.locator('#overview');assert.equal(await overview.count(),1);if(id===heat)assert((await text(overview)).includes(l.duration),'detail duration retained');
   for(const section of ['overview','steps','safety','record']){const target=page.locator('#'+section);await target.waitFor({state:'attached'});result[id+section]=await text(target);}
   await checkOverflow();const link=start.getByRole('link',{name:l.start,exact:true});assert.equal(await link.getAttribute('href'),'/session/'+id);await link.click();await page.waitForURL('**/session/'+id);const launch=page.getByRole('button',{name:l.start,exact:true});await launch.waitFor();assert(await launch.isDisabled(),'missing pain disabled');await page.getByRole('button',{name:l.zero,exact:true}).click();assert(await launch.isEnabled());
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('rehab.trainingLogs.v2'))),[],'no record created by browsing');
  }
  assert.deepEqual(errors,[]);return result;
 }finally{await ctx.close();}
}
(async()=>{let total=0;const engines=(process.env.ENGINES||'chromium,webkit').split(',');for(const name of engines){const engine=name==='chromium'?chromium:webkit;const options=name==='chromium'&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{};const browser=await engine.launch(options);try{for(const width of [320,375,390])for(const lang of ['zh-TW','en']){const base=await snapshots(browser,origins[0],width,lang,true),head=await snapshots(browser,origins[1],width,lang,false);assert.deepEqual(head,base,'excluding only heat tiles, exact DOM and section text should be unchanged');console.log('PASS',JSON.stringify({name,width,lang,paired:true,heatSurfaces:4,movementSurfaces:3,unspecifiedControl:true,linksGuard:true}));total++;}}finally{await browser.close()}}console.log('TOTAL',total,'paired profiles');})().catch(e=>{console.error(e);process.exit(1)});
