import type { Exercise } from '../types/rehab';

/** 僅供動作探索；不作為推薦資格、安全放行或訓練處方。 */
export const CALF_EXERCISE_IDS = [
  'knee-calf-raise',
  'ankle-calf-raise',
  'ankle-gastrocnemius-stretch',
  'ankle-soleus-stretch',
  'ankle-seated-soleus-raise',
] as const;

export const PRACTICE_TOPICS = [
  { id: 'breathing', href: '/breathing/index.html' },
  { id: 'calf', href: '/exercises?mode=all&bodyArea=all&topic=calf' },
  { id: 'hip', href: '/exercises?mode=all&bodyArea=hip' },
  { id: 'shoulder', href: '/exercises?mode=all&bodyArea=all&topic=shoulder' },
  { id: 'knee', href: '/exercises?mode=all&bodyArea=knee' },
  { id: 'ankle', href: '/exercises?mode=all&bodyArea=ankle' },
  { id: 'core', href: '/exercises?mode=all&bodyArea=all&purpose=strength&group=core' },
  { id: 'strength', href: '/exercises?mode=all&bodyArea=all&purpose=strength' },
] as const;

export type PracticeTopicFilter = 'calf' | 'shoulder' | null;

export function parsePracticeTopic(value: string | null): PracticeTopicFilter {
  return value === 'calf' || value === 'shoulder' ? value : null;
}

export function matchesPracticeTopic(exercise: Exercise, topic: PracticeTopicFilter): boolean {
  if (topic === 'calf') return CALF_EXERCISE_IDS.some(id => id === exercise.id);
  if (topic === 'shoulder') return exercise.bodyArea === 'shoulder' || exercise.bodyArea === 'shoulder_neck';
  return true;
}
