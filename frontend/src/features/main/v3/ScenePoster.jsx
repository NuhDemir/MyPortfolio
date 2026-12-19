import { memo, useId } from "react";

/**
 * ScenePoster — static, hand-drawn isometric rendition of the 3D desk.
 * Shown while the WebGL chunk loads (fast LCP) and as the permanent
 * fallback when WebGL is unavailable. Colors come from --ds-* tokens.
 */

const S = 34;           // px per world unit
const CX = 400;
const CY = 238;

/** World (x, y, z) → isometric screen point. */
const iso = (x, y, z) => [CX + (x - z) * 0.866 * S, CY + (x + z) * 0.5 * S - y * S];
const pts = (list) => list.map((p) => iso(...p).map((n) => n.toFixed(1)).join(",")).join(" ");

/** Axis-aligned box: returns [top, right(+x), front(+z)] polygons. */
const box = (x0, x1, y0, y1, z0, z1) => ({
  top: pts([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]),
  right: pts([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]),
  front: pts([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]),
});

/** Horizontal circle → screen ellipse. */
const disc = (x, y, z, r) => {
  const [cx, cy] = iso(x, y, z);
  return { cx, cy, rx: 1.2247 * S * r, ry: 0.7071 * S * r };
};

/** Vertical circle on a +z face → polygon. */
const faceCircle = (x, y, z, r, n = 28) =>
  pts(Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return [x + Math.cos(t) * r, y + Math.sin(t) * r, z];
  }));

/** Cylinder silhouette (side band) between two horizontal ellipses. */
const cylSide = (x, z, y0, y1, r) => {
  const b = disc(x, y0, z, r);
  const t = disc(x, y1, z, r);
  return `M${t.cx - t.rx} ${t.cy} L${b.cx - b.rx} ${b.cy} A${b.rx} ${b.ry} 0 0 0 ${b.cx + b.rx} ${b.cy} L${t.cx + t.rx} ${t.cy} Z`;
};

const Box = ({ b, top, side, front }) => (
  <g>
    <polygon points={b.front} fill={front} />
    <polygon points={b.right} fill={side} />
    <polygon points={b.top} fill={top} />
  </g>
);

const E = ({ d, ...rest }) => <ellipse cx={d.cx} cy={d.cy} rx={d.rx} ry={d.ry} {...rest} />;

