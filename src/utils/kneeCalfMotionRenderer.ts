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
const polygon: ReadonlyArray<readonly [number, number]> = [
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

// These are grounded outsole landmarks in the source coordinates, not measured
// anatomical joints or prescribed angles. The blend boundary follows the shoe
// overlap rather than blending across the near forefoot's contact landmark.
export function kneeCalfWarp(progress: number) {
  const angle = 0.39 * progress;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return (x: number, y: number): readonly [number, number] => {
    const toe = smooth(800, 842, y);
    const rear = smooth(270 + 20 * toe, 298 + 4 * toe, x);
    const pivotX = 281 + (378 - 281) * rear;
    const pivotY = 882 + (868 - 882) * rear;
    const dx = x - pivotX;
    const dy = y - pivotY;
    const rotatedX = pivotX + cosine * dx - sine * dy;
    const rotatedY = pivotY + sine * dx + cosine * dy;
    const foot = smooth(782, 826, y);
    const leg = smooth(621, 807, y);
    const arm = 1 - smooth(320, 395, x) * smooth(260, 330, y) * (1 - smooth(420, 462, y));
    return [
      x + (rotatedX - x) * foot + 23 * progress * leg * (1 - foot),
      y + (rotatedY - y) * foot - 21 * progress * (1 - foot) * arm,
    ];
  };
}

// Rise, brief visible peak, return, and rest are retained from the standalone
// visual prototype. Exact interval/quantity in the exercise data is untouched.
export function kneeCalfProgress(fraction: number) {
  return fraction < 0.40 ? 0.5 - 0.5 * Math.cos(Math.PI * fraction / 0.40)
    : fraction < 0.55 ? 1
      : fraction < 0.95 ? 0.5 + 0.5 * Math.cos(Math.PI * (fraction - 0.55) / 0.40) : 0;
}

function prepareForeground(image: HTMLImageElement) {
  const [width, height] = kneeCalfMotion.sourceSize;
  const clean = document.createElement('canvas');
  clean.width = width;
  clean.height = height;
  const context = clean.getContext('2d', { willReadFrequently: true });
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = width;
  maskCanvas.height = height;
  const maskContext = maskCanvas.getContext('2d', { willReadFrequently: true });
  if (!context || !maskContext) throw new Error('Canvas not available');
  context.drawImage(image, 0, 0);
  const raw = context.getImageData(0, 0, width, height);
  const bg = new ImageData(new Uint8ClampedArray(raw.data), width, height);
  const subject = new Uint8ClampedArray(raw.data.length);
  maskContext.beginPath();
  polygon.forEach(([x, y], i) => i ? maskContext.lineTo(x, y) : maskContext.moveTo(x, y));
  maskContext.closePath();
  maskContext.fill();
  const mask = maskContext.getImageData(0, 0, width, height).data;
  // Only the mask and its original shadow need repair. Sampling the same image
  // row preserves the floor line. A shadow sample from the original finish
  // panel supplies the exposed floor beneath the lifted shoe, never a new
  // drawing or a moving chair/floor layer.
  for (let y = 47; y <= 890; y++) {
    for (let x = 155; x <= 460; x++) {
      const offset = (y * width + x) * 4;
      let alpha = mask[offset + 3];
      if (alpha) {
        let sample = (y * width + 126) * 4;
        if (y >= 861 && y <= 879) sample = (y * width + 90) * 4;
        const active = 1 - (y > 780 ? smooth(390, 396, x) : smooth(375, 395, x));
        if (y >= 862 && (x < 174 || x > 387)) alpha = 0;
        alpha = Math.round(alpha * active);
        const [red, green, blue] = raw.data.subarray(offset, offset + 3);
        if (y >= 879 && red > 150 && red < 244 && red > green + 8 && green > blue + 8) alpha = 0;
        for (let channel = 0; channel < 3; channel++) {
          bg.data[offset + channel] = (raw.data[offset + channel] * (255 - alpha)
            + raw.data[sample + channel] * alpha) / 255;
          subject[offset + channel] = raw.data[offset + channel];
        }
        subject[offset + 3] = alpha;
      }
      if (y >= 858 && x <= 397) {
        const sample = (y * width + 90) * 4;
        const shadow = (y * width + x + 827) * 4;
        const [red, green, blue] = raw.data.subarray(shadow, shadow + 3);
        const fromApprovedShadow = y >= 863 && red > 150 && red < 244 && red > green + 8 && green > blue + 8;
        for (let channel = 0; channel < 3; channel++) {
          bg.data[offset + channel] = raw.data[(fromApprovedShadow ? shadow : sample) + channel];
        }
      }
    }
  }
  context.putImageData(bg, 0, 0);
  // Match the prototype's clean-background compositing step exactly.
  const background = document.createElement('canvas');
  background.width = width;
  background.height = height;
  const bgContext = background.getContext('2d');
  if (!bgContext) throw new Error('Canvas not available');
  bgContext.drawImage(clean, 0, 0);
  return { background, subject };
}

export function createKneeCalfMotionRenderer(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const cfg = kneeCalfMotion;
  const [sourceWidth, sourceHeight] = cfg.sourceSize;
  if (image.naturalWidth !== sourceWidth || image.naturalHeight !== sourceHeight
    || canvas.width !== cfg.canvasSize[0] || canvas.height !== cfg.canvasSize[1]) throw new Error('Unexpected motion art dimensions');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas not available');
  const { background, subject } = prepareForeground(image);
  const [offsetX, offsetY] = cfg.offset;
  const scale = cfg.scale;
  const [x1, y1, x2, y2] = cfg.affectedBounds;
  const left = Math.max(0, Math.floor((x1 - offsetX) * scale));
  const top = Math.max(0, Math.floor((y1 - offsetY) * scale));
  const right = Math.min(canvas.width, Math.ceil((x2 - offsetX) * scale));
  const bottom = Math.min(canvas.height, Math.ceil((y2 - offsetY) * scale));
  const width = right - left;
  const height = bottom - top;
  const patches = new Map<number, ImageData>();

  // Cache only the local affected patch; a reverse frame yields the same
  // phase index and reuses its pixels on every subsequent cycle.
  const framePatch = (key: number, progress: number) => {
    const cached = patches.get(key);
    if (cached) return cached;
    const patch = context.getImageData(left, top, width, height);
    const destination = patch.data;
    const warp = kneeCalfWarp(progress);
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        const X = (left + i + 0.5) / scale + offsetX;
        const Y = (top + j + 0.5) / scale + offsetY;
        let x = X;
        let y = Y;
        for (let n = 0; n < 7; n++) {
          const [xx, yy] = warp(x, y);
          x += X - xx;
          y += Y - yy;
        }
        x = Math.max(0, Math.min(sourceWidth - 2, x - 0.5));
        y = Math.max(0, Math.min(sourceHeight - 2, y - 0.5));
        const xi = Math.floor(x);
        const yi = Math.floor(y);
        const fx = x - xi;
        const fy = y - yi;
        const output = (j * width + i) * 4;
        const q0 = (yi * sourceWidth + xi) * 4;
        const q1 = q0 + 4;
        const q2 = q0 + sourceWidth * 4;
        const q3 = q2 + 4;
        const a0 = (1 - fx) * (1 - fy) * subject[q0 + 3];
        const a1 = fx * (1 - fy) * subject[q1 + 3];
        const a2 = (1 - fx) * fy * subject[q2 + 3];
        const a3 = fx * fy * subject[q3 + 3];
        const alpha = (a0 + a1 + a2 + a3) / 255;
        if (alpha > 0) {
          for (let channel = 0; channel < 3; channel++) {
            destination[output + channel] = (a0 * subject[q0 + channel] + a1 * subject[q1 + channel]
              + a2 * subject[q2 + channel] + a3 * subject[q3 + channel]) / 255
              + destination[output + channel] * (1 - alpha);
          }
        }
      }
    }
    patches.set(key, patch);
    return patch;
  };

  return (frame: number) => {
    if (!Number.isInteger(frame) || frame < 0 || frame >= cfg.frameCount) throw new Error('Unexpected motion frame');
    const key = frame <= 16 ? frame : frame <= 22 ? 16 : frame <= 38 ? 38 - frame : 0;
    const progress = kneeCalfProgress(key / cfg.frameCount);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(scale, 0, 0, scale, -offsetX * scale, -offsetY * scale);
    context.drawImage(key === 0 ? image : background, 0, 0);
    if (key > 0) context.putImageData(framePatch(key, progress), left, top);
  };
}
