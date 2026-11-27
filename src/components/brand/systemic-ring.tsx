/**
 * Brand motif drawn from the logo: people as nodes on a ring, joined by the
 * relationships that run through the middle. Rendered once on the sign-in page,
 * where it draws itself in a single orchestrated moment (disabled for reduced motion).
 */
const NODES = 9;
const CENTER = 200;
const RADIUS = 150;

type Point = { x: number; y: number };
const round = (value: number) => Math.round(value * 10) / 10;

function nodeAt(index: number): Point {
  const angle = (index / NODES) * Math.PI * 2 - Math.PI / 2;
  return { x: round(CENTER + RADIUS * Math.cos(angle)), y: round(CENTER + RADIUS * Math.sin(angle)) };
}

/** A strand swirls from one node to another through the inner field, like the logo's interlaced paths. */
export function strandPath(from: number, to: number, swirl = 0.42) {
  const a = nodeAt(from);
  const b = nodeAt(to);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const angle = Math.atan2(mid.y - CENTER, mid.x - CENTER) + swirl;
  const pull = RADIUS * 0.18;
  const control = { x: round(CENTER + pull * Math.cos(angle)), y: round(CENTER + pull * Math.sin(angle)) };
  return `M${a.x} ${a.y} Q${control.x} ${control.y} ${b.x} ${b.y}`;
}

export function ringNodes() {
  return Array.from({ length: NODES }, (_, index) => nodeAt(index));
}

const STRAND_COLORS = ['hsl(176 45% 62%)', 'hsl(154 35% 62%)', 'hsl(190 45% 55%)'];

export function SystemicRing({ className }: { className?: string }) {
  const nodes = ringNodes();
  const strands = nodes.map((_, index) => ({ from: index, to: (index + 3) % NODES }));
  return (
    <svg viewBox="0 0 400 400" role="img" aria-hidden="true" className={className}>
      <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" stroke="hsl(176 40% 70% / 0.22)" strokeWidth="1.5" className="ring-strand" pathLength={1} style={{ ['--delay' as string]: '0ms' }} />
      {strands.map(({ from, to }, index) => (
        <path
          key={`${from}-${to}`}
          d={strandPath(from, to)}
          fill="none"
          stroke={STRAND_COLORS[index % STRAND_COLORS.length]}
          strokeOpacity={0.75}
          strokeWidth={index % 2 ? 2.25 : 3}
          strokeLinecap="round"
          pathLength={1}
          className="ring-strand"
          style={{ ['--delay' as string]: `${200 + index * 90}ms` }}
        />
      ))}
      {nodes.map((node, index) => (
        <circle
          key={index}
          cx={node.x}
          cy={node.y}
          r={9}
          fill="hsl(160 40% 76%)"
          stroke="hsl(var(--brand-panel))"
          strokeWidth={4}
          className="ring-node"
          style={{ ['--delay' as string]: `${700 + index * 70}ms` }}
        />
      ))}
    </svg>
  );
}
