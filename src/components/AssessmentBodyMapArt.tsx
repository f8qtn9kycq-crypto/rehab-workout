import { useId } from 'react';
import ColoredBodyMapArt from './ColoredBodyMapArt';
import { useI18n } from '../services/i18n';
import type { BodyArea } from '../types/rehab';

// Visual spike only: use the existing assessment IDs, without adding a recommendation.
// The full 300-unit viewBox silhouette spans x=70.8…225.6.
// Keep button edges and their leaders in the two 66-unit gutters.
const labelGutter = 66;
const pins = [
  { id: 'shoulder_neck', x: 581, y: 319, right: true },
  { id: 'shoulder', x: 350, y: 393, right: false },
  { id: 'hip', x: 419, y: 797, right: false },
  { id: 'knee', x: 602, y: 1039, right: true },
  { id: 'ankle', x: 390, y: 1290, right: false },
] as const;

export default function AssessmentBodyMapArt({ selected, onChange, ariaLabel }: {
  selected: BodyArea | 'all';
  onChange: (value: BodyArea) => void;
  ariaLabel: string;
}) {
  const { t } = useI18n();
  const artId = `assessment-color-map-${useId().replace(/:/g, '')}`;
  return <div role="group" aria-label={ariaLabel} data-testid="assessment-color-map"
    className="relative mx-auto w-full max-w-[300px] aspect-[300/390]">
    <svg viewBox="0 0 300 390" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" focusable="false">
      <g transform="translate(150 8) scale(0.28) translate(-512 -76)" data-testid="assessment-figure">
        <ColoredBodyMapArt artId={artId} />
      </g>
      {pins.map(({ id, x, y, right }) => {
        const tx = 150 + (x - 512) * 0.28;
        const ty = 8 + (y - 76) * 0.28;
        return <g key={id} data-pin={id}>
          <line x1={right ? 300 - labelGutter : labelGutter} y1={ty} x2={tx} y2={ty} stroke="#576459" strokeDasharray="3 3" />
          <circle cx={tx} cy={ty} r="2.5" fill={selected === id ? '#17695d' : '#576459'} />
        </g>;
      })}
    </svg>
    {pins.map(({ id, y, right }) => <button type="button" key={id} aria-pressed={selected === id} onClick={() => onChange(id)}
      className={`focus-ring absolute grid min-h-11 -translate-y-1/2 place-items-center rounded-lg border px-1 text-center text-sm font-semibold leading-tight [overflow-wrap:anywhere] ${right ? 'right-0' : 'left-0'} ${selected === id ? 'border-calm-700 bg-calm-700 text-white' : 'border-calm-200 bg-white text-calm-900'}`}
      style={{ width: `${labelGutter / 3}%`, top: `${(8 + (y - 76) * 0.28) / 3.9}%` }}>
      <span>{t(`libraryTopics.${id === 'shoulder_neck' ? 'shoulderNeck' : id}`)}</span>
    </button>)}
  </div>;
}