const ScenePoster = ({ artworkUrl, isPlaying = false, className = "" }) => {
  const uid = useId().replace(/:/g, "");
  const wobble = `mn3-wobble-${uid}`;
  const clip = `mn3-label-${uid}`;

  const desk = box(-5.5, 5.5, -0.3, 0, -2.7, 2.7);
  const plinth = box(-1.6, 2.0, 0.1, 0.52, -1.2, 1.6);
  const spkL = box(-4.95, -3.85, 0, 1.7, -1.5, -0.5);
  const spkR = box(4.0, 5.1, 0, 1.7, -1.6, -0.6);
  const crate = box(-3.75, -2.25, 0, 0.7, 0.6, 1.8);
  const platter = disc(-0.25, 0.62, 0.2, 1.18);
  const vinyl = disc(-0.25, 0.66, 0.2, 1.12);
  const label = disc(-0.25, 0.67, 0.2, 0.42);
  const [pvx, pvy] = iso(1.35, 0.9, -0.65);
  const armEnd = isPlaying ? iso(0.45, 0.72, 0.85) : iso(1.35, 0.9, 1.0);

  return (
    <svg
      className={`mn3-poster ${className}`}
      viewBox="0 0 800 470"
      role="img"
      aria-label="El çizimi plak çalar, hoparlörler ve plak kasası bulunan masa illüstrasyonu"
    >
      <defs>
        <filter id={wobble} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="2.4" />
        </filter>
        <clipPath id={clip}>
          <ellipse cx={label.cx} cy={label.cy} rx={label.rx} ry={label.ry} />
        </clipPath>
      </defs>

      <g
        filter={`url(#${wobble})`}
        stroke="var(--mn3-ink)"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {/* Desk + legs */}
        {[[-5.1, 2.3], [5.1, 2.3], [5.1, -2.3]].map(([x, z]) => {
          const [a, b] = iso(x, -0.3, z);
          return <path key={`${x}${z}`} d={`M${a} ${b}v70`} strokeWidth="9" stroke="var(--mn3-desk-leg)" />;
        })}
        <Box b={desk} top="var(--mn3-desk)" side="var(--mn3-desk-leg)" front="var(--mn3-desk-leg)" />

        {/* Speakers */}
        {[spkL, spkR].map((b, i) => (
          <g key={i}>
            <Box b={b} top="var(--mn3-speaker-top)" side="var(--mn3-speaker)" front="var(--mn3-speaker)" />
            <polygon points={faceCircle(i ? 4.55 : -4.4, 0.62, i ? -0.6 : -0.5, 0.38)} fill="var(--mn3-cone)" />
            <polygon points={faceCircle(i ? 4.55 : -4.4, 1.32, i ? -0.6 : -0.5, 0.16)} fill="var(--mn3-cone)" />
          </g>
        ))}

        {/* Lamp */}
        {(() => {
          const [bx, by] = iso(-2.35, 0, -1.95);
          const [jx, jy] = iso(-2.0, 1.7, -1.6);
          const [hx, hy] = iso(-1.2, 1.95, -0.8);
          return (
            <g fill="var(--mn3-lamp)">
              <ellipse cx={bx} cy={by} rx="16" ry="8" />
              <path d={`M${bx} ${by}L${jx} ${jy}L${hx} ${hy}`} fill="none" strokeWidth="3.5" />
              <path d={`M${hx - 16} ${hy + 4}l12 -18 22 10z`} />
            </g>
          );
        })()}

        {/* Turntable */}
        <Box b={plinth} top="var(--mn3-plinth)" side="var(--mn3-plinth-dark)" front="var(--mn3-plinth-dark)" />
        <path d={cylSide(-0.25, 0.2, 0.52, 0.62, 1.18)} fill="var(--mn3-platter)" />
        <E d={platter} fill="var(--mn3-platter)" />
        <E d={vinyl} fill="#151517" />
        {[0.95, 0.8, 0.65].map((r) => (
          <E key={r} d={disc(-0.25, 0.66, 0.2, r)} fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="1.2" />
        ))}
        {artworkUrl ? (
          <image href={artworkUrl} x={label.cx - label.rx} y={label.cy - label.rx} width={label.rx * 2} height={label.rx * 2} clipPath={`url(#${clip})`} preserveAspectRatio="xMidYMid slice" />
        ) : (
          <E d={label} fill="var(--mn3-label)" />
        )}
        <E d={label} fill="none" />
        <circle cx={pvx} cy={pvy} r="9" fill="var(--mn3-metal)" />
        <path d={`M${pvx} ${pvy}L${armEnd[0]} ${armEnd[1]}`} strokeWidth="4" stroke="var(--mn3-metal)" />
        <path d={`M${pvx} ${pvy}L${armEnd[0]} ${armEnd[1]}`} fill="none" />
        <rect x={armEnd[0] - 7} y={armEnd[1] - 4} width="14" height="9" rx="2" fill="var(--mn3-ink)" />
        {(() => {
          const [kx, ky] = iso(1.7, 0.6, 1.3);
          const [lx, ly] = iso(1.7, 0.55, 0.85);
          return (
            <>
              <ellipse cx={kx} cy={ky} rx="9" ry="5" fill="var(--mn3-metal)" />
              <circle cx={lx} cy={ly} r="3.5" fill={isPlaying ? "var(--mn3-led)" : "var(--mn3-ink)"} stroke="none" />
            </>
          );
        })()}

        {/* Crate with sleeves */}
        {[0.75, 1.0, 1.25, 1.5].map((z, i) => (
          <polygon
            key={z}
            points={pts([[-3.65, 0.2, z], [-2.35, 0.2, z], [-2.35, 1.3 - i * 0.04, z], [-3.65, 1.3 - i * 0.04, z]])}
            fill={`var(--mn3-sleeve-${i})`}
          />
        ))}
        <Box b={crate} top="var(--mn3-crate)" side="var(--mn3-crate-dark)" front="var(--mn3-crate)" />

        {/* Plant */}
        <path d={cylSide(3.45, -1.5, 0, 0.6, 0.4)} fill="var(--mn3-pot)" />
        <E d={disc(3.45, 0.6, -1.5, 0.4)} fill="var(--mn3-pot)" />
        {[-28, -10, 8, 24, 40].map((a, i) => {
          const [px, py] = iso(3.45, 0.6, -1.5);
          return <ellipse key={a} cx={px + Math.sin((a * Math.PI) / 180) * 22} cy={py - 26 - (i % 2) * 8} rx="7" ry="22" transform={`rotate(${a} ${px} ${py})`} fill="var(--mn3-leaf)" />;
        })}

        {/* Mug */}
        <path d={cylSide(2.8, 1.45, 0, 0.46, 0.26)} fill="var(--mn3-mug)" />
        <E d={disc(2.8, 0.46, 1.45, 0.26)} fill="var(--mn3-coffee)" />
      </g>
    </svg>
  );
};

export default memo(ScenePoster);
