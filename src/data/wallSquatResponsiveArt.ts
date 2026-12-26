// Derivatives are deterministic resizes of the two exact approved WebPs only.
// Keep the original URL at its natural width, then use the existing fallback.
export const wallSquatMainArt = '/exercise-visuals/detail/knee-wall-squat/breathing-style-v2.webp';
export const wallSquatShallowArt = '/exercise-visuals/detail/knee-wall-squat/shallow-alternative.webp';

const widths = [640, 1280] as const;
export function wallSquatResponsiveSrcSet(src: typeof wallSquatMainArt | typeof wallSquatShallowArt): string {
  return [...widths.map(width => `${src.slice(0, -5)}-${width}w.webp ${width}w`), `${src} 1774w`].join(', ');
}

// .page padding + 34px card border/padding; library's 2/3-column grid.
export const wallSquatCatalogSizes = '(min-width: 1120px) 313px, (min-width: 1024px) calc((100vw - 182px) / 3), (min-width: 769px) calc((100vw - 132px) / 2), (min-width: 768px) 326px, calc(100vw - 66px)';
// Detail and alternate share the existing max-w-sm (384px) cap.
export const wallSquatDetailSizes = '(min-width: 450px) 384px, calc(100vw - 66px)';

export function isWallSquatDerivative(src: typeof wallSquatMainArt | typeof wallSquatShallowArt, selected: string, origin: string): boolean {
  try {
    const url = new URL(selected, origin);
    return url.origin === origin && widths.some(width => url.pathname === `${src.slice(0, -5)}-${width}w.webp`);
  } catch { return false; }
}
