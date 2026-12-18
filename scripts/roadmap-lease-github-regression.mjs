import { makeStore } from './roadmap-lease-github.mjs';

function fixtures(){
  const sha=n=>n.toString(16).padStart(40,"0"),base=sha(1),ref="refs/heads/automation/roadmap-lease",path=".github/roadmap-lease-state.json",repoName="f8qtn9kycq-crypto/rehab-workout";
  const empty={fence:0,lease:null};
  const encode=s=>({path,type:"file",encoding:"base64",size:Buffer.byteLength(JSON.stringify(s)),content:Buffer.from(JSON.stringify(s)).toString("base64")});
  let seq=10,head=base,mode="",calls=[],commits=new Map([[base,{sha:base,tree:{sha:sha(2)},state:empty}]]),trees=new Map();
  const request=async(method,url,body)=>{
    calls.push({method,url,body});
    if(method==="GET"&&url.includes("/git/ref/"))return {ref,object:{type:"commit",sha:head}};
    if(method==="GET"&&url.includes("/contents/"))return mode==="bad-file"?{type:"dir"}:encode(commits.get(url.split("ref=")[1]).state);
    if(method==="GET"&&url.includes("/git/commits/"))return commits.get(url.split("/").pop());
    if(method==="POST"&&url.endsWith("/git/trees")){const s=sha(seq++);trees.set(s,JSON.parse(body.tree[0].content));return {sha:s};}
    if(method==="POST"&&url.endsWith("/git/commits")){const s=sha(seq++);const c={sha:s,parents:body.parents.map(sha=>({sha})),tree:{sha:body.tree},state:trees.get(body.tree)};commits.set(s,c);return c;}
    if(method==="PATCH"&&url.includes("/git/refs/")){
      if(body.force!==false)throw Error("force forbidden");
      if(commits.get(body.sha).parents[0].sha!==head){const e=Error("non-fast-forward");e.status=422;throw e;}
      head=body.sha;
      if(mode==="lost-response")throw Error("lost response");
      return {ref,object:{sha:head}};
    }
    throw Error("unexpected request");
  };
  let serial=0;
  const store=makeStore({request,nonce:()=>("fixture-transaction-"+(++serial).toString().padStart(8,"0")),repoName});
  return {store,request,base,calls,getHead:()=>head,setMode:m=>mode=m};
}

async function test(){
  let n=0;const check=x=>{if(!x)throw Error("fixture "+(n+1));n++};
  const f=fixtures(),s=await f.store.read();check(s.version===f.base&&s.state.fence===0);
  const a={fence:1,lease:{key:"owner/repo#1",owner:"one"}},b={fence:1,lease:{key:"owner/repo#2",owner:"two"}};
  const both=await Promise.all([f.store.compareAndSwap(s.version,a),f.store.compareAndSwap(s.version,b)]);
  check(both.filter(Boolean).length===1);
  const latest=await f.store.read();check(latest.version===f.getHead()&&latest.state.fence===1);
  check(await f.store.compareAndSwap(s.version,b)===false);
  check(f.calls.filter(c=>c.method==="PATCH").every(c=>c.body.force===false));
  check(new Set(f.calls.filter(c=>c.method==="POST"&&c.url.endsWith("/git/commits")).map(c=>c.body.message)).size===2);
  f.setMode("lost-response");let threw=false;try{await f.store.compareAndSwap(latest.version,{fence:2,lease:null})}catch{threw=true}check(threw);
  f.setMode("");check((await f.store.read()).state.fence===2);
  f.setMode("bad-file");threw=false;try{await f.store.read()}catch{threw=true}check(threw);
  threw=false;try{makeStore({request:()=>{},nonce:()=>{},repoName:"other/repo"})}catch{threw=true}check(threw);
  return n;
}
console.log('GitHub lease store mock fixtures passed:',await test());
