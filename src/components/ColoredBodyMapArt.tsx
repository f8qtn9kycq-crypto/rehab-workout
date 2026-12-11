import bodyMapGeometry from '../data/bodyMapGeometry.json';

// Reuse closed interior contours in the original app ink path. The first move
// identifies each contour without copying, redrawing, or editing that shared asset.
const originalContours = bodyMapGeometry.ink.match(/M[^M]+/g) ?? [];
const bodyPaint = [
  { part: 'hair', fill: '#433930', starts: ['M492 85'] },
  { part: 'shirt', fill: '#96a796', starts: ['M434 309'] },
  { part: 'shorts', fill: '#526771', starts: ['M621 730'] },
  { part: 'socks', fill: '#85998d', starts: ['M389 1312', 'M623 1312'] },
  { part: 'shoes', fill: '#f4eee3', starts: ['M354 1335', 'M653 1335'] },
  { part: 'soles', fill: '#fffaf1', starts: ['M590 1370', 'M423 1372'] },
].flatMap(({ part, fill, starts }) =>
  starts.flatMap(start => {
    const contour = originalContours.find(path => path.startsWith(`${start}L`));
    return contour ? [{ start, part, fill, contour }] : [];
  }),
);

export default function ColoredBodyMapArt({ artId }: { artId: string }) {
  return <>
    <path id={artId} data-testid="exercise-topic-existing-body-art" d={bodyMapGeometry.silhouette} fill="#e4b393" />
    <defs><clipPath id={`${artId}-clip`}><use href={`#${artId}`} /></clipPath></defs>
    <g clipPath={`url(#${artId}-clip)`}>
    {bodyPaint.map(({ start, part, fill, contour }) => <path key={start} data-body-paint={part} d={contour} fill={fill} />)}
    </g>
    <path d={bodyMapGeometry.ink} fill="#24332c" fillRule="evenodd" />
  </>;
}
