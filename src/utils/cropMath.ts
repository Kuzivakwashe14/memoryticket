export interface CoverBaseSize {
  baseWidth: number;
  baseHeight: number;
}

export interface CropRect {
  originX: number;
  originY: number;
  width: number;
  height: number;
}

export interface ComputeCropRectParams {
  imageWidth: number;
  imageHeight: number;
  frameWidth: number;
  frameHeight: number;
  scale: number;
  translateX: number;
  translateY: number;
  minScale?: number;
  maxScale?: number;
}

/**
 * Computes "cover" base dimensions so the image completely fills `frameWidth x frameHeight`
 * at `scale = 1`, comparing against the actual rounded `frameWidth / frameHeight` aspect ratio
 * to avoid sub-pixel gaps on portrait/near-4:5 images.
 */
export function computeCoverBaseSize(
  imageWidth: number,
  imageHeight: number,
  frameWidth: number,
  frameHeight: number,
): CoverBaseSize {
  const safeImgW = Math.max(1, Number.isFinite(imageWidth) ? imageWidth : 1);
  const safeImgH = Math.max(1, Number.isFinite(imageHeight) ? imageHeight : 1);
  const safeFrameW = Math.max(1, Number.isFinite(frameWidth) ? frameWidth : 1);
  const safeFrameH = Math.max(1, Number.isFinite(frameHeight) ? frameHeight : 1);

  const imgAspect = safeImgW / safeImgH;
  const frameAspect = safeFrameW / safeFrameH;

  if (imgAspect > frameAspect) {
    return {
      baseWidth: safeFrameH * imgAspect,
      baseHeight: safeFrameH,
    };
  }
  return {
    baseWidth: safeFrameW,
    baseHeight: safeFrameW / imgAspect,
  };
}

/**
 * Translates interactive cropper transform (`scale`, `translateX`, `translateY`) into
 * a clamped integer pixel crop rectangle inside the original image bounds.
 */
export function computeCropRect(params: ComputeCropRectParams): CropRect {
  const minScale = params.minScale ?? 1;
  const maxScale = params.maxScale ?? 4;

  const safeW = Math.max(1, Math.round(Number.isFinite(params.imageWidth) ? params.imageWidth : 1));
  const safeH = Math.max(1, Math.round(Number.isFinite(params.imageHeight) ? params.imageHeight : 1));
  const safeFrameW = Math.max(1, Number.isFinite(params.frameWidth) ? params.frameWidth : 1);
  const safeFrameH = Math.max(1, Number.isFinite(params.frameHeight) ? params.frameHeight : 1);

  const { baseWidth, baseHeight } = computeCoverBaseSize(safeW, safeH, safeFrameW, safeFrameH);

  const rawScale = Number.isFinite(params.scale) ? params.scale : minScale;
  const currentScale = Math.min(maxScale, Math.max(minScale, rawScale));
  const scaledW = baseWidth * currentScale;
  const scaledH = baseHeight * currentScale;

  const maxTx = Math.max(0, (scaledW - safeFrameW) / 2);
  const maxTy = Math.max(0, (scaledH - safeFrameH) / 2);
  const rawTx = Number.isFinite(params.translateX) ? params.translateX : 0;
  const rawTy = Number.isFinite(params.translateY) ? params.translateY : 0;
  const clampedTx = Math.min(maxTx, Math.max(-maxTx, rawTx));
  const clampedTy = Math.min(maxTy, Math.max(-maxTy, rawTy));

  // Visible crop box origin in scaled image coordinates
  const cropLeftScaled = Math.max(0, (scaledW - safeFrameW) / 2 - clampedTx);
  const cropTopScaled = Math.max(0, (scaledH - safeFrameH) / 2 - clampedTy);

  const pxPerUnitX = safeW / scaledW;
  const pxPerUnitY = safeH / scaledH;

  const cropWidth = Math.max(1, Math.min(safeW, Math.round(safeFrameW * pxPerUnitX)));
  const cropHeight = Math.max(1, Math.min(safeH, Math.round(safeFrameH * pxPerUnitY)));
  const originX = Math.max(0, Math.min(safeW - cropWidth, Math.round(cropLeftScaled * pxPerUnitX)));
  const originY = Math.max(0, Math.min(safeH - cropHeight, Math.round(cropTopScaled * pxPerUnitY)));

  return { originX, originY, width: cropWidth, height: cropHeight };
}
