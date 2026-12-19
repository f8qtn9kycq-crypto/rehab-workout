// Optional encoding only. Canonical PNG aliases remain owned by movementArtRegistry.
const frozenExerciseWebp: Readonly<Partial<Record<string, string>>> = {
  'catalog-bench-press': '/exercise-visuals/detail/catalog-bench-press/frozen-equivalent.webp',
  'catalog-seated-row': '/exercise-visuals/detail/catalog-seated-row/frozen-equivalent.webp',
};

export function getFrozenExerciseWebp(id: string): string | undefined {
  return Object.hasOwn(frozenExerciseWebp, id) ? frozenExerciseWebp[id] : undefined;
}
