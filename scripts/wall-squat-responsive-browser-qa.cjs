// Run npm run test:wall-squat-responsive after installing pinned Playwright browsers. Local isolated browser requests and fallback checks only.
const {chromium,webkit}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('assert/strict');const root=path.resolve('dist'),mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'},folder='/exercise-visuals/detail/knee-wall-squat/',main=folder+'breathing-style-v2.webp',alt=folder+'shallow-alternative.webp',png='/exercise-visuals/movements/knee-wall-squat.png';const server=http.createServer((q,r)=>{const u=new URL(q.url,'http://localhost'),p=u.pathname;try{const bytes=fs.readFileSync(path.join(root,path.extname(p)?p:'index.html'));r.writeHead(200,{'Content-Type':mime[path.extname(p)]||'text/html','Cache-Control':'no-store','Content-Length':bytes.length});r.end(bytes);}catch{r.writeHead(404);r.end()}});// Current mobile UI contract: page/card inner width minus 66px, main art
// container keeps 40:23 letterboxing with 2:1 original content, shallow
// art uses 2:1 natural size. Allow one CSS pixel for browser rounding.
const near=(actual,expected,label)=>assert(Math.abs(actual-expected)<=1,`${label}: ${actual} vs ${expected}`);
async function assertArtGeometry(p,img,width,shallow=false){
  await img.scrollIntoViewIfNeeded();
  assert(await img.isVisible(),'art must be visible');
  const g=await img.evaluate(i=>{
    const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};
    const style=getComputedStyle(i),r=rect(i),frame=rect(i.closest('picture')?.parentElement||i.parentElement);
    return {r,frame,fit:style.objectFit,position:style.objectPosition,naturalW:i.naturalWidth,naturalH:i.naturalHeight,viewport:innerWidth,viewportH:innerHeight,scrollW:document.documentElement.scrollWidth,bodyW:document.body.scrollWidth};
  });
  assert(g.scrollW<=width+1&&g.bodyW<=width+1,'no horizontal overflow');near(g.viewport,width,'viewport');near(g.r.w,width-66,'art width');near(g.frame.w,width-66,'frame width');
  near(g.r.h,shallow?g.r.w/2:g.r.w*23/40,'art box height');
  near(g.frame.x,g.r.x,'frame left');near(g.r.x,(width-g.r.w)/2,'centered art');
  assert(g.naturalW>0&&g.naturalH>0,'decoded art');
  assert(Math.abs(g.naturalW/g.naturalH-2)<=.015,'source 2:1 aspect');
  assert(g.r.x>=0&&g.r.right<=width+1&&g.r.y<g.viewportH&&g.r.bottom>0,'art visible within viewport');
  if(shallow){assert(['fill','contain'].includes(g.fit),'shallow not cropped');near(g.r.h,g.r.w*g.naturalH/g.naturalW,'shallow full source');}
  else{assert.equal(g.fit,'contain','main object-fit must preserve full source');assert.equal(g.position,'50% 50%','main source centered');near(g.frame.h,g.r.h,'main frame height');near(g.frame.y,g.r.y,'main frame top');}
  return g;
}
async function proveGeometryAssertions(p,img,width,shallow){
  for(const [css,expect] of [
    ['width:50%!important','art width'],
    ['height:36px!important','art box height'],
    ['object-fit:cover!important',shallow?'shallow not cropped':'main object-fit'],
  ]){
    const saved=await img.evaluate((i,css)=>{const old=i.getAttribute('style');i.setAttribute('style',css);return old},css);
    try{await assert.rejects(()=>assertArtGeometry(p,img,width,shallow),new RegExp(expect));}
    finally{await img.evaluate((i,old)=>old===null?i.removeAttribute('style'):i.setAttribute('style',old),saved);}
  }
  const savedOverflow=await p.evaluate(()=>{const old=document.body.getAttribute('style');document.body.style.cssText+='; width:200vw!important; min-width:200vw!important; overflow-x:visible!important';return old});
  try{await assert.rejects(()=>assertArtGeometry(p,img,width,shallow),/no horizontal overflow/);}
  finally{await p.evaluate(old=>old===null?document.body.removeAttribute('style'):document.body.setAttribute('style',old),savedOverflow);}
  await assertArtGeometry(p,img,width,shallow);
}
const normalModes=['detail','library'].flatMap(surface=>[320,375,390].flatMap(width=>[1,3].flatMap(dpr=>['tw','en'].map(lang=>`normal-${surface}-${width}-${dpr}-${lang}`))));
const rows=[];assert.equal(require('playwright/package.json').version,'1.60.0');
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;try{for(const eng of [chromium,webkit]){const b=await eng.launch();console.log('PINNED BROWSER',eng.name(),b.version(),process.platform,process.arch);try{for(const mode of ['main-derivative','main-original','main-png','shallow-derivative','shallow-original','high-original','library-derivative',...normalModes,'spa-recovery-320','spa-recovery-390','record-direct-320','record-direct-390']){const normal=mode.startsWith('normal-'),spa=mode.startsWith('spa-recovery-'),record=mode.startsWith('record-direct-'),parts=mode.split('-'),dpr=normal?Number(parts[3]):mode==='high-original'?5:1,width=normal||spa||record?Number(parts[2]):mode==='high-original'?390:320,lang=normal&&parts[4]==='en'?'en':'zh-TW',c=await b.newContext({viewport:{width,height:844},deviceScaleFactor:dpr,locale:lang,isMobile:true,hasTouch:true,serviceWorkers:'block'});const requested=[];let p;let recovery=false;try{await c.addInitScript(lang=>{localStorage.setItem('rehab.language.v1',lang);localStorage.setItem('rehab.onboardingSeen.v1','true')},lang);await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();const p=u.pathname;if(p.includes(folder)||p===png)requested.push(p);let fail=(spa&&!recovery&&(p.startsWith(folder+'breathing-style-v2-')||p===main||p===png||p.startsWith(folder+'shallow-alternative-')||p===alt))||(['main-derivative','main-original','main-png','library-derivative'].includes(mode)&&p.startsWith(folder+'breathing-style-v2-'))||( ['main-original','main-png'].includes(mode)&&p===main)||(mode==='main-png'&&p===png)||(['shallow-derivative','shallow-original'].includes(mode)&&p.startsWith(folder+'shallow-alternative-'))||(mode==='shallow-original'&&p===alt);return fail?r.fulfill({status:404,contentType:'text/plain',body:'missing'}):r.continue()});p=await c.newPage();const library=mode==='library-derivative'||mode.startsWith('normal-library');const route=library?'/exercises?mode=all&bodyArea=knee&q='+encodeURIComponent(lang==='en'?'Wall mini squat':'靠牆半蹲'):'/exercise/knee-wall-squat?mode=all'+(spa?'&bodyArea=knee':record?'#record':mode.startsWith('shallow')?'#adjustments':'');await p.goto(origin+route);const mi=p.locator('picture[data-frozen-art-picture] img').first();let geometry;
 if(normal){const w=dpr===1?640:1280,expected=folder+'breathing-style-v2-'+w+'w.webp';await p.waitForFunction(expected=>Array.from(document.images).some(i=>i.currentSrc.endsWith(expected)&&i.complete&&i.naturalWidth>0),expected);assert.equal(await mi.evaluate(i=>new URL(i.currentSrc).pathname),expected);assert(!requested.includes(main));assert.equal(await mi.count(),1);
 const title=lang==='en'?'Wall mini squat':'靠牆半蹲';
 assert(await p.getByRole('heading',{name:title,exact:true}).isVisible(),'correct localized exercise');
 assert.equal(await p.evaluate(()=>localStorage.getItem('rehab.language.v1')),lang);
 geometry={main:await assertArtGeometry(p,mi,width)};
 if(!library){const ai=p.locator('img[src$="shallow-alternative.webp"]');await ai.scrollIntoViewIfNeeded();await ai.evaluate(x=>x.decode());assert.equal(await ai.evaluate(i=>new URL(i.currentSrc).pathname),folder+'shallow-alternative-'+w+'w.webp');assert(!requested.includes(alt));assert(await ai.locator('..').locator('figcaption').isVisible());
 geometry.shallow=await assertArtGeometry(p,ai,width,true);
 assert((await ai.getAttribute('alt')).startsWith(lang==='en'?'Wall squat with a smaller bend':'較淺的靠牆半蹲'));
 if(width===375&&dpr===1&&lang==='zh-TW'){
   await proveGeometryAssertions(p,ai,width,true);
   await proveGeometryAssertions(p,mi,width,false);
   console.log('PASS geometry negative controls',eng.name(),mode);
 }
 }}
 else if(mode==='main-png'){
   const fallback=p.locator('[data-frozen-art-fallback="detail"]');await fallback.waitFor();assert.equal(await mi.count(),0);assert(requested.includes(main)&&requested.includes(png));
   await fallback.locator('a[href="#steps"]').click();await p.waitForFunction(()=>location.hash==='#steps'&&document.getElementById('steps').getBoundingClientRect().top<innerHeight&&document.getElementById('steps').getBoundingClientRect().bottom>0);assert(await p.locator('#steps').isVisible());
 }
 else if(record){
   await p.waitForFunction(()=>location.hash==='#record'&&document.getElementById('record')?.getBoundingClientRect().top<innerHeight&&document.getElementById('record').getBoundingClientRect().bottom>0&&scrollY>0);assert(await p.locator('#record').isVisible());
   assert.equal(new URL(p.url()).pathname,'/exercise/knee-wall-squat');assert.equal(new URL(p.url()).hash,'#record');
 }
 else if(spa){
   await p.locator('[data-frozen-art-fallback="detail"]').waitFor();const ai=p.locator('img[src$="shallow-alternative.webp"]');if(await ai.count())await ai.scrollIntoViewIfNeeded().catch(()=>{});await ai.waitFor({state:'detached'});assert(requested.includes(main)&&requested.includes(png)&&requested.includes(alt));
   await p.evaluate(()=>{window.__wallSquatSpaSentinel='same-document'});recovery=true;const before=requested.length;
   const back=()=>p.locator('a[href="/exercises?mode=all&bodyArea=knee"]').first().click();const open=id=>p.locator(`a[href^="/exercise/${id}?"]:not([href$="#record"])`).first().click();
   await back();await p.waitForURL('**/exercises?mode=all&bodyArea=knee');await open('knee-hamstring-curl');await p.waitForURL('**/exercise/knee-hamstring-curl?*');assert.equal(await p.evaluate(()=>window.__wallSquatSpaSentinel),'same-document');
   await back();await p.waitForURL('**/exercises?mode=all&bodyArea=knee');await open('knee-wall-squat');await p.waitForURL('**/exercise/knee-wall-squat?*');assert.equal(await p.evaluate(()=>window.__wallSquatSpaSentinel),'same-document');
   await p.waitForFunction(()=>Array.from(document.images).some(i=>i.currentSrc.endsWith('/breathing-style-v2-640w.webp')&&i.complete&&i.naturalWidth>0));assert.equal(await mi.evaluate(i=>new URL(i.currentSrc).pathname),folder+'breathing-style-v2-640w.webp');assert.equal(await p.locator('[data-frozen-art-fallback]').count(),0);
   await ai.scrollIntoViewIfNeeded();await ai.evaluate(i=>i.decode());assert.equal(await ai.evaluate(i=>new URL(i.currentSrc).pathname),folder+'shallow-alternative-640w.webp');assert(await ai.locator('..').locator('figcaption').isVisible());assert(requested.slice(before).includes(folder+'shallow-alternative-640w.webp'));
 }
 else if(mode==='shallow-original'){const ai=p.locator('img[src$="shallow-alternative.webp"]');if(await ai.count())await ai.scrollIntoViewIfNeeded().catch(()=>{});await ai.waitFor({state:'detached'});assert(requested.includes(alt));assert(await p.locator('#adjustments').count());}
 else if(mode==='shallow-derivative'){const ai=p.locator('img[src$="shallow-alternative.webp"]');await ai.scrollIntoViewIfNeeded().catch(()=>{});await p.waitForFunction(()=>Array.from(document.images).some(i=>i.currentSrc.endsWith('/shallow-alternative.webp')&&i.naturalWidth>0));assert(await ai.locator('..').locator('figcaption').isVisible());}
 else{const expected=mode==='main-original'?png:main;await p.waitForFunction(({expected})=>Array.from(document.images).some(i=>i.currentSrc.endsWith(expected)&&i.complete&&i.naturalWidth>0),{expected});assert((await mi.evaluate(i=>new URL(i.currentSrc).pathname))===expected);if(mode==='high-original')assert(!requested.some(x=>x.startsWith(folder+'breathing-style-v2-')));}
 if(!library){assert(await p.locator('#steps').count());assert(await p.locator('#safety').count());assert(await p.locator('#record').count());}rows.push({engine:eng.name(),mode,width,dpr,lang,requested,geometry});console.log('PASS',eng.name(),mode,requested,geometry?JSON.stringify(geometry):'');}catch(e){console.log('FAIL',eng.name(),mode,requested,String(e),p?await p.evaluate(()=>Array.from(document.images).map(i=>({url:i.currentSrc,src:i.src,srcset:i.srcset,natural:i.naturalWidth,complete:i.complete,alt:i.alt,y:i.getBoundingClientRect().top}))).catch(()=>null):null);throw e;}finally{await c.close()}}}finally{await b.close()}}}finally{server.close();console.log('DONE',rows.length);}})().catch(e=>{console.error(e);process.exitCode=1});
