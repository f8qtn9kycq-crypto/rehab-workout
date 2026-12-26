import type { ExerciseMotion } from '../data/exerciseMotion';

// A symmetric 34-frame visual loop, as in the approved GIF. This is not a timer,
// prescribed exercise cadence, dose, progress counter, or training state.
const halfCycleFrames = 17;
export const motionFrameCount = halfCycleFrames * 2;
export const motionFrameInterval = 100;

export type PreparedMotionRenderer = { has: (frame:number)=>boolean; prepare: (frame:number)=>Promise<void>; draw: (frame:number)=>void };

export function createExerciseMotionRenderer(canvas: HTMLCanvasElement, image: HTMLImageElement, config: ExerciseMotion, signal?: AbortSignal): ((frame:number)=>void) | Promise<PreparedMotionRenderer> {
  // Only the exact seated source needs off-main raster computation. The
  // standing and knee-friendly renderers retain their original path.
  if (config.sourceSha256==='9b3d7811c6002157ebd0cdcc7c460c6c0baacd1643bed5d3c2196483835da7f2') {
    return import('./seatedSoleusPreparedRenderer').then(module=>{
      if(signal?.aborted)throw new Error('Animation load cancelled');
      return module.createSeatedSoleusPreparedRenderer(canvas,image,signal);
    });
  }
  if ('createRenderer' in config) return config.createRenderer(canvas, image);
  const [sourceWidth, sourceHeight] = config.sourceSize;
  if (image.naturalWidth !== sourceWidth || image.naturalHeight !== sourceHeight) throw new Error('Unexpected motion art dimensions');
  const context = canvas.getContext('2d');
  const sourceCanvas = document.createElement('canvas');
  sourceCanvas.width = sourceWidth;
  sourceCanvas.height = sourceHeight;
  const sourceContext = sourceCanvas.getContext('2d', { willReadFrequently: true });
  if (!context || !sourceContext) throw new Error('Canvas not available');
  sourceContext.drawImage(image, 0, 0);
  let source = sourceContext.getImageData(0, 0, sourceWidth, sourceHeight).data;
  let cleanBackground: HTMLCanvasElement | undefined;
  const foreground = config.foreground;
  if (foreground) {
    const mask = document.createElement('canvas');
    mask.width = sourceWidth;
    mask.height = sourceHeight;
    const maskContext = mask.getContext('2d', { willReadFrequently: true });
    if (!maskContext) throw new Error('Foreground mask unavailable');
    maskContext.beginPath();
    foreground.polygon.forEach(([x, y], i) => i ? maskContext.lineTo(x, y) : maskContext.moveTo(x, y));
    maskContext.closePath();
    maskContext.fill();
    const maskPixels = maskContext.getImageData(0, 0, sourceWidth, sourceHeight).data;
    const background = sourceContext.createImageData(sourceWidth, sourceHeight);
    background.data.set(source);
    const subject = new Uint8ClampedArray(source);
    for (let y = 0; y < sourceHeight; y++) {
      for (let x = 0; x < sourceWidth; x++) {
        const index = (y * sourceWidth + x) * 4;
        const a = maskPixels[index + 3];
        if (a > 0) {
          const [bx, by] = foreground.backgroundSample(x, y);
          const sample = (by * sourceWidth + bx) * 4;
          for (let channel = 0; channel < 3; channel++) {
            background.data[index + channel] = (source[index + channel] * (255 - a) + source[sample + channel] * a) / 255;
          }
        }
        subject[index + 3] = foreground.alphaAt(x, y, a);
      }
    }
    sourceContext.putImageData(background, 0, 0);
    cleanBackground = sourceCanvas;
    source = subject;
  }
  const [offsetX, offsetY] = config.offset;
  const [x1, y1, x2, y2] = config.affectedBounds;
  const scale = config.scale;
  const left = Math.max(0, Math.floor((x1 - offsetX) * scale));
  const top = Math.max(0, Math.floor((y1 - offsetY) * scale));
  const right = Math.min(canvas.width, Math.ceil((x2 - offsetX) * scale));
  const bottom = Math.min(canvas.height, Math.ceil((y2 - offsetY) * scale));
  const width = right - left;
  const height = bottom - top;
  // Cache only the affected pixels, not full frames. The reverse half-cycle
  // reuses the first half-cycle frames; subsequent loops do no warp calculation.
  const patches = new Map<number, ImageData>();
  const framePatch = (phase: number) => {
    const cached = patches.get(phase);
    if (cached) return cached;
    const progress = (1 - Math.cos((phase / halfCycleFrames) * Math.PI)) / 2;
    const patch = cleanBackground ? context.getImageData(left, top, width, height) : context.createImageData(width, height);
    const destination = patch.data;
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        const X = (left + i + 0.5) / scale + offsetX;
        const Y = (top + j + 0.5) / scale + offsetY;
        let x = X;
        let y = Y;
        for (let k = 0; k < (foreground ? 7 : 8); k++) {
          const [xx, yy] = config.warp(x, y, progress);
          x += X - xx;
          y += Y - yy;
        }
        x = Math.max(0, Math.min(sourceWidth - 2, x - 0.5));
        y = Math.max(0, Math.min(sourceHeight - 2, y - 0.5));
        const xi = Math.floor(x);
        const yi = Math.floor(y);
        const fx = x - xi;
        const fy = y - yi;
        const index = (yi * sourceWidth + xi) * 4;
        const output = (j * width + i) * 4;
        if (foreground) {
          // Alpha-aware sampling avoids inserting warped floor or wall pixels
          // into the grounded background when the moving silhouette is lifted.
          const q0 = index;
          const q1 = index + 4;
          const q2 = index + sourceWidth * 4;
          const q3 = q2 + 4;
          const a0 = (1 - fx) * (1 - fy) * source[q0 + 3];
          const a1 = fx * (1 - fy) * source[q1 + 3];
          const a2 = (1 - fx) * fy * source[q2 + 3];
          const a3 = fx * fy * source[q3 + 3];
          const a = (a0 + a1 + a2 + a3) / 255;
          if (a > 0) {
            for (let channel = 0; channel < 3; channel++) {
              destination[output + channel] = (a0 * source[q0 + channel] + a1 * source[q1 + channel]
                + a2 * source[q2 + channel] + a3 * source[q3 + channel]) / 255
                + destination[output + channel] * (1 - a);
            }
          }
        } else {
          for (let channel = 0; channel < 3; channel++) {
            const a = source[index + channel] * (1 - fx) + source[index + 4 + channel] * fx;
            const b = source[index + sourceWidth * 4 + channel] * (1 - fx) + source[index + sourceWidth * 4 + 4 + channel] * fx;
            destination[output + channel] = a * (1 - fy) + b * fy;
          }
          destination[output + 3] = 255;
        }
      }
    }
    patches.set(phase, patch);
    return patch;
  };
  return (frame: number) => {
    const phase = Math.min(frame, motionFrameCount - frame);
    // Do not accumulate alpha at the cropped image edge over repeated frames.
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(scale, 0, 0, scale, -offsetX * scale, -offsetY * scale);
    context.drawImage(phase > 0 && cleanBackground ? cleanBackground : image, 0, 0);
    if (phase > 0) context.putImageData(framePatch(phase), left, top);
  };
}
