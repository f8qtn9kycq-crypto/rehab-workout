// Lossless adjacent-frame RGB residuals, only for opaque authored patches.
// Varint run gaps/counts and 1/2/4-byte residual tokens keep the retained
// original base + reusable RGBA scratch + encoded payloads under 12 MiB.
// A single in-flight worker packet is temporary, not retained by the cache.
export const ANKLE_ASSESSMENT_CACHE_CAP=12*1024*1024;
const varintBytes=n=>n<128?1:n<16384?2:n<2097152?3:4;
function measure(before,after){
 const a=new Uint32Array(before.buffer,before.byteOffset,before.byteLength/4),b=new Uint32Array(after.buffer,after.byteOffset,after.byteLength/4);
 let bytes=0,end=0;
 for(let i=0;i<a.length;){
  if(a[i]===b[i]){i++;continue;}
  const start=i;
  while(i<a.length&&a[i]!==b[i]){
   const j=i*4,max=Math.max(Math.abs(after[j]-before[j]),Math.abs(after[j+1]-before[j+1]),Math.abs(after[j+2]-before[j+2]));
   bytes+=max<=2?1:max<=15?2:4;i++;
  }
  bytes+=varintBytes(start-end)+varintBytes(i-start);end=i;
 }
 return bytes;
}
function encode(before,after,bytes){
 const a=new Uint32Array(before.buffer,before.byteOffset,before.byteLength/4),b=new Uint32Array(after.buffer,after.byteOffset,after.byteLength/4),out=new Uint8Array(bytes);
 let offset=0,end=0;
 const varint=n=>{while(n>=128){out[offset++]=(n&127)|128;n>>>=7;}out[offset++]=n;};
 for(let i=0;i<a.length;){
  if(a[i]===b[i]){i++;continue;}
  const start=i;while(i<a.length&&a[i]!==b[i])i++;
  varint(start-end);varint(i-start);end=i;
  for(let q=start;q<i;q++){
   const j=q*4,r=after[j]-before[j],g=after[j+1]-before[j+1],b=after[j+2]-before[j+2],max=Math.max(Math.abs(r),Math.abs(g),Math.abs(b));
   if(max<=2)out[offset++]=(r+2)*25+(g+2)*5+b+2;
   else if(max<=15){const token=(r+15)*961+(g+15)*31+b+15;out[offset++]=128+(token>>>8);out[offset++]=token&255;}
   else{out[offset++]=255;out[offset++]=after[j];out[offset++]=after[j+1];out[offset++]=after[j+2];}
  }
 }
 if(offset!==bytes)throw Error('Ankle cache encoding mismatch');
 return out;
}
function apply(scratch,packed){
 let offset=0,end=0;
 const read=()=>{if(offset>=packed.length)throw Error('Truncated ankle cache');return packed[offset++];};
 const varint=()=>{let n=0,shift=0;for(let i=0;i<4;i++){const x=read();n|=(x&127)<<shift;if(x<128)return n;shift+=7;}throw Error('Invalid ankle cache run');};
 while(offset<packed.length){
  const start=end+varint(),count=varint();if(count<1||start+count>scratch.length/4)throw Error('Invalid ankle cache bounds');
  for(let i=start;i<start+count;i++){
   const j=i*4,t=read();
   if(t<=124){scratch[j]+=Math.floor(t/25)-2;scratch[j+1]+=Math.floor((t%25)/5)-2;scratch[j+2]+=t%5-2;}
   else if(t>=128&&t<=244){const v=((t-128)<<8)|read();if(v>=29791)throw Error('Invalid ankle delta');scratch[j]+=Math.floor(v/961)-15;scratch[j+1]+=Math.floor((v%961)/31)-15;scratch[j+2]+=v%31-15;}
   else if(t===255){scratch[j]=read();scratch[j+1]=read();scratch[j+2]=read();}
   else throw Error('Invalid ankle cache token');
  }
  end=start+count;
 }
}
export class AnkleAssessmentDeltaCache {
 constructor(width,height,cap=ANKLE_ASSESSMENT_CACHE_CAP){
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||!Number.isSafeInteger(cap)||cap<1)throw Error('Invalid ankle cache dimensions');
  this.width=width;this.height=height;this.cap=cap;this.clear();
 }
 get bytes(){return this.retained;}
 get count(){return this.base?1+this.deltas.length:0;}
 has(frame){return Number.isInteger(frame)&&frame>=0&&frame<this.count;}
 append(frame,pixels){
  if(frame!==this.count||frame>=33||pixels.byteLength!==this.width*this.height*4)throw Error('Unexpected ankle cache frame');
  for(let i=3;i<pixels.length;i+=4)if(pixels[i]!==255)throw Error('Non-opaque ankle patch');
  if(!this.base){const bytes=pixels.byteLength*2;if(bytes>this.cap)throw Error('Ankle cache budget exceeded');this.base=pixels;this.scratch=new Uint8ClampedArray(pixels);this.current=0;this.retained=bytes;return;}
  const previous=this.frame(frame-1),bytes=measure(previous,pixels);
  if(this.retained+bytes>this.cap)throw Error('Ankle cache budget exceeded');
  this.deltas.push(encode(previous,pixels,bytes));this.retained+=bytes;this.scratch.set(pixels);this.current=frame;
 }
 frame(frame){
  if(!this.base||!this.scratch||!this.has(frame))throw Error('Ankle cache frame unavailable');
  if(frame<this.current){this.scratch.set(this.base);this.current=0;}
  for(let next=this.current+1;next<=frame;next++){apply(this.scratch,this.deltas[next-1]);this.current=next;}
  return this.scratch;
 }
 clear(){this.base=null;this.scratch=null;this.deltas=[];this.retained=0;this.current=-1;}
}
