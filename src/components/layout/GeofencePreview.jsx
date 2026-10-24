// Sample geofence vertices (viewBox 0 0 480 360)
const FENCE_POINTS = [[118, 104], [292, 74], [372, 168], [282, 252], [130, 222]];
const FENCE_POLYGON = FENCE_POINTS.map((point) => point.join(',')).join(' ');
const VERTEX_SIZE = 10;

const STREETS = [
  'M -10 60 L 490 30',
  'M -10 150 C 120 140, 300 130, 420 120',
  'M -10 250 L 400 236',
  'M 70 -10 L 96 300',
  'M 200 -10 C 196 100, 210 200, 214 290',
  'M 330 -10 L 318 280',
];

const GeofencePreview = () => (
  <figure className="auth-preview" aria-label="Example geofence drawn over Santo Domingo">
    <svg className="auth-preview-map" viewBox="0 0 480 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {STREETS.map((d) => (
        <path key={d} className="auth-preview-street" d={d} />
      ))}
      <path className="auth-preview-water" d="M 430 -10 C 410 90, 446 180, 418 290 L 470 290 C 490 180, 470 90, 490 -10 Z" />
      <path className="auth-preview-water" d="M -10 300 C 120 280, 300 310, 490 284 L 490 370 L -10 370 Z" />

      <polygon className="auth-preview-fence" points={FENCE_POLYGON} pathLength="1" />
      {FENCE_POINTS.map(([x, y]) => (
        <rect
          key={`${x}-${y}`}
          className="auth-preview-vertex"
          x={x - VERTEX_SIZE / 2}
          y={y - VERTEX_SIZE / 2}
          width={VERTEX_SIZE}
          height={VERTEX_SIZE}
        />
      ))}
      <g className="auth-preview-badge">
        <circle cx="240" cy="160" r="15" />
        <text x="240" y="160" textAnchor="middle" dominantBaseline="central">1</text>
      </g>
    </svg>

    <figcaption className="auth-preview-caption">
      <p className="auth-preview-title">Example geofence in slot 1</p>
      <p className="auth-preview-text">Draw a zone on the map. The lock only opens inside it.</p>
    </figcaption>
  </figure>
);

export default GeofencePreview;
