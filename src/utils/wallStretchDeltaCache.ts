// Adjacent phase deltas retain only changed RGB pixels. The authored worker
// produces opaque RGBA; every received alpha is verified before packing.
// The byte limit covers immutable frame zero, reusable RGBA scratch, and
// every retained run header/payload. Worker input/one in-flight packet are
// transient and are not part of the retained phase cache.
export const WALL_STRETCH_RETAINED_BYTE_CAP = 12 * 1024 * 1024;
type Packed = {runs:Uint32Array; rgb:Uint8Array};
export class WallStretchDeltaCache {
  private base:Uint8ClampedArray|null=null;
  private scratch:Uint8ClampedArray|null=null;
  private deltas:Packed[]=[];
  private current=-1;
  private retained=0;
  constructor(private readonly width:number,private readonly height:number,private readonly cap=WALL_STRETCH_RETAINED_BYTE_CAP){
    if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||!Number.isSafeInteger(cap)||cap<1)throw Error('Invalid stretch cache dimensions');
  }
  get bytes(){return this.retained;}
  get count(){return this.base?1+this.deltas.length:0;}
  has(frame:number){return Number.isInteger(frame)&&frame>=0&&frame<this.count;}
  append(frame:number,pixels:Uint8ClampedArray){
    if(frame!==this.count||frame>=27||pixels.byteLength!==this.width*this.height*4)throw Error('Unexpected stretch cache frame');
    for(let i=3;i<pixels.length;i+=4)if(pixels[i]!==255)throw Error('Non-opaque stretch patch');
    if(!this.base){
      const bytes=pixels.byteLength*2;
      if(bytes>this.cap)throw Error('Stretch cache budget exceeded');
      this.base=pixels;this.scratch=new Uint8ClampedArray(pixels);this.current=0;this.retained=bytes;return;
    }
    // Preparation is sequential. Drawing may seek either way without changing
    // the immutable base or deltas, then preparation resumes from its last phase.
    const previous=this.frame(frame-1),before=new Uint32Array(previous.buffer,previous.byteOffset,previous.byteLength/4),after=new Uint32Array(pixels.buffer,pixels.byteOffset,pixels.byteLength/4);
    let changed=0,runs=0,inside=false;
    for(let i=0;i<after.length;i++){const diff=before[i]!==after[i];if(diff){changed++;if(!inside)runs++;}inside=diff;}
    const bytes=runs*2*Uint32Array.BYTES_PER_ELEMENT+changed*3;
    if(this.retained+bytes>this.cap)throw Error('Stretch cache budget exceeded');
    const headers=new Uint32Array(runs*2),rgb=new Uint8Array(changed*3);
    let run=0,offset=0;
    for(let i=0;i<after.length;){
      if(before[i]===after[i]){i++;continue;}
      const start=i;
      while(i<after.length&&before[i]!==after[i]){
        const j=i*4;rgb[offset++]=pixels[j];rgb[offset++]=pixels[j+1];rgb[offset++]=pixels[j+2];i++;
      }
      headers[run++]=start;headers[run++]=i-start;
    }
    this.deltas.push({runs:headers,rgb});this.retained+=bytes;this.scratch!.set(pixels);this.current=frame;
  }
  frame(frame:number){
    if(!this.base||!this.scratch||!this.has(frame))throw Error('Stretch cache frame unavailable');
    if(frame<this.current){this.scratch.set(this.base);this.current=0;}
    for(let next=this.current+1;next<=frame;next++){
      const {runs,rgb}=this.deltas[next-1];let offset=0;
      for(let i=0;i<runs.length;i+=2){const start=runs[i],count=runs[i+1];for(let j=start;j<start+count;j++){const k=j*4;this.scratch[k]=rgb[offset++];this.scratch[k+1]=rgb[offset++];this.scratch[k+2]=rgb[offset++];}}
      this.current=next;
    }
    return this.scratch;
  }
  clear(){this.base=null;this.scratch=null;this.deltas=[];this.retained=0;this.current=-1;}
}
