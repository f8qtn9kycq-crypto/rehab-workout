import type { StandardMotion } from './exerciseMotion';

const smooth = (a: number, b: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Standing calf raise: calibrated from the approved wall-supported paired
// artwork. Forefeet remain supported, heels and the body rise together and
// hands move vertically on the immovable wall. No new movement range or dose.
export const standingCalf: StandardMotion = {
  playback: 'cycle',
  source: '/exercise-visuals/detail/ankle-calf-raise/breathing-style-v2.webp',
  sourceSha256: '69d61dc68e43d315e5828a9714b383256ae64698fde7185890dee4d54ec43bf9',
  sourceSize: [1654, 951],
  canvasSize: [428, 650],
  scale: 0.69,
  offset: [90, 5],
  affectedBounds: [220, 25, 560, 900],
  foreground: {
    polygon: [[375,84],[390,75],[424,66],[453,76],[480,95],[490,124],[480,145],[465,170],[466,192],[489,212],[506,240],[514,274],[511,319],[503,361],[510,395],[520,440],[519,479],[510,513],[510,585],[513,625],[527,664],[528,710],[525,770],[524,808],[533,830],[538,855],[534,872],[529,881],[497,881],[487,886],[455,889],[397,886],[358,882],[342,870],[337,855],[353,842],[380,837],[402,824],[415,809],[416,780],[411,736],[407,694],[399,652],[391,621],[385,587],[380,545],[377,501],[377,460],[377,346],[347,366],[326,362],[300,348],[270,324],[246,305],[238,285],[235,259],[234,232],[241,216],[250,211],[267,234],[278,264],[283,280],[307,292],[340,303],[365,268],[384,246],[405,213],[410,191],[391,192],[375,182],[370,159],[364,152],[377,135],[375,115],[368,102]],
    backgroundSample: (x, y) => y >= 868 && y <= 878
      ? [550, y]
      : x <= 253 ? [x, 500] : [Math.max(548, Math.min(600, x + 100)), y],
    alphaAt: (x, y, maskAlpha) => {
      if (x <= 252 && (y < 221 || y > 299)) return 0;
      if (y < 845) return maskAlpha;
      // Trim the moving silhouette at the calibrated shoe edge instead of
      // lifting floor-line pixels or painting background over the fixed line.
      const [left,right]=standingSoleLimits(y);
      return Math.min(maskAlpha,Math.round(255*Math.min(smooth(left-1,left+1,x),1-smooth(right-1,right+1,x))));
    },
  },
  warp: (x, y, progress) => standingCalfFootWarp(x, y, progress, x > standingCalfSeam(y)),
};

// Each rigid outsole has its own grounded pivot. The leg blend ends above the
// outsole rather than mixing pivot locations inside a visible shoe. The seam
// follows the approved near-foot outline; the renderer layers far then near.
const standingSeamPoints = [[746,480],[790,476],[805,475],[812,474],[821,480],
    [833,481],[845,484],[857,486],[870,488],[876,486],[885,480]];
export const standingCalfSeam = (y: number) => {
  for (let i=1;i<standingSeamPoints.length;i++) {
    const [a,x]=standingSeamPoints[i-1],[b,z]=standingSeamPoints[i];
    if(y<=b)return x+(z-x)*Math.max(0,(y-a)/(b-a));
  }
  return 480;
};
export function standingCalfFootWarp(x:number,y:number,progress:number,far:boolean):readonly [number,number] {
  const angle=-0.42*progress,pivotX=far?407:353;
  const dx=x-pivotX,dy=y-873;
  const rx=pivotX+Math.cos(angle)*dx-Math.sin(angle)*dy;
  const ry=873+Math.sin(angle)*dx+Math.cos(angle)*dy;
  const foot=smooth(775,825,y),shin=smooth(620,808,y);
  return [x+(rx-x)*foot-14*progress*shin*(1-foot),y+(ry-y)*foot-28*progress*(1-foot)];
}

const standingSoleRows = [[845,355,533],[852,348,533],[858,345,535],
  [865,345,535],[870,348,533],[873,351,532],[876,357,525],
  [878,363,487],[881,373,481],[883,386,470],[885,455,455]];
function standingSoleLimits(y:number):readonly [number,number]{
  for(let i=1;i<standingSoleRows.length;i++){
    const [a,l,r]=standingSoleRows[i-1],[b,L,R]=standingSoleRows[i];
    if(y<=b){const t=Math.max(0,(y-a)/(b-a));return [l+(L-l)*t,r+(R-r)*t];}
  }
  return [1,0];
}
