import { ASSESSMENT_EQUIPMENT_OPTIONS } from '../data/equipmentOptions';
import type { BodyArea, Equipment } from '../types/rehab';
import { safeReadJson, safeSetItem } from './localStorageService';

export const EXTENDED_ASSESSMENT_AREAS = ['core', 'calf'] as const;
export type ExtendedArea = (typeof EXTENDED_ASSESSMENT_AREAS)[number];
export type AssessmentArea = BodyArea | ExtendedArea;

export function isExtendedArea(value: unknown): value is ExtendedArea {
  return value === 'core' || value === 'calf';
}

export interface ExtendedAssessment {
  bodyArea: ExtendedArea;
  pain: number;
  confidence: number;
  functionalBaseline: number;
  equipment: Equipment[];
  sessionLength: number;
  completedAt: string;
}

const keys = { core: 'rehab.assessment.core.v1', calf: 'rehab.assessment.calf.v1' } as const;
const equipmentIds: ReadonlySet<Equipment> = new Set(ASSESSMENT_EQUIPMENT_OPTIONS.map(({ id }) => id));
const isScore = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 10;
function validate(raw: unknown, area: ExtendedArea): ExtendedAssessment | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Partial<ExtendedAssessment>;
  if (v.bodyArea !== area || !isScore(v.pain) || !isScore(v.confidence) || !isScore(v.functionalBaseline)
    || !Array.isArray(v.equipment) || !v.equipment.every(x => equipmentIds.has(x))
    || typeof v.sessionLength !== 'number' || ![5, 10, 15].includes(v.sessionLength)
    || typeof v.completedAt !== 'string' || !Number.isFinite(Date.parse(v.completedAt))) return null;
  return { bodyArea: area, pain: v.pain, confidence: v.confidence, functionalBaseline: v.functionalBaseline,
    equipment: [...new Set(v.equipment)], sessionLength: v.sessionLength, completedAt: v.completedAt };
}
export function getExtendedAssessment(area: ExtendedArea): ExtendedAssessment | null {
  return validate(safeReadJson<unknown>(keys[area], null), area);
}
export function saveExtendedAssessment(input: ExtendedAssessment): boolean {
  if (!isExtendedArea(input.bodyArea)) return false;
  const clean = validate(input, input.bodyArea);
  return clean !== null && safeSetItem(keys[clean.bodyArea], JSON.stringify(clean));
}
