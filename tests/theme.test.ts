import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { APP_ACCENTS, APP_ACCENT_LIST, getAccentConfig } from '@/constants/accents';
import {
  buildAppPalette,
  hexWithAlpha,
  type ResolvedSurfaceMode,
} from '@/theme/tokens';
import type { AppAccentId } from '@/types/ticket';

const SURFACE_MODES: ResolvedSurfaceMode[] = ['dark', 'amoled', 'light'];
const ACCENT_IDS: AppAccentId[] = [
  'mono',
  'emerald',
  'amber',
  'coral',
  'rose',
  'ocean',
  'violet',
];

describe('app theme palette & accent builder', () => {
  it('covers all 7 curated editorial accents in APP_ACCENT_LIST with mono first', () => {
    assert.deepEqual(
      APP_ACCENT_LIST.map((item) => item.id),
      ACCENT_IDS,
    );
  });

  it('builds valid palettes for all 3 surface modes x 7 accent colors (21 combinations)', () => {
    for (const surfaceMode of SURFACE_MODES) {
      for (const accentId of ACCENT_IDS) {
        const palette = buildAppPalette(surfaceMode, accentId);
        const accentConfig = APP_ACCENTS[accentId];
        const expectedAccent = surfaceMode === 'light' ? accentConfig.light : accentConfig.dark;

        assert.equal(palette.surfaceMode, surfaceMode);
        assert.equal(palette.mode, surfaceMode === 'light' ? 'light' : 'dark');
        assert.equal(palette.accent, expectedAccent.accent);
        assert.equal(palette.accentPressed, expectedAccent.accentPressed);
        assert.equal(palette.accentSoft, expectedAccent.accentSoft);
        assert.equal(palette.accentOnColor, expectedAccent.accentOnColor);

        if (surfaceMode === 'amoled') {
          assert.equal(palette.background, '#000000');
          assert.equal(palette.canvasNotch, '#000000');
          assert.equal(palette.surface, '#101012');
        } else if (surfaceMode === 'dark') {
          assert.equal(palette.background, '#0B0B0D');
          assert.equal(palette.canvasNotch, '#0B0B0D');
          assert.equal(palette.surface, '#151518');
        } else {
          assert.equal(palette.background, '#F2F1EC');
          assert.equal(palette.canvasNotch, '#F2F1EC');
          assert.equal(palette.surface, '#FFFFFF');
        }

        // Verify all token fields are non-empty strings
        for (const [key, val] of Object.entries(palette)) {
          assert.equal(typeof val, 'string', `${surfaceMode}/${accentId}.${key} should be string`);
          assert.ok(val.length > 0, `${surfaceMode}/${accentId}.${key} should be non-empty`);
        }
      }
    }
  });

  it('falls back to mono (Ink) when given an unknown accent id', () => {
    assert.equal(getAccentConfig('unknown_accent').id, 'mono');
    assert.equal(getAccentConfig(undefined).id, 'mono');
    assert.deepEqual(
      buildAppPalette('amoled', 'unknown' as AppAccentId),
      buildAppPalette('amoled', 'mono'),
    );
  });

  it('converts 3- and 6-digit hex colors with clamped alpha cleanly', () => {
    assert.equal(hexWithAlpha('#3E7351', 0.32), 'rgba(62, 115, 81, 0.32)');
    assert.equal(hexWithAlpha('#FFF', 0.5), 'rgba(255, 255, 255, 0.5)');
    assert.equal(hexWithAlpha('#4FA87B', -1), 'rgba(79, 168, 123, 0)');
    assert.equal(hexWithAlpha('#4FA87B', 2.5), 'rgba(79, 168, 123, 1)');
    assert.equal(hexWithAlpha('not-a-hex', 0.5), 'not-a-hex');
  });
});
