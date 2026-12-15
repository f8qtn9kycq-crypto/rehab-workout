import type { BodyArea, Exercise } from '../types/rehab';
import entries from '../../public/breathing/related-exercises.json';

type Membership = { extraAreas?: unknown; breathingGuide?: unknown };
const memberships: Readonly<Record<string, Membership>> = entries;

function membership(id: string): Membership | undefined {
  return Object.hasOwn(memberships, id) ? memberships[id] : undefined;
}

// Discovery only. Assessment, safety and log grouping continue to use bodyArea.
export function matchesBrowseArea(exercise: Exercise, area: BodyArea): boolean {
  const extraAreas = membership(exercise.id)?.extraAreas;
  return exercise.bodyArea === area || (Array.isArray(extraAreas) && extraAreas.includes(area));
}

export function isBreathingGuideRelated(exercise: Exercise): boolean {
  return membership(exercise.id)?.breathingGuide === true;
}
