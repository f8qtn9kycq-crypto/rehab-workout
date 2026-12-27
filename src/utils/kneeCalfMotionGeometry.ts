// Calibrated to the exact v2 source bytes. The illustration remains an
// educational visual demonstration; frame timing is not a training timer.
export const kneeCalfMotion = {
  source: '/exercise-visuals/detail/knee-calf-raise/breathing-style-v2.webp',
  sourceSha256: '9cbcf4a1744259a33df9a971c2bd3ebccf2d03ce3cf6b5145892bb46f12700dd',
  sourceSize: [1655, 950],
  canvasSize: [520, 650],
  scale: 0.69,
  offset: [30, 5],
  affectedBounds: [164, 25, 414, 900],
  frameCount: 40,
  frameInterval: 100,
  background: '#fbf5ed',
} as const;

// Left-panel subject envelope, including shoes and the fixed hand grip.
// Chair and floor outside this mask remain the original image pixels.
export const kneeCalfPolygon: ReadonlyArray<readonly [number, number]> = [
  [220,78],[226,64],[267,48],[303,50],[322,58],[331,83],[337,113],
  [338,145],[331,169],[318,178],[305,180],[306,194],[328,206],[349,223],
  [362,248],[374,276],[388,313],[409,335],[428,360],[459,380],[458,401],
  [430,423],[396,425],[376,420],[359,418],[350,432],[349,475],[348,525],
  [345,577],[339,619],[335,650],[332,705],[329,755],[325,790],[336,807],
  [356,819],[373,830],[384,841],[389,857],[382,868],[367,873],[338,871],
  [307,867],[289,870],[291,880],[281,885],[233,886],[187,878],[175,871],
  [173,854],[176,830],[188,811],[187,783],[184,749],[184,695],[188,671],
  [195,648],[201,622],[204,597],[201,555],[201,510],[193,474],[195,446],
  [200,416],[205,392],[211,371],[211,349],[208,324],[201,299],[193,269],
  [190,241],[198,217],[218,198],[247,179],[251,165],[239,147],[227,125],
  [221,109],[220,91],
];

function smooth(a: number, b: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Each outsole rotates around its own fixed support point. The lower image
// is rendered in two ordered layers, not a single blend across a shoe.
const kneeSeamPoints=[[740,252],[800,260],[821,261],[835,266],[842,268],[845,274],
    [848,279],[851,283],[854,286],[857,288],[860,289],[867,290],[876,290],[887,286]];
export function kneeCalfSeam(y:number){
  for(let i=1;i<kneeSeamPoints.length;i++){
    const [a,x]=kneeSeamPoints[i-1],[b,z]=kneeSeamPoints[i];
    if(y<=b)return x+(z-x)*Math.max(0,(y-a)/(b-a));
  }
  return 286;
}
export function kneeCalfFootWarp(progress:number,far:boolean){
  const angle=0.39*progress,cosine=Math.cos(angle),sine=Math.sin(angle);
  const pivotX=far?378:281,pivotY=far?868:882;
  return (x:number,y:number):readonly [number,number]=>{
    const dx=x-pivotX,dy=y-pivotY;
    const rotatedX=pivotX+cosine*dx-sine*dy,rotatedY=pivotY+sine*dx+cosine*dy;
    const foot=smooth(775,825,y),leg=smooth(621,807,y);
    const arm=1-smooth(320,375,x)*smooth(225,276,y)*(1-smooth(425,462,y));
    return [x+(rotatedX-x)*foot+23*progress*leg*(1-foot),
      y+(rotatedY-y)*foot-21*progress*(1-foot)*arm];
  };
}
export function kneeCalfWarp(progress:number){
  const near=kneeCalfFootWarp(progress,false),far=kneeCalfFootWarp(progress,true);
  return (x:number,y:number)=>x>kneeCalfSeam(y)?far(x,y):near(x,y);
}

// Rise, brief visible peak, return, and rest are retained from the standalone
// visual prototype. Exact interval/quantity in the exercise data is untouched.
export function kneeCalfProgress(fraction: number) {
  return fraction < 0.40 ? 0.5 - 0.5 * Math.cos(Math.PI * fraction / 0.40)
    : fraction < 0.55 ? 1
      : fraction < 0.95 ? 0.5 + 0.5 * Math.cos(Math.PI * (fraction - 0.55) / 0.40) : 0;
}
