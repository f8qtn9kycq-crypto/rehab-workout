const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const http=require('http'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
const server=http.createServer((req,res)=>{let p=path.join(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(fs.existsSync(p)&&fs.statSync(p).isDirectory())p=path.join(p,'index.html');if(!fs.existsSync(p)){if(path.extname(p)){res.writeHead(404);return res.end()}p=path.join(root,'index.html')}res.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res)});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let rows=[];
try{for(const engine of [chromium,webkit]){const b=await engine.launch();try{
for(const [w,locale] of [320,375,390,1024].flatMap(w=>[[w,'zh-TW'],[w,'en']])){for(const surface of ['detail','catalog','alphabet','ankle','breathing']){
const ctx=await b.newContext({viewport:{width:w,height:844},reducedMotion:'no-preference'});await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
try{let url=surface==='detail'?'/exercise/knee-calf-raise':surface==='catalog'?'/exercises?mode=all&bodyArea=all&q='+encodeURIComponent(locale==='en'?'Calf raise':'提踵'):surface==='alphabet'?'/exercise/ankle-alphabet':surface==='ankle'?'/ankle-mobility':'/breathing/#guide';
await p.goto(origin+url);if(surface!=='breathing'&&locale==='en')await p.getByRole('button',{name:/切換到英文|Switch to English/}).click();
if(surface==='breathing'&&!await p.locator('details[data-guide-motion-options]').count()){await p.locator('button[data-tab=guide]:visible').first().click();}
const guide=surface==='breathing', options=p.locator(guide?'details[data-guide-motion-options]':'details[data-motion-options]').first(), summary=options.locator('summary'),action=options.locator(guide?'button[data-guide-motion-control]':'button[data-motion-page-control]');
await summary.waitFor({state:'visible',timeout:10000});assert(!await action.isVisible());assert.equal(await p.locator('button[data-motion-page-control][role=switch],button[data-guide-motion-control][role=switch]').count(),0);
const stage=p.locator(guide?'[data-guide-motion]':'[data-exercise-motion]').first();await stage.waitFor({state:'attached',timeout:10000});await stage.scrollIntoViewIfNeeded();
const attr=guide?'data-guide-motion-state':'data-motion-state';
await p.waitForFunction(({attr})=>[...document.querySelectorAll('['+attr+']')].some(x=>['playing','held'].includes(x.getAttribute(attr))),{attr},{timeout:20000});
await summary.focus();await p.keyboard.press('Enter');await action.waitFor({state:'visible'});assert(await action.isEnabled());const rect=await action.boundingBox();assert(rect&&rect.x>=0&&rect.x+rect.width<=w+1&&rect.height>=44);
await p.keyboard.press('Escape');assert(!await action.isVisible());assert(await summary.evaluate(e=>e===document.activeElement));
await summary.click();await action.click();assert(!await action.isVisible());await p.waitForFunction(({attr})=>[...document.querySelectorAll('['+attr+']')].every(x=>!['playing','held'].includes(x.getAttribute(attr))),{attr},{timeout:8000});
await summary.click();await action.click();await stage.scrollIntoViewIfNeeded();await p.waitForFunction(({attr})=>[...document.querySelectorAll('['+attr+']')].some(x=>['playing','held'].includes(x.getAttribute(attr))),{attr},{timeout:20000});
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errs,[]);rows.push({engine:engine.name(),surface,w,locale:guide?'standalone-fixed-bilingual':locale,result:'PASS'});console.log(JSON.stringify(rows.at(-1)));
}catch(e){console.log(JSON.stringify({engine:engine.name(),surface,w,locale,result:'FAIL',error:e.message.slice(0,400)}));rows.push({engine:engine.name(),surface,w,locale,result:'FAIL',error:e.message.slice(0,400)})}finally{await ctx.close()}
}}}finally{await b.close()}}
}finally{if(process.env.QA_RESULT) fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));server.close()}if(rows.some(x=>x.result!=='PASS'))process.exitCode=1})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
