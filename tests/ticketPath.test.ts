import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import type { TicketStyleId } from '@/types/ticket';
import {
  buildBarcodeBars,
  buildMiniScallopPath,
  buildMiniTicketPath,
  buildTicketGeometry,
} from '@/utils/ticketPath';

const ALL_STYLES: TicketStyleId[] = ['scalloped', 'cinema', 'boarding', 'postage', 'minimal'];

function assertValidClosedSvgPath(path: string, label: string) {
  assert.ok(path.length > 0, `${label}: path should not be empty`);
  assert.ok(path.startsWith('M '), `${label}: path should start with M`);
  assert.ok(path.endsWith('Z'), `${label}: path should end with Z`);
  assert.ok(!/NaN|undefined|null|Infinity/.test(path), `${label}: invalid numeric token in "${path}"`);
}

describe('ticket SVG path geometry', () => {
  it('builds valid closed SVG geometry for all 5 ticket styles', () => {
    for (const style of ALL_STYLES) {
      const geom = buildTicketGeometry(300, 520, 410, 6.8, 10.5, style);
      assert.equal(geom.width, 300);
      assert.equal(geom.height, 520);
      assert.ok(geom.notchY > 0 && geom.notchY < geom.height, `${style}: notchY out of bounds`);
      assert.ok(geom.notchRadius >= 3, `${style}: notchRadius too small`);
      assertValidClosedSvgPath(geom.path, style);

      const arcs = geom.path.match(/A\s+[^\s]+\s+[^\s]+\s+0\s+0\s+(\d)/g) ?? [];
      if (style === 'scalloped' || style === 'postage') {
        assert.ok(arcs.length >= 12, `${style}: expected >= 12 inward arcs, got ${arcs.length}`);
        for (const arc of arcs) {
          assert.ok(arc.endsWith(' 0'), `${style}: expected CCW inward sweep-flag 0 in "${arc}"`);
        }
      } else if (style === 'cinema') {
        assert.equal(arcs.length, 6, 'cinema should have 4 concave corner arcs + 2 tear notches');
        for (const arc of arcs) {
          assert.ok(arc.endsWith(' 0'), `cinema: expected CCW sweep-flag 0 in "${arc}"`);
        }
        assert.ok(geom.innerBorderPath, 'cinema should produce innerBorderPath');
        assertValidClosedSvgPath(geom.innerBorderPath, 'cinema.innerBorderPath');
      } else {
        // boarding & minimal: 4 rounded corners (sweep=1) + 2 inward notches (sweep=0)
        assert.equal(arcs.length, 6, `${style}: expected 4 corner arcs + 2 notch arcs`);
        const sweepOnes = arcs.filter((a) => a.endsWith(' 1'));
        const sweepZeros = arcs.filter((a) => a.endsWith(' 0'));
        assert.equal(sweepOnes.length, 4, `${style}: expected 4 convex corners`);
        assert.equal(sweepZeros.length, 2, `${style}: expected 2 inward tear notches`);
        assert.equal(geom.innerBorderPath, undefined);
      }

      if (style !== 'cinema') {
        assert.equal(geom.innerBorderPath, undefined);
      }
    }
  });

  it('builds valid cinema innerBorderPath across normal and compact heights', () => {
    const normal = buildTicketGeometry(320, 560, 420, 6.8, 10.5, 'cinema');
    assert.ok(normal.innerBorderPath);
    assertValidClosedSvgPath(normal.innerBorderPath, 'cinema-normal-inner');
    // Standard height should include 4 inner corner arcs + 2 notch-hugging arcs = 6 arcs
    const normalArcs = normal.innerBorderPath.match(/A\s+[^\s]+\s+[^\s]+\s+0\s+0\s+\d/g) ?? [];
    assert.equal(normalArcs.length, 6);

    // Compact height where notch is near the inner corner disables notch hug without NaN
    const compact = buildTicketGeometry(120, 90, 45, 6.8, 10.5, 'cinema');
    assertValidClosedSvgPath(compact.path, 'cinema-compact-outer');
    if (compact.innerBorderPath) {
      assertValidClosedSvgPath(compact.innerBorderPath, 'cinema-compact-inner');
    }
  });

  it('clamps notchY safely away from edges and handles NaN/zero inputs for all 5 styles', () => {
    for (const style of ALL_STYLES) {
      const clampedTop = buildTicketGeometry(300, 300, -50, 6.8, 10.5, style);
      assert.ok(clampedTop.notchY > 10, `${style}: top notchY not clamped`);
      assertValidClosedSvgPath(clampedTop.path, `${style}-clampedTop`);

      const clampedBottom = buildTicketGeometry(300, 300, 999, 6.8, 10.5, style);
      assert.ok(clampedBottom.notchY < 290, `${style}: bottom notchY not clamped`);
      assertValidClosedSvgPath(clampedBottom.path, `${style}-clampedBottom`);

      const nanGuarded = buildTicketGeometry(Number.NaN, 0, Number.NaN, 0, -5, style);
      assert.ok(nanGuarded.width >= 60);
      assert.ok(nanGuarded.height >= 80);
      assert.ok(Number.isFinite(nanGuarded.notchY));
      assertValidClosedSvgPath(nanGuarded.path, `${style}-nanGuarded`);
    }
  });

  it('builds valid closed miniature paths for all 5 styles and guards degenerate sizes', () => {
    for (const style of ALL_STYLES) {
      const mini = buildMiniTicketPath(168, 260, 4.4, style);
      assertValidClosedSvgPath(mini, `mini-${style}`);

      const thumb = buildMiniTicketPath(46, 62, 2.8, style);
      assertValidClosedSvgPath(thumb, `thumb-${style}`);

      const guarded = buildMiniTicketPath(0, Number.NaN, -1, style);
      assertValidClosedSvgPath(guarded, `mini-guarded-${style}`);
    }

    const legacyScallop = buildMiniScallopPath(168, 260, 4.4);
    assert.equal(legacyScallop, buildMiniTicketPath(168, 260, 4.4, 'scalloped'));
  });

  it('generates deterministic, non-overlapping barcode bars bounded within totalWidth', () => {
    const barsA1 = buildBarcodeBars('2025-05-08|Ghibli Park|travel|250508', 264);
    const barsA2 = buildBarcodeBars('2025-05-08|Ghibli Park|travel|250508', 264);
    const barsB = buildBarcodeBars('2024-05-08|Jazz at Blue Note|concert|240508', 264);

    assert.ok(barsA1.length >= 10);
    assert.deepEqual(barsA1, barsA2);
    assert.notDeepEqual(barsA1, barsB);

    // Empty/whitespace seed should still work deterministically
    assert.deepEqual(buildBarcodeBars('   ', 180), buildBarcodeBars('', 180));

    // Check bounds & non-overlap across narrow and wide widths
    for (const width of [12, 80, 180, 264, 340]) {
      const bars = buildBarcodeBars(`seed-${width}`, width);
      assert.ok(bars.length >= 2, `expected guard bars at width=${width}`);
      for (let i = 0; i < bars.length; i += 1) {
        const bar = bars[i];
        assert.ok(Number.isFinite(bar.x) && Number.isFinite(bar.width));
        assert.ok(bar.x >= 0, `bar.x < 0 at width=${width}`);
        assert.ok(bar.width > 0, `bar.width <= 0 at width=${width}`);
        assert.ok(
          bar.x + bar.width <= width + 0.002,
          `bar overflowed width=${width}: x=${bar.x}, w=${bar.width}`,
        );
        if (i > 0) {
          const prev = bars[i - 1];
          assert.ok(
            prev.x + prev.width <= bar.x + 0.001,
            `bars overlapped at width=${width}: prevEnd=${prev.x + prev.width}, nextX=${bar.x}`,
          );
        }
      }
    }

    // Degenerate widths return empty array
    assert.deepEqual(buildBarcodeBars('seed', 0), []);
    assert.deepEqual(buildBarcodeBars('seed', 8), []);
    assert.deepEqual(buildBarcodeBars('seed', -50), []);
    assert.deepEqual(buildBarcodeBars('seed', Number.NaN), []);
  });
});
