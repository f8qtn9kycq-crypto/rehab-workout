// Deliberate omission is supported only for unprescribed catalog relaxation.
// Missing or malformed arrays always fail, including for those references.
export const hasReviewedProgressionField = exercise =>
  Array.isArray(exercise.progressions)
  && (exercise.progressions.length > 0
    || (exercise.catalogOnly === true && exercise.type === 'relaxation'
      && exercise.dosageStatus === 'unspecified'));
