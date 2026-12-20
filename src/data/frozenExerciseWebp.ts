// Scoped WebP presentation. Canonical PNG aliases remain owned by movementArtRegistry.
const frozenExerciseWebp: Readonly<Partial<Record<string, string>>> = {
  'hip-flexion-seated': '/exercise-visuals/detail/hip-flexion-seated/breathing-style-v2.webp',
  'catalog-rear-foot-elevated-split-squat': '/exercise-visuals/detail/catalog-rear-foot-elevated-split-squat/breathing-style-v2.webp',
  'catalog-worlds-greatest-stretch': '/exercise-visuals/detail/catalog-worlds-greatest-stretch/breathing-style-v2.webp',
  'catalog-bench-press': '/exercise-visuals/detail/catalog-bench-press/breathing-style-v2.webp',
  'catalog-seated-row': '/exercise-visuals/detail/catalog-seated-row/frozen-equivalent.webp',
  'catalog-shoulder-press': '/exercise-visuals/detail/catalog-shoulder-press/frozen-equivalent.webp',
  'catalog-squat': '/exercise-visuals/detail/catalog-squat/frozen-equivalent.webp',
  'catalog-pull-up': '/exercise-visuals/detail/catalog-pull-up/frozen-equivalent.webp',
  'catalog-dip': '/exercise-visuals/detail/catalog-dip/frozen-equivalent.webp',
  'catalog-lat-pulldown': '/exercise-visuals/detail/catalog-lat-pulldown/frozen-equivalent.webp',
  'catalog-leg-extension': '/exercise-visuals/detail/catalog-leg-extension/frozen-equivalent.webp',
};

export function getFrozenExerciseWebp(id: string): string | undefined {
  if (id === 'catalog-side-squat') return '/exercise-visuals/detail/catalog-side-squat/breathing-style-v2.webp';
  if (id === 'catalog-seated-row') return '/exercise-visuals/detail/catalog-seated-row/breathing-style-v2.webp';
  return Object.hasOwn(frozenExerciseWebp, id) ? frozenExerciseWebp[id] : undefined;
}
