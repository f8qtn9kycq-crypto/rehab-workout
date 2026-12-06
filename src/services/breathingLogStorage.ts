export const BREATHING_LOGS_KEY = 'cyfit-daily:v1:logs';
export const BREATHING_DRAFT_KEY = 'cyfit-daily:v1:draft';
export const MAX_BREATHING_LOGS = 2000;

export const breathingMoveIds = [
  'side-roll',
  'diagonal-slide',
  'wall-breath',
  'supine-breath',
  'seated-breath',
  'supine-9090-supported',
  'supine-9090-hip-lift',
] as const;

export interface BreathingLogEntry {
  id: string;
  version?: 1 | 2;
  kind: 'practice' | 'rest';
  mode?: 'routine' | 'single';
  date: string;
  endedAt: string;
  painBefore?: number | null;
  painAfter: number;
  counts?: unknown;
  skipped?: unknown;
  stoppedEarly?: unknown;
  stopReason?: unknown;
  notes?: unknown;
  queue?: { move: number; side: string; target: number | null }[];
}

function validPain(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 10;
}

function validBreathingLog(value: unknown): value is BreathingLogEntry {
  if (!value || typeof value !== 'object') return false;
  const log = value as Partial<BreathingLogEntry>;
  if (typeof log.id !== 'string' || !/^[A-Za-z0-9._-]{1,160}$/.test(log.id)) return false;
  if (log.kind !== 'practice' && log.kind !== 'rest') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(log.date ?? '') || !Number.isFinite(Date.parse(log.endedAt ?? ''))) return false;
  if (!validPain(log.painAfter) || (log.painBefore !== undefined && log.painBefore !== null && !validPain(log.painBefore))) return false;
  if (log.queue !== undefined && (!Array.isArray(log.queue) || log.queue.length > 20 || !log.queue.every(item => item
    && Number.isInteger(item.move) && item.move >= 0 && item.move < breathingMoveIds.length
    && typeof item.side === 'string' && item.side.length <= 80
    && (item.target === null || (Number.isInteger(item.target) && item.target >= 0 && item.target <= 999))))) return false;
  return true;
}

export function readBreathingLogs(): { logs: BreathingLogEntry[]; error?: 'read-failed' | 'corrupt' } {
  let raw: string | null;
  try { raw = window.localStorage.getItem(BREATHING_LOGS_KEY); }
  catch { return { logs: [], error: 'read-failed' }; }
  if (raw === null) return { logs: [] };
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value) || value.length > MAX_BREATHING_LOGS || !value.every(validBreathingLog) || new Set(value.map(log => log.id)).size !== value.length) return { logs: [], error: 'corrupt' };
    return { logs: value };
  } catch { return { logs: [], error: 'corrupt' }; }
}

export function breathingLogTitle(log: BreathingLogEntry, language: 'zh-TW' | 'en'): string {
  if (log.kind === 'rest') return language === 'zh-TW' ? '呼吸練習休息紀錄' : 'Breathing practice rest record';
  if (log.mode === 'single' && log.queue?.length === 1) {
    return breathingMoveTitle(log.queue[0].move, language) ?? '';
  }
  return language === 'zh-TW' ? '呼吸與身體控制練習' : 'Breathing and body-control practice';
}

export function breathingMoveTitle(move: number, language: 'zh-TW' | 'en'): string | undefined {
  const names = language === 'zh-TW'
      ? ['側躺前後滾動', '四足跪對側滑動', '跪姿推牆呼吸', '一般仰躺呼吸', '坐姿橫膈膜呼吸', '90/90 支撐式呼吸', '90/90 骨盆抬升式呼吸']
      : ['Side-lying roll', 'Quadruped diagonal slide', 'Kneeling wall breathing', 'Supine breathing', 'Seated diaphragmatic breathing', 'Supported 90/90 breathing', '90/90 hip-lift breathing'];
  return names[move];
}
