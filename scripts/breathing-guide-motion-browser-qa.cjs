const {chromium,webkit}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=process.env.BREATHING_MOTION_QA_ROOT||path.resolve(__dirname,'../dist'),out=process.env.BREATHING_MOTION_QA_OUT||fs.mkdtempSync(path.join(require('node:os').tmpdir(),'breathing-motion-qa-'));
fs.mkdirSync(out,{recursive:true});console.log('QA output:',out);
const mime={'.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname,f=path.join(dir,p);try{res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f))}catch{res.writeHead(404);res.end()}});
const defs=[
 ['seated-breath-pose.webp',null,[270,204,170,80],[349,227,377,257,1]],
 ['supine-breath-pose.webp',3,[270,237,153,153],[346,286,383,321,-792]],
 ['supine-9090-supported-pose.webp',5,[260,290,151,158],[337,336,379,377,-792]],
 ['supine-9090-hip-lift-pose.webp',6,[245,298,163,155],[324,341,381,376,-792]],
];
function correct(shifts){
 return shifts.length===9&&shifts[0]===0&&shifts[8]===0&&shifts[4]===9&&
  shifts.every((v,i)=>(Number.isInteger(v)||(v===4.5&&(i===2||i===6)))&&(!i||(i<=4?v>shifts[i-1]:v<shifts[i-1])));
}
const results=[];function pass(d){results.push(d);console.log('PASS',JSON.stringify(d));fs.writeFileSync(path.join(out,'native-guide-results.json'),JSON.stringify(results,null,2))}
async function newPage(browser,origin,source,width,test,locale){
 const context=await browser.newContext({locale,viewport:{width,height:800},reducedMotion:test==='reduced'?'reduce':'no-preference',serviceWorkers:'block'});
 await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();if((test==='webp404'||test==='dual404')&&u.pathname.endsWith('/'+source)||test==='dual404'&&u.pathname.endsWith('/'+source.replace('.webp','.png')))return route.fulfill({status:404,body:'missing'});return route.continue();});
 await context.addInitScript(()=>{
  window.__guideQA={samples:{},errors:[],maxActive:0};
  const original=CanvasRenderingContext2D.prototype.putImageData;
  CanvasRenderingContext2D.prototype.putImageData=function(...a){
   const v=original.apply(this,a),stage=this.canvas.closest('[data-guide-motion]');if(!stage||a[1]===0&&a[2]===0)return v;
   const key=stage.dataset.guideMotion,previous=Number(stage.dataset.guideMotionPhase??-1),n=previous===32?1:previous+1,s=window.__guideQA.samples[key]??={};
   // display() stamps the phase immediately after this patch write. Check the
   // actual stamp in a microtask, including the 32 -> 1 wrap without a second 0.
   if((s.cycles??0)<3){
    const tick=s.ticks??0,expected=tick===0?0:(tick-1)%32+1;
    queueMicrotask(()=>{if(n!==expected||stage.dataset.guideMotionPhase!==String(expected))s.orderError=true;});
    if(n%4===0){
     const raw=this.getImageData(0,0,this.canvas.width,this.canvas.height).data;
     if(!s[n])s[n]=raw;
     if(n===32)s.cycles=(s.cycles??0)+1;
     const reference=n===32?s[0]:s[n];
     if(raw!==reference)for(let i=0;i<raw.length;i++)if(raw[i]!==reference[i]){
      s.wrapMismatch=(s.wrapMismatch??0)+1;break;
     }
    }
   }
   s.ticks=(s.ticks??0)+1;
   s.latest=n;window.__guideQA.samples[key]=s;return v;
  };
  const o=new MutationObserver(()=>{window.__guideQA.maxActive=Math.max(window.__guideQA.maxActive,document.querySelectorAll('[data-guide-motion-state="loading"],[data-guide-motion-state="playing"]').length);});
  o.observe(document,{subtree:true,attributes:true,attributeFilter:['data-guide-motion-state']});
  addEventListener('unhandledrejection',e=>window.__guideQA.errors.push(String(e.reason)));
 });
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/breathing/index.html');
 // Browser language coverage. The breathing guide itself is Traditional Chinese.
 const lang=(await p.evaluate(()=>navigator.language)).toLowerCase();
 assert.equal(locale==='en'?lang.split('-')[0]:lang,locale.toLowerCase());
 return {context,p,errors};
}
async function choose(p,source,idx){
 await p.locator('button[data-tab="guide"]:visible').click();if(idx!==null)await p.locator('button[data-supine-variant="'+idx+'"]').click();
 const stage=p.locator('[data-guide-motion="'+source+'"]');await stage.waitFor({state:'visible'});await stage.scrollIntoViewIfNeeded();return stage;
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{for(const engine of [chromium,webkit]){const browser=await engine.launch();try{
  for(const locale of ['zh-TW','en']){
  for(const surface of ['guide','picker'])for(const [source,idx,roi,landmark] of defs)for(const [test,width] of (process.env.BREATHING_MOTION_QA_SMOKE?[['normal',320]]:process.env.BREATHING_MOTION_QA_375_ONLY?[['normal',375]]:[['normal',320],['normal',390],['reduced',375],['webp404',375],['dual404',375]])){
   const {context,p,errors}=await newPage(browser,origin,source,width,test,locale);
   try{
    const sel='[data-guide-motion="'+source+'"]';
    const pickerIndex=idx??4;
    const stage=surface==='guide'?await choose(p,source,idx):p.locator('#practice-picker '+sel);
    if(surface==='picker'){await p.locator('[data-picker-move="'+pickerIndex+'"]').click();await stage.waitFor({state:'visible'});}

    const scope=surface==='picker'?p.locator('#practice-picker'):p.locator('main'),control=scope.locator('[data-guide-motion-control]');
    assert.equal(await control.count(),1);assert(await control.isVisible());
    async function assertVisibleSwitchLabel(){
      const visible=(await control.innerText()).trim(),name=await control.getAttribute('aria-label');
      assert(visible.includes('動畫 / Motion'));assert(name?.includes(visible),`Accessible name "${name}" must contain visible label "${visible}"`);
      assert.equal(await scope.getByRole('switch',{name:visible,exact:false}).count(),1);
    }
    await assertVisibleSwitchLabel();
    if(test==='normal'){
     await p.waitForFunction(s=>document.querySelector(s)?.dataset.guideMotionState==='playing',sel,{timeout:14000});
     await p.waitForFunction(s=>window.__guideQA.samples[s]?.latest>=16,source,{timeout:10000});
     if(width===320)await stage.screenshot({path:path.join(out,engine.name()+'-'+locale+'-'+surface+'-'+source+'-apex.png')});
     await p.waitForFunction(s=>window.__guideQA.samples[s]?.cycles>=3,source,{timeout:14000});
     const d=await p.evaluate(({source,roi,landmark})=>{
      const q=window.__guideQA,s=q.samples[source],a=s[0];
      const phases=[0,4,8,12,16,20,24,28,32];
      function measure(a,pixels,landmark){
       // Track a fixed patch of the resting hand / lower trunk against frame 0.
       // Positive offsets mean right seated, up supine. Search both signs;
       // do not use the renderer or infer movement from the frame number.
       const [left,top,right,bottom,stride]=landmark;
       let best=Infinity,matches=[];
       for(let offset=-11;offset<=11;offset++){
        let error=0;
        for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
         const i=(y*792+x)*4,j=i+offset*stride*4;
         for(let k=0;k<4;k++)error+=(a[i+k]-pixels[j+k])**2;
        }
        if(error<best){best=error;matches=[offset];}
        else if(error===best)matches.push(offset);
       }
       // A half-pixel displacement can be equidistant from offsets 4 and 5.
       if(matches.length===2&&matches[0]===4&&matches[1]===5)return 4.5;
       return matches.length===1?matches[0]:null;
      }
      const shifts=phases.map(n=>measure(a,s[n],landmark));
      let outside=0,changed=0,terminal=0;
      const distinct=[],indices=[];
      for(const n of phases){
       const pixels=s[n];
       let index=distinct.findIndex(prev=>{
        if(prev===pixels)return true;
        for(let i=0;i<pixels.length;i++)if(prev[i]!==pixels[i])return false;
        return true;
       });
       if(index<0){index=distinct.length;distinct.push(pixels);}
       indices.push(index);
       let delta=0;
       for(let i=0;i<a.length;i+=4){
        if(a[i]===pixels[i]&&a[i+1]===pixels[i+1]&&a[i+2]===pixels[i+2]&&a[i+3]===pixels[i+3])continue;
        delta++;const x=(i/4)%792,y=Math.floor(i/4/792);
        if(x<roi[0]||x>=roi[0]+roi[2]||y<roi[1]||y>=roi[1]+roi[3])outside++;
       }
       if(n===16)changed=delta;
       if(n===32)terminal=delta;
      }
      const el=document.querySelector('[data-guide-motion="'+source+'"]');return {shifts,outside,changed,terminal,last:s.latest,cycles:s.cycles,wrapMismatch:s.wrapMismatch??0,orderError:!!s.orderError,distinct:Math.min(new Set(indices.slice(0,5)).size,new Set(indices.slice(4)).size),maxActive:q.maxActive,errors:q.errors,actual:el.querySelector('img').currentSrc,alt:el.querySelector('img').alt,canvasHidden:el.querySelector('canvas').hidden,pictureOpacity:getComputedStyle(el.querySelector('picture')).opacity,overflow:document.documentElement.scrollWidth>innerWidth,store:localStorage.length};
     },{source,roi,landmark});
     assert(correct(d.shifts),'unexpected expansion/recovery '+source+' '+JSON.stringify(d.shifts));
     assert(!d.orderError);assert(d.distinct>=5);assert(d.changed>100);assert.equal(d.terminal,0);assert.equal(d.outside,0);assert(d.cycles>=3);assert.equal(d.wrapMismatch,0);assert(d.maxActive<=1);assert(d.actual.endsWith(source)&&d.alt&&!d.canvasHidden&&d.pictureOpacity==='0'&&!d.overflow);assert.equal(d.store,0);assert.deepEqual(d.errors,[]);
     if(width===320)await stage.screenshot({path:path.join(out,engine.name()+'-'+locale+'-'+surface+'-'+source+'-terminal.png')});
     assert.equal(await control.count(),1);assert.equal(await control.getAttribute('aria-checked'),'true');assert((await control.boundingBox()).height>=44);assert(await control.isVisible());
     await control.click();await p.waitForFunction(s=>document.querySelector(s)?.dataset.guideMotionState==='paused',sel);assert(await stage.locator('canvas').isHidden());assert.equal(await control.getAttribute('aria-checked'),'false');await assertVisibleSwitchLabel();
     const stopped=await p.evaluate(s=>window.__guideQA.samples[s].ticks,source);await p.waitForTimeout(200);assert.equal(await p.evaluate(s=>window.__guideQA.samples[s].ticks,source),stopped);
     await control.focus();await p.keyboard.press('Space');assert.equal(await control.getAttribute('aria-checked'),'true');await assertVisibleSwitchLabel();await stage.scrollIntoViewIfNeeded();await p.waitForFunction(s=>document.querySelector(s)?.dataset.guideMotionState==='playing',sel,{timeout:14000});

     // Prior/current step controls, original enlarged art, and next-step text stay available.
     if(surface==='guide'){
     const diagram=stage.locator('xpath=ancestor::section[contains(@class,"diagram")]');
     await diagram.locator('[data-figure-delta="1"]').click();
     assert(await diagram.locator('figure.is-selected .motion-overlay').isVisible());assert(await diagram.locator('figure.is-selected canvas').count()===0);
     await diagram.locator('figure.is-selected [data-enlarge]').click();
     assert(await p.locator('#figure-dialog').isVisible());assert(await p.locator('#figure-image').isVisible());assert(await p.locator('#figure-dialog canvas').count()===0);
     await p.locator('#close-figure').click();
     }else{
       if(width===320){await p.keyboard.press('Escape');await p.locator('#practice-picker').waitFor({state:'hidden'});assert.equal(await p.evaluate(()=>document.activeElement.dataset.pickerMove),String(pickerIndex));}
       else{await p.locator('#practice-picker [data-detail]').click();await p.locator('#practice-picker').waitFor({state:'hidden'});assert(await p.locator('.guide-page-heading').isVisible());}
     }
     pass({engine:engine.name(),locale,surface,source,width,test,...d});
    }else if(test==='reduced'){
     assert.equal(await stage.getAttribute('data-guide-motion-state'),'reduced');assert(await stage.locator('canvas').isHidden());await p.waitForFunction(s=>document.querySelector(s+' img').naturalWidth===1584,sel);
     await p.emulateMedia({reducedMotion:'no-preference'});await p.waitForTimeout(150);assert.equal(await stage.getAttribute('data-guide-motion-state'),'reduced');pass({engine:engine.name(),locale,surface,source,width,test});
    }else if(test==='webp404'){
     await p.waitForFunction(s=>{const img=document.querySelector(s+' img');return img.naturalWidth===1584&&img.currentSrc.endsWith('.png')},sel,{timeout:10000});assert(await stage.locator('canvas').isHidden());assert(await stage.locator('picture').evaluate(el=>getComputedStyle(el).opacity==='1'));pass({engine:engine.name(),locale,surface,source,width,test});
    }else{
     await stage.locator('.guide-motion-error').waitFor({state:'visible',timeout:10000});assert(await stage.locator('canvas').isHidden());pass({engine:engine.name(),locale,surface,source,width,test});
    }
    assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>localStorage.length),0);
   }finally{await context.close()}
  }
  // Lifecycle: stop on reduced motion change, or leaving guide through navigation.
  for(const test of (process.env.BREATHING_MOTION_QA_375_ONLY?[]:['nav','pref-change','picker-close'])){
   const [source,idx]=defs[0],{context,p,errors}=await newPage(browser,origin,source,390,'normal',locale);
   try{const sel='[data-guide-motion="'+source+'"]';let stage;
    if(test==='picker-close'){await p.locator('[data-picker-move="4"]').click();stage=p.locator('#practice-picker '+sel);}
    else stage=await choose(p,source,idx);await p.waitForFunction(s=>document.querySelector(s)?.dataset.guideMotionState==='playing',sel,{timeout:12000});
    if(test==='nav'){await p.locator('button[data-tab="today"]:visible').click();assert.equal(await p.locator('[data-guide-motion]').count(),0);}
    else if(test==='picker-close'){await p.keyboard.press('Escape');await p.locator('#practice-picker').waitFor({state:'hidden'});assert(await stage.locator('canvas').isHidden());assert.equal(await stage.getAttribute('data-guide-motion-state'),'disposed');}
    else{await p.emulateMedia({reducedMotion:'reduce'});await p.waitForFunction(s=>document.querySelector(s)?.dataset.guideMotionState==='reduced',sel);assert(await stage.locator('canvas').isHidden());}
    assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>localStorage.length),0);pass({engine:engine.name(),locale,test});
   }finally{await context.close()}
  }
  }
 }finally{await browser.close()}}}finally{server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
