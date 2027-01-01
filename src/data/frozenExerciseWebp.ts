// Scoped WebP presentation. Canonical PNG aliases remain owned by movementArtRegistry.
const frozenExerciseWebp: Readonly<Partial<Record<string, string>>> = {
  'shoulder-external-rotation-band': '/exercise-visuals/detail/shoulder-external-rotation-band/breathing-style-v2.webp',
  'knee-straight-leg-raise': '/exercise-visuals/detail/knee-straight-leg-raise/breathing-style-v2.webp',
  'glute-bridge': '/exercise-visuals/detail/glute-bridge/breathing-style-v2.webp',
  'knee-rice-care': '/exercise-visuals/detail/knee-rice-care/breathing-style-v2.webp',
  'shoulder-standing-arm-swings': '/exercise-visuals/detail/shoulder-standing-arm-swings/breathing-style-v2.webp',
  'shoulder-neck-serratus-wall-push': '/exercise-visuals/detail/shoulder-neck-serratus-wall-push/breathing-style-v2.webp',
  'knee-hamstring-curl': '/exercise-visuals/detail/knee-hamstring-curl/breathing-style-v2.webp',
  'pec-doorway-stretch': '/exercise-visuals/detail/pec-doorway-stretch/breathing-style-v2.webp',
  'hip-flexion-seated': '/exercise-visuals/detail/hip-flexion-seated/breathing-style-v2.webp',
  'catalog-rear-foot-elevated-split-squat': '/exercise-visuals/detail/catalog-rear-foot-elevated-split-squat/breathing-style-v2.webp',
  'catalog-worlds-greatest-stretch': '/exercise-visuals/detail/catalog-worlds-greatest-stretch/breathing-style-v2.webp',
  'shoulder-flexion': '/exercise-visuals/detail/shoulder-flexion/breathing-style-v2.webp',
  'shoulder-neck-thoracic-extension-chair': '/exercise-visuals/detail/shoulder-neck-thoracic-extension-chair/breathing-style-v2.webp',
  'upper-trap-stretch': '/exercise-visuals/detail/upper-trap-stretch/breathing-style-v2.webp',
  'neck-rotation-stretch': '/exercise-visuals/detail/neck-rotation-stretch/breathing-style-v2.webp',
  'catalog-quadriceps-foam-roller': '/exercise-visuals/detail/catalog-quadriceps-foam-roller/breathing-style-v1.webp',
  'neck-heat-relax': '/exercise-visuals/detail/neck-heat-relax/breathing-style-v2.webp',
  'neck-wall-posture': '/exercise-visuals/detail/neck-wall-posture/breathing-style-v2.webp',
  'ankle-single-leg-stand': '/exercise-visuals/detail/ankle-single-leg-stand/breathing-style-v2.webp',
  'ankle-single-leg-reach': '/exercise-visuals/detail/ankle-single-leg-reach/breathing-style-v2.webp',
  'knee-calf-raise': '/exercise-visuals/detail/knee-calf-raise/breathing-style-v2.webp',
  'knee-wall-squat': '/exercise-visuals/detail/knee-wall-squat/breathing-style-v2.webp',
  'ankle-circles': '/exercise-visuals/detail/ankle-circles/breathing-style-v2.webp',
  'ankle-alphabet': '/exercise-visuals/detail/ankle-alphabet/breathing-style-v2.webp',
  'ankle-calf-raise': '/exercise-visuals/detail/ankle-calf-raise/breathing-style-v2.webp',
  'ankle-gastrocnemius-stretch': '/exercise-visuals/detail/ankle-gastrocnemius-stretch/breathing-style-v2.webp',
  'ankle-soleus-stretch': '/exercise-visuals/detail/ankle-soleus-stretch/breathing-style-v2.webp',
  'ankle-seated-soleus-raise': '/exercise-visuals/detail/ankle-seated-soleus-raise/breathing-style-v2.webp',
  'catalog-bench-press': '/exercise-visuals/detail/catalog-bench-press/breathing-style-v2.webp',
  'catalog-seated-row': '/exercise-visuals/detail/catalog-seated-row/frozen-equivalent.webp',
  'catalog-shoulder-press': '/exercise-visuals/detail/catalog-shoulder-press/frozen-equivalent.webp',
  'catalog-squat': '/exercise-visuals/detail/catalog-squat/frozen-equivalent.webp',
  'catalog-pull-up': '/exercise-visuals/detail/catalog-pull-up/frozen-equivalent.webp',
  'catalog-dip': '/exercise-visuals/detail/catalog-dip/breathing-style-v2.webp',
  'catalog-lat-pulldown': '/exercise-visuals/detail/catalog-lat-pulldown/breathing-style-v2.webp',
  'catalog-leg-extension': '/exercise-visuals/detail/catalog-leg-extension/breathing-style-v2.webp',
};

export function getFrozenExerciseWebp(id: string): string | undefined {
  if (id === 'catalog-side-squat') return '/exercise-visuals/detail/catalog-side-squat/breathing-style-v2.webp';
  if (id === 'catalog-seated-row') return '/exercise-visuals/detail/catalog-seated-row/breathing-style-v2.webp';
  return Object.hasOwn(frozenExerciseWebp, id) ? frozenExerciseWebp[id] : undefined;
}

// Scope reviewed calf, ankle (including soleus) and quadriceps roller artwork to existing movement-art consumers, while
// preserving the canonical PNG and all unrelated frozen-art surface choices.
export function getSharedFrozenExerciseWebp(id: string): string | undefined {
  return ['knee-calf-raise', 'ankle-circles', 'ankle-alphabet', 'ankle-calf-raise', 'ankle-gastrocnemius-stretch', 'ankle-soleus-stretch', 'ankle-seated-soleus-raise', 'catalog-quadriceps-foam-roller'].includes(id) ? getFrozenExerciseWebp(id) : undefined;
}
