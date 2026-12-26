// Requires Playwright with Chromium and WebKit installed; optional PW_PACKAGE
// points to an existing local installation. No remote site or real user data.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const root=resolve('public/breathing');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
const server=createServer((q,r)=>{
  let name=new URL(q.url,'http://localhost').pathname;
  if(name==='/')name='/index.html';
  try{const data=readFileSync(resolve(root,'.'+name));r.setHeader('content-type',mime[extname(name)]||'application/octet-stream');r.end(data);}
  catch{r.writeHead(404);r.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
try{
for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try{
  // Check actual renderer output at all 28 phases against exact immutable
  // display-resolution source, not inferred coordinates or regex.
  const page=await browser.newPage();
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.goto(origin);
  const pixels=await page.evaluate(async()=>{
   const {HIP_LIFT_SOURCE,createHipLiftRenderer}=await import('/hip-lift-preview.js');
   const image=new Image();image.src=HIP_LIFT_SOURCE;await image.decode();
   const canvas=document.createElement('canvas');canvas.width=760;canvas.height=480;
   const ctx=canvas.getContext('2d'),draw=createHipLiftRenderer(canvas,image);
   const raw=()=>ctx.getImageData(0,0,760,480).data;
   ctx.clearRect(0,0,760,480);ctx.setTransform(.48,0,0,.48,0,0);ctx.drawImage(image,0,0);ctx.setTransform(1,0,0,1,0,0);
   const original=raw();const phases=[];
   let previous;
   for(let f=0;f<28;f++){
    draw(f);const frame=raw();let protectedChanges=0,moving=0,difference=0,delta=0,contactChanges=0;
    let contour=-1;
    for(let y=0;y<480;y++)for(let x=0;x<760;x++){
     const k=(y*760+x)*4,X=(x+.5)/.48,Y=(y+.5)/.48;
     let changed=false;
     for(let z=0;z<4;z++){const d=Math.abs(frame[k+z]-original[k+z]);if(d)changed=true;difference+=d;if(previous)delta+=Math.abs(frame[k+z]-previous[k+z]);}
     // Fixed forearm, wrist, hand, waistband, upper body, wall, ball and feet;
     // source ground line from y=885 onward.
     if(changed){moving++;if(X<=810||X>=1000||Y<=730||Y>=884)protectedChanges++;
       if((X<810&&Y>=620)||(X>=1400)||(Y>=884))contactChanges++;
     }
     if(x===429&&Y<884&&Y>820&&frame[k+3]>=180)contour=y;
    }
    phases.push({f,moving,protectedChanges,contactChanges,difference,delta,contour});previous=frame;
   }
   return phases;
  });
  assert(pixels[0].moving>500);assert.equal(pixels[27].moving,0);
  assert(pixels.every(f=>f.protectedChanges===0&&f.contactChanges===0),JSON.stringify(pixels));
  assert(pixels[0].contour-pixels[27].contour>=4,JSON.stringify(pixels));
  assert(pixels[27].delta<=pixels[25].delta+100,'final resampling pop');
  console.log(engine.name(),'28 pixel phases',JSON.stringify(pixels));
  await page.close();
  for(const width of [320,375,390]){
   const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});
   let release,requestHit;const delayed=new Promise(r=>release=r),hit=new Promise(r=>requestHit=r);
   await context.route('**/*',async r=>{
    const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
    if(u.pathname.endsWith('/hip-lift-preview.js')){requestHit();await delayed;}
    return r.continue();
   });
   const p=await context.newPage();await p.goto(origin);
   await p.locator('.bottom-nav [data-tab=guide]').click();await p.locator('[data-supine-variant="6"]').click();
   const f=p.locator('[data-diagram=guide-6] [data-frame="0"]'),btn=f.locator('[data-hip-lift-toggle]'),canvas=f.locator('canvas');
   const focus=()=>btn.evaluate(e=>document.activeElement===e&&!e.disabled);
   await btn.focus();await p.keyboard.press('Enter');await hit;
   assert.equal(await btn.innerText(),'取消載入');assert(await focus());
   await p.keyboard.press('Space');assert.equal(await btn.innerText(),'播放姿勢示意');assert(await focus());
   release();await p.waitForTimeout(300);assert.equal(await canvas.count(),0);assert(await focus());
   await p.keyboard.press('Enter');await f.getByText('暫停動畫',{exact:true}).waitFor();
   assert(await focus());await p.keyboard.press('Space');await f.getByText('繼續播放',{exact:true}).waitFor();assert(await focus());
   const paused=await canvas.evaluate(c=>c.toDataURL());await p.waitForTimeout(200);assert.equal(await canvas.evaluate(c=>c.toDataURL()),paused);
   await p.keyboard.press('Enter');await f.getByText('暫停動畫',{exact:true}).waitFor();assert(await focus());
   await p.emulateMedia({reducedMotion:'reduce'});await f.getByText('繼續播放',{exact:true}).waitFor();assert(await focus());
   await f.locator('[data-hip-lift-restore]').click();assert(await focus());assert.equal(await canvas.count(),0);assert(await f.locator('.motion-overlay').isVisible());
   console.log(engine.name(),width,'keyboard delayed import cancel, no late callback, pause/resume, reduced, restore PASS');
   await context.close();
  }
 }finally{await browser.close();}
}
}finally{await new Promise(r=>server.close(r));}
