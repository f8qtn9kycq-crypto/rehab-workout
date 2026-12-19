import { useId } from 'react';
import ColoredBodyMapArt from './ColoredBodyMapArt';
import { useI18n } from '../services/i18n';
import type { AssessmentArea } from '../services/extendedAssessmentStorage';

// Match the library's anatomical anchors but keep the two lower labels separated.
// Fit compact visible labels outside the figure. Their larger, clear
// button boxes keep the touch target and focus indicator accessible.
const labelGutter = 63;
const artScale = 0.2875;
const artTop = 4;
const mapHeight = 392;
const pins = [
  { id: 'shoulder_neck', x: 581, y: 319, labelY: 311, right: true },
  { id: 'shoulder', x: 350, y: 393, right: false },
  { id: 'core', x: 512, y: 665, right: true },
  { id: 'hip', x: 419, y: 797, right: false },
  { id: 'knee', x: 602, y: 1039, labelY: 960, right: true },
  { id: 'calf', x: 615, y: 1157, labelY: 1245, right: true },
  { id: 'ankle', x: 390, y: 1290, right: false },
] satisfies ReadonlyArray<{ id: AssessmentArea; x: number; y: number; labelY?: number; right: boolean }>;

export default function AssessmentBodyMapArt({ selected, onChange, ariaLabel }: {
  selected: AssessmentArea | 'all';
  onChange: (value: AssessmentArea) => void;
  ariaLabel: string;
}) {
  const { t } = useI18n();
  const artId = `assessment-color-map-${useId().replace(/:/g, '')}`;
  return <div role="group" aria-label={ariaLabel} data-testid="assessment-color-map"
    className="relative mx-auto w-full max-w-[300px] aspect-[300/392]">
    <svg viewBox={`0 0 300 ${mapHeight}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" focusable="false">
      <g transform={`translate(150 ${artTop}) scale(${artScale}) translate(-512 -76)`} data-testid="assessment-figure">
        <ColoredBodyMapArt artId={artId} />
      </g>
      {pins.map(({ id, x, y, labelY, right }) => {
        const tx = 150 + (x - 512) * artScale;
        const ty = artTop + (y - 76) * artScale;
        return <g key={id} data-pin={id}>
          <line x1={right ? 300 - labelGutter : labelGutter} y1={artTop + ((labelY ?? y) - 76) * artScale} x2={tx} y2={ty} stroke="#576459" strokeDasharray="3 3" />
          <circle cx={tx} cy={ty} r="2.5" fill={selected === id ? '#17695d' : '#576459'} />
        </g>;
      })}
    </svg>
    {pins.map(({ id, y, labelY, right }) => <button type="button" key={id} aria-pressed={selected === id} onClick={() => onChange(id)}
      className={`focus-ring absolute flex min-h-11 -translate-y-1/2 items-center rounded-md ${right ? 'right-0 justify-start' : 'left-0 justify-end'}`}
      style={{ width: `${labelGutter / 3}%`, top: `${(artTop + ((labelY ?? y) - 76) * artScale) / mapHeight * 100}%` }}>
      <span data-map-label className={`inline-grid min-h-8 min-w-9 max-w-full place-items-center rounded-md border px-1 py-0.5 text-center text-xs font-semibold leading-tight [overflow-wrap:anywhere] ${selected === id ? 'border-calm-700 bg-calm-700 text-white' : 'border-calm-200 bg-white text-calm-900'}`}>{t(`libraryTopics.${id === 'shoulder_neck' ? 'shoulderNeck' : id}`)}</span>
    </button>)}
  </div>;
}
