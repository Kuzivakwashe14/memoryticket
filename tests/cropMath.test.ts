import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { computeCoverBaseSize, computeCropRect } from '@/utils/cropMath';

describe('TicketCropper coordinate math', () => {
  it('computes cover base dimensions so image always covers rounded 4:5 frame', () => {
    // Landscape 4:3 -> height matches frameHeight, width expands
    const landscape = computeCoverBaseSize(4000, 3000, 300, 375);
    assert.equal(landscape.baseHeight, 375);
    assert.equal(landscape.baseWidth, 500);

    // Tall portrait 9:16 -> width matches frameWidth, height expands
    const portrait = computeCoverBaseSize(1080, 1920, 300, 375);
    assert.equal(portrait.baseWidth, 300);
    assert.ok(portrait.baseHeight > 375);

    // Square 1:1
    const square = computeCoverBaseSize(2000, 2000, 300, 375);
    assert.equal(square.baseWidth, 375);
    assert.equal(square.baseHeight, 375);

    // Rounded frame edge case: frameWidth=301, frameHeight=376 (frameAspect=0.80053)
    // with near-4:5 image 4001x5000 (imgAspect=0.8002)
    const edge = computeCoverBaseSize(4001, 5000, 301, 376);
    assert.ok(edge.baseWidth >= 301, `baseWidth ${edge.baseWidth} < frameWidth 301`);
    assert.ok(edge.baseHeight >= 376, `baseHeight ${edge.baseHeight} < frameHeight 376`);
  });

  it('computes centered 4:5 crop rects for landscape, portrait, and square images', () => {
    const landscapeCrop = computeCropRect({
      imageWidth: 4000,
      imageHeight: 3000,
      frameWidth: 300,
      frameHeight: 375,
      scale: 1,
      translateX: 0,
      translateY: 0,
    });
    assert.deepEqual(landscapeCrop, { originX: 800, originY: 0, width: 2400, height: 3000 });

    const portraitCrop = computeCropRect({
      imageWidth: 3000,
      imageHeight: 4500,
      frameWidth: 300,
      frameHeight: 375,
      scale: 1,
      translateX: 0,
      translateY: 0,
    });
    assert.deepEqual(portraitCrop, { originX: 0, originY: 375, width: 3000, height: 3750 });

    const squareCrop = computeCropRect({
      imageWidth: 2000,
      imageHeight: 2000,
      frameWidth: 300,
      frameHeight: 375,
      scale: 1,
      translateX: 0,
      translateY: 0,
    });
    assert.deepEqual(squareCrop, { originX: 200, originY: 0, width: 1600, height: 2000 });
  });

  it('scales crop dimensions inversely with zoom and maps pan offsets accurately', () => {
    // At scale 2 on a 4000x3000 landscape (base 500x375 -> scaled 1000x750):
    // maxTx = (1000 - 300)/2 = 350, maxTy = (750 - 375)/2 = 187.5
    // Panning translateX = +350 (image dragged all the way right) reveals the left edge (originX = 0)
    const topLeftZoomed = computeCropRect({
      imageWidth: 4000,
      imageHeight: 3000,
      frameWidth: 300,
      frameHeight: 375,
      scale: 2,
      translateX: 350,
      translateY: 187.5,
    });
    assert.deepEqual(topLeftZoomed, { originX: 0, originY: 0, width: 1200, height: 1500 });

    // Panning translateX = -350, translateY = -187.5 reveals the bottom-right corner
    const bottomRightZoomed = computeCropRect({
      imageWidth: 4000,
      imageHeight: 3000,
      frameWidth: 300,
      frameHeight: 375,
      scale: 2,
      translateX: -350,
      translateY: -187.5,
    });
    assert.deepEqual(bottomRightZoomed, { originX: 2800, originY: 1500, width: 1200, height: 1500 });
  });

  it('clamps extreme pans/scales and handles non-finite inputs without out-of-bounds crop', () => {
    const clamped = computeCropRect({
      imageWidth: 1080,
      imageHeight: 1350,
      frameWidth: 300,
      frameHeight: 375,
      scale: 99,
      translateX: 50000,
      translateY: -50000,
    });
    assert.ok(clamped.originX >= 0 && clamped.originY >= 0);
    assert.ok(clamped.width >= 1 && clamped.height >= 1);
    assert.ok(clamped.originX + clamped.width <= 1080);
    assert.ok(clamped.originY + clamped.height <= 1350);

    const guarded = computeCropRect({
      imageWidth: 100,
      imageHeight: 100,
      frameWidth: 300,
      frameHeight: 375,
      scale: Number.NaN,
      translateX: Number.POSITIVE_INFINITY,
      translateY: Number.NaN,
    });
    assert.ok(guarded.originX >= 0 && guarded.originY >= 0);
    assert.ok(guarded.originX + guarded.width <= 100);
    assert.ok(guarded.originY + guarded.height <= 100);
  });
});
