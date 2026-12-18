// Exact-pixel format bridges, not new phase artwork. Use only in the library
// and detail surfaces; the shared movement-art registry keeps the original PNGs.
const exerciseLosslessWebp: Readonly<Partial<Record<string, string>>> = {
  'shoulder-flexion': '/exercise-visuals/detail/shoulder-flexion/legacy.webp',
  'hip-abduction': '/exercise-visuals/detail/hip-abduction/legacy.webp',
};

export function getExerciseLosslessWebp(id: string): string | undefined {
  return Object.hasOwn(exerciseLosslessWebp, id) ? exerciseLosslessWebp[id] : undefined;
}
