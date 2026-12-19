// Optional encoding only. Canonical PNG aliases remain owned by movementArtRegistry.
const frozenExerciseWebp: Readonly<Partial<Record<string, string>>> = {
  'catalog-bench-press': '/exercise-visuals/detail/catalog-bench-press/frozen-equivalent.webp',
  'catalog-seated-row': '/exercise-visuals/detail/catalog-seated-row/frozen-equivalent.webp',
  'catalog-shoulder-press': '/exercise-visuals/detail/catalog-shoulder-press/frozen-equivalent.webp',
  'catalog-squat': '/exercise-visuals/detail/catalog-squat/frozen-equivalent.webp',
  'catalog-pull-up': '/exercise-visuals/detail/catalog-pull-up/frozen-equivalent.webp',
};

export function getFrozenExerciseWebp(id: string): string | undefined {
  return Object.hasOwn(frozenExerciseWebp, id) ? frozenExerciseWebp[id] : undefined;
}
