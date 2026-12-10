function validReceipt(r) {return r&&typeof r.id==="string"&&/^[A-Za-z0-9._:-]{1,128}$/.test(r.id)&&["running","terminal"].includes(r.state);}

function validKey(s){return typeof s==="string"&&/^[a-z0-9_.-]+\/[a-z0-9_.-]+#[1-9]\d*$/.test(s);}

function validState(s){return !!s&&Number.isSafeInteger(s.fence)&&s.fence>=0&&((s.lease===null)||(s.lease&&validKey(s.lease.key)&&typeof s.lease.owner==="string"&&/^[A-Za-z0-9._:-]{1,128}$/.test(s.lease.owner)&&Number.isSafeInteger(s.lease.expires)&&s.lease.expires>=0&&(s.lease.run===null||(validReceipt(s.lease.run)&&s.lease.run.state==="running"))));}

function transition(state,cmd,now){
  const deny=reason=>({ok:false,reason});
  if(!validState(state)||!Number.isSafeInteger(now)||now<0||!cmd)return deny("unknown-state");
  const l=state.lease;
  if(cmd.type==="claim"){
    if(l)return deny("occupied");
    if(!validKey(cmd.key)||typeof cmd.owner!=="string"||!/^[A-Za-z0-9._:-]{1,128}$/.test(cmd.owner)||!Number.isSafeInteger(cmd.ttl)||cmd.ttl<1||cmd.ttl>3600000||!Number.isSafeInteger(now+cmd.ttl)||!Number.isSafeInteger(state.fence+1)||cmd.eligibilityVerified!==true||cmd.workerCoverageVerified!==true||cmd.activeWorkers!==0)return deny("unverified-claim");
    return {ok:true,next:{fence:state.fence+1,lease:{key:cmd.key,owner:cmd.owner,expires:now+cmd.ttl,run:null}}};
  }
  if(!l||cmd.fence!==state.fence||cmd.owner!==l.owner)return deny("stale-fence");
  if(cmd.type==="attach"){
    if(l.run||now>=l.expires||!validReceipt(cmd.receipt)||cmd.receipt.state!=="running")return deny("invalid-run");
    return {ok:true,next:{...state,lease:{...l,run:cmd.receipt}}};
  }
  if(cmd.type==="renew"){
    if(now>=l.expires||!Number.isSafeInteger(cmd.ttl)||cmd.ttl<1||cmd.ttl>3600000||!Number.isSafeInteger(now+cmd.ttl))return deny("invalid-renewal");
    return {ok:true,next:{...state,lease:{...l,expires:now+cmd.ttl}}};
  }
  if(cmd.type==="release"){
    // A never-attached dispatch could have started before a crash. Reconciliation
    // must verify the worker inventory and prove absence; expiry alone is never proof.
    if(l.run?(!validReceipt(cmd.receipt)||cmd.receipt.state!=="terminal"||cmd.receipt.id!==l.run.id):cmd.workerCoverageVerified!==true||cmd.activeWorkers!==0||cmd.noDispatchVerified!==true)return deny("worker-not-proven-terminal");
    return {ok:true,next:{fence:state.fence,lease:null}};
  }
  return deny("unknown-command");
}

async function transact(store,cmd,now){
  try{
    const snapshot=await store.read();
    if(!snapshot||typeof snapshot.version!=="string"||!snapshot.version)return {ok:false,reason:"unknown-store"};
    const result=transition(snapshot.state,cmd,now);
    if(!result.ok)return result;
    const applied=await store.compareAndSwap(snapshot.version,result.next);
    return applied===true?{ok:true,state:result.next}:{ok:false,reason:applied===false?"claim-conflict":"unknown-store"};
  }catch{return {ok:false,reason:"unknown-store"};}
}

export { transition, transact };
