// Scoped WebP presentation. Canonical PNG aliases remain owned by movementArtRegistry.
const frozenExerciseWebp: Readonly<Partial<Record<string, string>>> = {
  'ankle-gastrocnemius-stretch': '/exercise-visuals/detail/ankle-gastrocnemius-stretch/breathing-style-v2.webp',
  'ankle-soleus-stretch': '/exercise-visuals/detail/ankle-soleus-stretch/breathing-style-v2.webp',
  'ankle-seated-soleus-raise': '/exercise-visuals/detail/ankle-seated-soleus-raise/breathing-style-v2.webp',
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
