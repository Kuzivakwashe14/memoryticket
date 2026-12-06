import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { project, rubberband } from '@/utils/motionMath';

describe('motion physics helpers (project & rubberband)', () => {
  it('projects flick velocity proportionally and preserves sign', () => {
    const downSlow = project(300);
    const downFast = project(1200);
    const upFast = project(-1200);

    assert.ok(downSlow > 0);
    assert.ok(downFast > downSlow);
    assert.equal(Math.round(downFast), -Math.round(upFast));
    assert.equal(project(0), 0);
    assert.equal(project(Number.NaN), 0);
  });

  it('applies progressive rubber-band resistance that stays strictly below dimension', () => {
    const dim = 400;
    const small = rubberband(-20, dim);
    const medium = rubberband(-120, dim);
    const huge = rubberband(-2000, dim);

    assert.ok(small < 0 && Math.abs(small) < 20);
    assert.ok(Math.abs(medium) > Math.abs(small));
    assert.ok(Math.abs(huge) > Math.abs(medium));
    assert.ok(Math.abs(huge) < dim);
    assert.equal(rubberband(0, dim), 0);
    assert.equal(rubberband(-50, 0), 0);
  });
});
