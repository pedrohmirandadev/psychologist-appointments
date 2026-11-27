import { describe, expect, it } from 'vitest';
import { ringNodes, strandPath } from '@/components/brand/systemic-ring';

describe('systemic ring motif', () => {
  it('places nine nodes evenly on the ring, starting at the top', () => {
    const nodes = ringNodes();
    expect(nodes).toHaveLength(9);
    expect(nodes[0]).toEqual({ x: 200, y: 50 });
    for (const node of nodes) expect(Math.hypot(node.x - 200, node.y - 200)).toBeCloseTo(150, 0);
  });

  it('draws each strand from one node to another as a quadratic curve', () => {
    const path = strandPath(0, 3);
    const [start, end] = [ringNodes()[0], ringNodes()[3]];
    expect(path.startsWith(`M${start.x} ${start.y} Q`)).toBe(true);
    expect(path.endsWith(`${end.x} ${end.y}`)).toBe(true);
  });
});
