import { transition, transact } from './roadmap-lease.mjs';

async function fixtures(){
  let n=0;const check=x=>{if(!x)throw Error("fixture "+(n+1));n++};
  const empty={fence:0,lease:null},claim={type:"claim",key:"owner/repo#332",owner:"worker:1",ttl:100,eligibilityVerified:true,workerCoverageVerified:true,activeWorkers:0};
  const a=transition(empty,claim,1000);check(a.ok&&a.next.fence===1);
  check(transition(a.next,{...claim,owner:"worker:2"},1001).reason==="occupied");
  check(transition(a.next,{...claim,owner:"worker:2"},2000).reason==="occupied");
  check(transition(empty,{...claim,workerCoverageVerified:false},1000).reason==="unverified-claim");
  check(transition(empty,{...claim,activeWorkers:1},1000).reason==="unverified-claim");
  check(transition(empty,{...claim,eligibilityVerified:false},1000).reason==="unverified-claim");
  const owned={owner:"worker:1",fence:1};
  const attach={type:"attach",...owned,receipt:{id:"run:123",state:"running"}};
  const b=transition(a.next,attach,1001);check(b.ok&&b.next.lease.run.id==="run:123");
  check(transition(a.next,attach,1100).reason==="invalid-run");
  check(transition(b.next,attach,1002).reason==="invalid-run");
  check(transition(b.next,{type:"release",...owned,receipt:{id:"run:999",state:"terminal"}},1002).reason==="worker-not-proven-terminal");
  check(transition(b.next,{type:"release",...owned},2000).reason==="worker-not-proven-terminal");
  check(transition(a.next,{type:"release",...owned},2000).reason==="worker-not-proven-terminal");
  const release=transition(b.next,{type:"release",...owned,receipt:{id:"run:123",state:"terminal"}},2000);check(release.ok&&release.next.lease===null);
  const c=transition(release.next,{...claim,owner:"worker:2"},2001);check(c.ok&&c.next.fence===2);
  check(transition(c.next,{type:"release",...owned},2002).reason==="stale-fence");
  check(transition(a.next,{type:"release",...owned,workerCoverageVerified:true,activeWorkers:0,noDispatchVerified:true},2000).ok);
  check(transition(a.next,{type:"renew",...owned,ttl:100},1100).reason==="invalid-renewal");
  check(transition(a.next,{type:"renew",...owned,ttl:100},1001).next.lease.expires===1101);
  let version=0,state=empty;
  const store={read:async()=>({version:String(version),state}),compareAndSwap:async(v,next)=>{if(v!==String(version))return false;state=next;version++;return true;}};
  const race=await Promise.all([transact(store,claim,1000),transact(store,{...claim,owner:"worker:2"},1000)]);
  check(race.filter(x=>x.ok).length===1&&race.filter(x=>x.reason==="claim-conflict").length===1);
  check((await transact({read:async()=>{throw Error("API fail")}},claim,1000)).reason==="unknown-store");
  check((await transact({read:async()=>({version:"1",state:empty}),compareAndSwap:async()=>{throw Error("lost response")}},claim,1000)).reason==="unknown-store");
  for(const response of [undefined,null,0,"true"]){
    let committed=empty;
    const ambiguous={read:async()=>({version:"1",state:committed}),compareAndSwap:async(v,next)=>{committed=next;return response;}};
    check((await transact(ambiguous,claim,1000)).reason==="unknown-store"&&committed.fence===1);
  }
  return n;
}
console.log('Lease fixtures passed:', await fixtures());
