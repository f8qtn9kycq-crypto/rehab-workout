import type { PreparedMotionRenderer } from './exerciseMotionRenderer';
import { createAnkleAlphabetPathRenderer } from './ankleAlphabetPathRenderer';

const FRAME_COUNT = 71;
const MAX_CACHE_BYTES = 12 * 1024 * 1024;
// A long letter has 71 exact rasters. Yielding a timer task for every frame
// can consume the entire preparation deadline on a timer-throttled browser.
// Limit each cooperative slice by both work time and frame count.
const PREPARATION_SLICE_MS = 16;
const PREPARATION_SLICE_FRAMES = 4;
type Patch = { left: number; top: number; pixels: ImageData | null };

// Original A–Z phases 0–70: 7 seconds at the original 100ms interval.
// Selected letter completes its ink and returns to the original toe anchor.
// Capture the original native raster one phase at a time before displaying
// anything. Retain only exact dirty rectangles against phase zero. This
// avoids repeating the expensive inverse geometry calculation during motion.
export async function createAnkleAlphabetPreparedRenderer(canvas: HTMLCanvasElement, image: HTMLImageElement, selection: string, signal?: AbortSignal): Promise<PreparedMotionRenderer> {
  const check = () => { if (signal?.aborted) throw new DOMException('Animation load cancelled', 'AbortError'); };
  check();
  const target = canvas.getContext('2d');
  const work = document.createElement('canvas');
  work.width = canvas.width; work.height = canvas.height;
  const raster = work.getContext('2d', { willReadFrequently: true });
  if (!target || !raster) throw new Error('Canvas unavailable');
  let base: ImageData | null = null, used = 0;
  let closed = false;
  const frames = new Map<number, Patch>();
  let channel: MessageChannel | null = null;
  let pendingYield: (() => void) | undefined;
  let yieldTimer: number | undefined;
  const finishYield = () => {
    window.clearTimeout(yieldTimer);
    yieldTimer = undefined;
    const resolve = pendingYield;
    pendingYield = undefined;
    resolve?.();
  };
  const closeYielder = () => {
    if (channel) {
      channel.port1.onmessage = null;
      channel.port1.close();
      channel.port2.close();
      channel = null;
    }
    finishYield();
  };
  const yieldWork = () => new Promise<void>(resolve => {
    pendingYield = resolve;
    // A message task yields to the browser without chaining dozens of zero-
    // delay timers. Retain the timer fallback for older implementations.
    if (channel) channel.port2.postMessage(null);
    else yieldTimer = window.setTimeout(finishYield, 0);
  });
  const dispose = () => { if (closed) return; closed = true; closeYielder(); base = null; frames.clear(); signal?.removeEventListener('abort', dispose); work.width = 0; work.height = 0; };
  signal?.addEventListener('abort', dispose, { once: true });
  try {
    const drawNative = await createAnkleAlphabetPathRenderer(work, image, selection, signal);
    check();
    if (typeof MessageChannel !== 'undefined') {
      try {
        channel = new MessageChannel();
        channel.port1.onmessage = finishYield;
      } catch {
        closeYielder();
      }
    }
    const w = canvas.width, h = canvas.height;
    let sliceStart = performance.now(), sliceFrames = 0;
    for (let frame = 0; frame < FRAME_COUNT; frame++) {
      check();
      drawNative(frame);
      const pixels = raster.getImageData(0, 0, w, h);
      if (!base) { base = pixels; used = pixels.data.byteLength; }
      else {
        const a = new Uint32Array(base.data.buffer), b = new Uint32Array(pixels.data.buffer);
        let left = w, right = -1, top = h, bottom = -1;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[y * w + x] !== b[y * w + x]) {
          left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
        }
        const patch = right < left ? null : raster.getImageData(left, top, right - left + 1, bottom - top + 1);
        used += patch?.data.byteLength ?? 0;
        if (used > MAX_CACHE_BYTES) throw new Error('Animation cache budget exceeded');
        frames.set(frame, { left, top, pixels: patch });
      }
      sliceFrames++;
      if (sliceFrames >= PREPARATION_SLICE_FRAMES || performance.now() - sliceStart >= PREPARATION_SLICE_MS || frame === FRAME_COUNT - 1) {
        await yieldWork();
        check();
        sliceStart = performance.now();
        sliceFrames = 0;
      }
    }
    closeYielder();
    check();
    work.width = 0; work.height = 0;
    const has = (frame: number) => !closed && !!base && (frame === 0 || frames.has(frame));
    return {
      has,
      prepare: async frame => { if (!has(frame)) throw new Error('Animation frame unavailable'); },
      draw: frame => {
        if (!base || !has(frame)) throw new Error('Animation frame unavailable');
        target.putImageData(base, 0, 0);
        const patch = frames.get(frame);
        if (patch?.pixels) target.putImageData(patch.pixels, patch.left, patch.top);
      },
    };
  } catch (error) { dispose(); throw error; }
}
