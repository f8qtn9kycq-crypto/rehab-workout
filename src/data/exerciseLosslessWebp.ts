// Exact-pixel format bridges, not new phase artwork. Use only in the library
// and detail surfaces; the shared movement-art registry keeps the original PNGs.
const exerciseLosslessWebp: Readonly<Partial<Record<string, string>>> = {
  'catalog-worlds-greatest-stretch': '/exercise-visuals/detail/catalog-worlds-greatest-stretch/legacy.webp',
  'catalog-rear-foot-elevated-split-squat': '/exercise-visuals/detail/catalog-rear-foot-elevated-split-squat/legacy.webp',
  'catalog-side-squat': '/exercise-visuals/detail/catalog-side-squat/legacy.webp',
  'knee-calf-raise': '/exercise-visuals/detail/knee-calf-raise/legacy.webp',
  'shoulder-neck-band-row-low': '/exercise-visuals/detail/shoulder-neck-band-row-low/legacy.webp',
  'shoulder-wall-slide': '/exercise-visuals/detail/shoulder-wall-slide/legacy.webp',
  'neck-rotation-stretch': '/exercise-visuals/detail/neck-rotation-stretch/legacy.webp',
  'upper-trap-stretch': '/exercise-visuals/detail/upper-trap-stretch/legacy.webp',
  'ankle-single-leg-reach': '/exercise-visuals/detail/ankle-single-leg-reach/legacy.webp',
  'ankle-calf-raise': '/exercise-visuals/detail/ankle-calf-raise/legacy.webp',
  'ankle-single-leg-stand': '/exercise-visuals/detail/ankle-single-leg-stand/legacy.webp',
  'glute-bridge': '/exercise-visuals/detail/glute-bridge/legacy.webp',
  'hip-flexion-seated': '/exercise-visuals/detail/hip-flexion-seated/legacy.webp',
  'knee-hamstring-curl': '/exercise-visuals/detail/knee-hamstring-curl/legacy.webp',
  'knee-wall-squat': '/exercise-visuals/detail/knee-wall-squat/legacy.webp',
  'knee-straight-leg-raise': '/exercise-visuals/detail/knee-straight-leg-raise/legacy.webp',
  'shoulder-flexion': '/exercise-visuals/detail/shoulder-flexion/legacy.webp',
  'hip-abduction': '/exercise-visuals/detail/hip-abduction/legacy.webp',
  'shoulder-external-rotation-band': '/exercise-visuals/detail/shoulder-external-rotation-band/legacy.webp',
  'shoulder-standing-arm-swings': '/exercise-visuals/detail/shoulder-standing-arm-swings/legacy.webp',
  'shoulder-internal-rotation-band': '/exercise-visuals/detail/shoulder-internal-rotation-band/legacy.webp',
};

export function getExerciseLosslessWebp(id: string): string | undefined {
  return Object.hasOwn(exerciseLosslessWebp, id) ? exerciseLosslessWebp[id] : undefined;
}

// Opt in separately so both surfaces retain WorkoutMovementArt's captions.
const captionedExerciseWebp: Readonly<Partial<Record<string, string>>> = {
  'shoulder-neck-serratus-wall-push': '/exercise-visuals/detail/shoulder-neck-serratus-wall-push/legacy.webp',
  'shoulder-neck-thoracic-extension-chair': '/exercise-visuals/detail/shoulder-neck-thoracic-extension-chair/legacy.webp',
  'hip-clamshell': '/exercise-visuals/detail/hip-clamshell/breath-style.webp',
  'knee-rice-care': '/exercise-visuals/detail/knee-rice-care/legacy.webp',
  'pec-doorway-stretch': '/exercise-visuals/detail/pec-doorway-stretch/legacy.webp',
  'neck-wall-posture': '/exercise-visuals/detail/neck-wall-posture/legacy.webp',
  'neck-heat-relax': '/exercise-visuals/detail/neck-heat-relax/legacy.webp',
  'neck-isometric': '/exercise-visuals/detail/neck-isometric/legacy.webp',
  'ankle-seated-soleus-raise': '/exercise-visuals/detail/ankle-seated-soleus-raise/legacy.webp',
  'ankle-soleus-stretch': '/exercise-visuals/detail/ankle-soleus-stretch/legacy.webp',
  'ankle-band-inversion-eversion': '/exercise-visuals/detail/ankle-band-inversion-eversion/legacy.webp',
  'ankle-alphabet': '/exercise-visuals/detail/ankle-alphabet/legacy.webp',
  'ankle-circles': '/exercise-visuals/detail/ankle-circles/legacy.webp',
  'shoulder-scapular-squeeze': '/exercise-visuals/detail/shoulder-scapular-squeeze/legacy.webp',
  'ankle-gastrocnemius-stretch': '/exercise-visuals/detail/ankle-gastrocnemius-stretch/legacy.webp',
};

export function getCaptionedExerciseWebp(id: string, surface: 'detail' | 'catalog' = 'detail'): string | undefined {
  if (surface === 'catalog' && id === 'hip-clamshell') return '/exercise-visuals/detail/hip-clamshell/card-648.webp';
  return Object.hasOwn(captionedExerciseWebp, id) ? captionedExerciseWebp[id] : undefined;
}
