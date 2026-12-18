function makeStore({request,nonce,repoName}){
  const expectedRepo="f8qtn9kycq-crypto/rehab-workout";
  const ref="heads/automation/roadmap-lease", path=".github/roadmap-lease-state.json";
  const sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
  if(repoName!==expectedRepo||typeof request!=="function"||typeof nonce!=="function")throw Error("repo or transport mismatch");
  const api="/repos/"+expectedRepo;
  const current=async()=>{
    const v=await request("GET",api+"/git/ref/"+ref);
    if(v?.ref!=="refs/"+ref||v.object?.type!=="commit"||!sha(v.object.sha))throw Error("invalid ref");
    return v.object.sha;
  };
  return {
    async read(){
      const version=await current();
      const f=await request("GET",api+"/contents/"+path+"?ref="+version);
      if(f?.type!=="file"||f.path!==path||f.encoding!=="base64"||!Number.isSafeInteger(f.size)||f.size<1||f.size>16384||typeof f.content!=="string")throw Error("invalid lease state file");
      const decoded=Buffer.from(f.content,"base64");
      if(decoded.length!==f.size)throw Error("invalid lease state size");
      const state=JSON.parse(decoded.toString("utf8"));
      if(!state||typeof state!=="object"||Array.isArray(state))throw Error("invalid state");
      return {version,state};
    },
    async compareAndSwap(version,next){
      if(!sha(version)||!next||typeof next!=="object"||Array.isArray(next))throw Error("invalid CAS input");
      if(await current()!==version)return false;
      const content=JSON.stringify(next)+"\n";
      if(Buffer.byteLength(content)>16384)throw Error("state too large");
      const parent=await request("GET",api+"/git/commits/"+version);
      if(parent?.sha!==version||!sha(parent.tree?.sha))throw Error("invalid commit");
      const tree=await request("POST",api+"/git/trees",{base_tree:parent.tree.sha,tree:[{path,mode:"100644",type:"blob",content}]});
      if(!sha(tree?.sha))throw Error("invalid tree receipt");
      const id=nonce();
      if(typeof id!=="string"||!(/^[a-zA-Z0-9-]{20,80}$/).test(id))throw Error("invalid unique transaction id");
      const commit=await request("POST",api+"/git/commits",{message:"roadmap lease transaction "+id,tree:tree.sha,parents:[version]});
      if(!sha(commit?.sha)||commit.sha===version||commit.parents?.length!==1||commit.parents[0].sha!==version)throw Error("invalid transaction commit");
      try{
        const result=await request("PATCH",api+"/git/refs/"+ref,{sha:commit.sha,force:false});
        if(result?.ref!=="refs/"+ref||result.object?.sha!==commit.sha)throw Error("unverified update");
      }catch(e){
        // No retry after an ambiguous write. Only an explicit conflict and
        // observed competing ref can safely be reported as a lost CAS.
        if(e?.status===409||e?.status===422){
          const actual=await current();
          if(actual!==version&&actual!==commit.sha)return false;
        }
        throw e;
      }
      if(await current()!==commit.sha)throw Error("ambiguous post-write ref");
      return true;
    }
  };
}

export { makeStore };
