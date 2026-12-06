import type { TicketStyleId } from '@/types/ticket';

export interface TicketGeometry {
  path: string;
  innerBorderPath?: string;
  width: number;
  height: number;
  notchY: number;
  notchRadius: number;
  safeWidth: number;
  safeHeight: number;
  clampedNotchY: number;
  clampedNotchRadius: number;
}

export interface BarcodeBar {
  x: number;
  width: number;
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function fmt(n: number): number {
  return Number(n.toFixed(2));
}

function distributeScallops(
  start: number,
  end: number,
  radius: number,
  pitchMultiplier: number,
  minCount: number,
): Array<{ start: number; end: number }> {
  const span = end - start;
  const diameter = radius * 2;
  if (span < diameter * 1.4 || radius <= 0) {
    return [];
  }

  const targetPitch = diameter * pitchMultiplier;
  const rawCount = Math.floor((span - radius * 1.2) / targetPitch);
  const maxFitting = Math.max(0, Math.floor((span - radius * 0.6) / (diameter * 1.15)));
  const count = Math.min(maxFitting, Math.max(minCount, rawCount));
  if (count <= 0) {
    return [];
  }

  const totalCutout = count * diameter;
  const land = (span - totalCutout) / (count + 1);
  if (land <= 0) {
    return [];
  }

  const scallops: Array<{ start: number; end: number }> = [];
  let cursor = start + land;
  for (let i = 0; i < count; i += 1) {
    scallops.push({ start: cursor, end: cursor + diameter });
    cursor += diameter + land;
  }
  return scallops;
}

function buildCinemaInnerBorderPath(
  left: number,
  right: number,
  top: number,
  bottom: number,
  outerCornerR: number,
  notchY: number,
  notchRadius: number,
): string {
  const innerW = right - left;
  const innerH = bottom - top;
  const pad = Math.min(7, Math.max(4.5, innerW * 0.022));
  const il = left + pad;
  const ir = right - pad;
  const it = top + pad;
  const ib = bottom - pad;

  if (ir - il < 24 || ib - it < 36) {
    return '';
  }

  const icr = Math.min(
    Math.max(5.5, outerCornerR - pad * 0.4),
    (ir - il) / 6,
    (ib - it) / 8,
  );

  // Concentric clearance arc around the side tear notches so the inner rule never crosses the cutout
  const notchRingR = notchRadius + 3;
  const hasNotchHug = notchRingR > pad + 0.5;
  const dy = hasNotchHug ? Math.sqrt(notchRingR * notchRingR - pad * pad) : 0;
  const canHugNotch =
    hasNotchHug &&
    notchY - dy > it + icr + 3 &&
    notchY + dy < ib - icr - 3;

  const cmds: string[] = [];
  cmds.push(`M ${fmt(il + icr)} ${fmt(it)}`);
  cmds.push(`L ${fmt(ir - icr)} ${fmt(it)}`);
  cmds.push(`A ${fmt(icr)} ${fmt(icr)} 0 0 0 ${fmt(ir)} ${fmt(it + icr)}`);

  if (canHugNotch) {
    cmds.push(`L ${fmt(ir)} ${fmt(notchY - dy)}`);
    cmds.push(`A ${fmt(notchRingR)} ${fmt(notchRingR)} 0 0 0 ${fmt(ir)} ${fmt(notchY + dy)}`);
  }
  cmds.push(`L ${fmt(ir)} ${fmt(ib - icr)}`);
  cmds.push(`A ${fmt(icr)} ${fmt(icr)} 0 0 0 ${fmt(ir - icr)} ${fmt(ib)}`);

  cmds.push(`L ${fmt(il + icr)} ${fmt(ib)}`);
  cmds.push(`A ${fmt(icr)} ${fmt(icr)} 0 0 0 ${fmt(il)} ${fmt(ib - icr)}`);

  if (canHugNotch) {
    cmds.push(`L ${fmt(il)} ${fmt(notchY + dy)}`);
    cmds.push(`A ${fmt(notchRingR)} ${fmt(notchRingR)} 0 0 0 ${fmt(il)} ${fmt(notchY - dy)}`);
  }
  cmds.push(`L ${fmt(il)} ${fmt(it + icr)}`);
  cmds.push(`A ${fmt(icr)} ${fmt(icr)} 0 0 0 ${fmt(il + icr)} ${fmt(it)}`);
  cmds.push('Z');

  return cmds.join(' ');
}

/**
 * Builds a single closed SVG path for the ticket stub with transparent exterior
 * cutouts matching the chosen ticket silhouette, plus clamped notch coordinates
 * so the dashed perforation line always aligns with the side tear notches.
 * Traces clockwise; all inward cutouts use sweep-flag = 0 (CCW).
 */
export function buildTicketGeometry(
  width: number,
  height: number,
  notchY: number,
  scallopRadius: number,
  notchRadius: number,
  ticketStyle: TicketStyleId = 'scalloped',
): TicketGeometry {
  const safeW = Math.max(60, finiteOr(width, 300));
  const safeH = Math.max(80, finiteOr(height, 400));
  const inset = 0.5;
  const left = inset;
  const right = Math.max(left + 20, safeW - inset);
  const top = inset;
  const bottom = Math.max(top + 40, safeH - inset);
  const innerW = right - left;
  const innerH = bottom - top;

  const rawScallopR = Math.max(2, finiteOr(scallopRadius, 6.8));
  const r = Math.min(rawScallopR, innerW / 12, innerH / 10);
  const rawNotchR = Math.max(3, finiteOr(notchRadius, 10.5));

  if (ticketStyle === 'cinema') {
    const cr = Math.min(Math.max(10, innerW * 0.055), 18, innerW / 8, innerH / 10);
    const maxPossibleNr = Math.max(3, (innerH - cr * 2 - 12) / 2);
    const nr = Math.min(rawNotchR, maxPossibleNr);
    const minNotchY = top + cr + nr + 6;
    const maxNotchY = Math.max(minNotchY, bottom - cr - nr - 6);
    const safeNotchY = Math.max(minNotchY, Math.min(maxNotchY, finiteOr(notchY, safeH * 0.75)));

    const cmds: string[] = [];
    cmds.push(`M ${fmt(left + cr)} ${fmt(top)}`);
    cmds.push(`L ${fmt(right - cr)} ${fmt(top)}`);
    cmds.push(`A ${fmt(cr)} ${fmt(cr)} 0 0 0 ${fmt(right)} ${fmt(top + cr)}`);

    cmds.push(`L ${fmt(right)} ${fmt(safeNotchY - nr)}`);
    cmds.push(`A ${fmt(nr)} ${fmt(nr)} 0 0 0 ${fmt(right)} ${fmt(safeNotchY + nr)}`);
    cmds.push(`L ${fmt(right)} ${fmt(bottom - cr)}`);
    cmds.push(`A ${fmt(cr)} ${fmt(cr)} 0 0 0 ${fmt(right - cr)} ${fmt(bottom)}`);

    cmds.push(`L ${fmt(left + cr)} ${fmt(bottom)}`);
    cmds.push(`A ${fmt(cr)} ${fmt(cr)} 0 0 0 ${fmt(left)} ${fmt(bottom - cr)}`);

    cmds.push(`L ${fmt(left)} ${fmt(safeNotchY + nr)}`);
    cmds.push(`A ${fmt(nr)} ${fmt(nr)} 0 0 0 ${fmt(left)} ${fmt(safeNotchY - nr)}`);
    cmds.push(`L ${fmt(left)} ${fmt(top + cr)}`);
    cmds.push(`A ${fmt(cr)} ${fmt(cr)} 0 0 0 ${fmt(left + cr)} ${fmt(top)}`);
    cmds.push('Z');

    const innerBorderPath = buildCinemaInnerBorderPath(
      left,
      right,
      top,
      bottom,
      cr,
      safeNotchY,
      nr,
    );

    return {
      path: cmds.join(' '),
      innerBorderPath: innerBorderPath || undefined,
      width: safeW,
      height: safeH,
      notchY: safeNotchY,
      notchRadius: nr,
      safeWidth: safeW,
      safeHeight: safeH,
      clampedNotchY: safeNotchY,
      clampedNotchRadius: nr,
    };
  }

  if (ticketStyle === 'boarding' || ticketStyle === 'minimal') {
    const isMinimal = ticketStyle === 'minimal';
    const targetCornerR = isMinimal ? 4 : 14;
    const cr = Math.min(targetCornerR, innerW / 10, innerH / 10);
    const desiredNr = isMinimal ? Math.max(4, Math.min(rawNotchR * 0.65, 7)) : rawNotchR;
    const maxPossibleNr = Math.max(3, (innerH - cr * 2 - 10) / 2);
    const nr = Math.min(desiredNr, maxPossibleNr);
    const minNotchY = top + cr + nr + 5;
    const maxNotchY = Math.max(minNotchY, bottom - cr - nr - 5);
    const safeNotchY = Math.max(minNotchY, Math.min(maxNotchY, finiteOr(notchY, safeH * 0.75)));

    const cmds: string[] = [];
    cmds.push(`M ${fmt(left + cr)} ${fmt(top)}`);
    cmds.push(`L ${fmt(right - cr)} ${fmt(top)}`);
    cmds.push(`A ${fmt(cr)} ${fmt(cr)} 0 0 1 ${fmt(right)} ${fmt(top + cr)}`);

    cmds.push(`L ${fmt(right)} ${fmt(safeNotchY - nr)}`);
    cmds.push(`A ${fmt(nr)} ${fmt(nr)} 0 0 0 ${fmt(right)} ${fmt(safeNotchY + nr)}`);
    cmds.push(`L ${fmt(right)} ${fmt(bottom - cr)}`);
    cmds.push(`A ${fmt(cr)} ${fmt(cr)} 0 0 1 ${fmt(right - cr)} ${fmt(bottom)}`);

    cmds.push(`L ${fmt(left + cr)} ${fmt(bottom)}`);
    cmds.push(`A ${fmt(cr)} ${fmt(cr)} 0 0 1 ${fmt(left)} ${fmt(bottom - cr)}`);

    cmds.push(`L ${fmt(left)} ${fmt(safeNotchY + nr)}`);
    cmds.push(`A ${fmt(nr)} ${fmt(nr)} 0 0 0 ${fmt(left)} ${fmt(safeNotchY - nr)}`);
    cmds.push(`L ${fmt(left)} ${fmt(top + cr)}`);
    cmds.push(`A ${fmt(cr)} ${fmt(cr)} 0 0 1 ${fmt(left + cr)} ${fmt(top)}`);
    cmds.push('Z');

    return {
      path: cmds.join(' '),
      width: safeW,
      height: safeH,
      notchY: safeNotchY,
      notchRadius: nr,
      safeWidth: safeW,
      safeHeight: safeH,
      clampedNotchY: safeNotchY,
      clampedNotchRadius: nr,
    };
  }

  if (ticketStyle === 'postage') {
    const pr = Math.min(Math.max(2, rawScallopR * 0.8), innerW / 14, innerH / 14);
    const maxPossibleNr = Math.max(3, (innerH - pr * 2 - 10) / 2);
    const nr = Math.min(Math.max(5, rawNotchR * 0.78), maxPossibleNr);
    const minNotchY = top + pr * 2 + nr + 6;
    const maxNotchY = Math.max(minNotchY, bottom - pr * 2 - nr - 6);
    const safeNotchY = Math.max(minNotchY, Math.min(maxNotchY, finiteOr(notchY, safeH * 0.75)));

    const horizScallops = distributeScallops(left + pr, right - pr, pr, 1.65, 5);
    const notchClear = nr + pr * 0.85;
    const upperSideScallops = distributeScallops(
      top + pr * 1.4,
      safeNotchY - notchClear,
      pr,
      1.7,
      2,
    );
    const lowerSideScallops = distributeScallops(
      safeNotchY + notchClear,
      bottom - pr * 1.4,
      pr,
      1.7,
      1,
    );

    const cmds: string[] = [];
    cmds.push(`M ${fmt(left)} ${fmt(top)}`);

    // Top edge (left -> right)
    for (let i = 0; i < horizScallops.length; i += 1) {
      const s = horizScallops[i];
      cmds.push(`L ${fmt(s.start)} ${fmt(top)}`);
      cmds.push(`A ${fmt(pr)} ${fmt(pr)} 0 0 0 ${fmt(s.end)} ${fmt(top)}`);
    }
    cmds.push(`L ${fmt(right)} ${fmt(top)}`);

    // Right edge upper stamp scallops -> tear notch -> lower stamp scallops
    for (let i = 0; i < upperSideScallops.length; i += 1) {
      const s = upperSideScallops[i];
      cmds.push(`L ${fmt(right)} ${fmt(s.start)}`);
      cmds.push(`A ${fmt(pr)} ${fmt(pr)} 0 0 0 ${fmt(right)} ${fmt(s.end)}`);
    }
    cmds.push(`L ${fmt(right)} ${fmt(safeNotchY - nr)}`);
    cmds.push(`A ${fmt(nr)} ${fmt(nr)} 0 0 0 ${fmt(right)} ${fmt(safeNotchY + nr)}`);
    for (let i = 0; i < lowerSideScallops.length; i += 1) {
      const s = lowerSideScallops[i];
      cmds.push(`L ${fmt(right)} ${fmt(s.start)}`);
      cmds.push(`A ${fmt(pr)} ${fmt(pr)} 0 0 0 ${fmt(right)} ${fmt(s.end)}`);
    }
    cmds.push(`L ${fmt(right)} ${fmt(bottom)}`);

    // Bottom edge (right -> left)
    for (let i = horizScallops.length - 1; i >= 0; i -= 1) {
      const s = horizScallops[i];
      cmds.push(`L ${fmt(s.end)} ${fmt(bottom)}`);
      cmds.push(`A ${fmt(pr)} ${fmt(pr)} 0 0 0 ${fmt(s.start)} ${fmt(bottom)}`);
    }
    cmds.push(`L ${fmt(left)} ${fmt(bottom)}`);

    // Left edge lower stamp scallops -> tear notch -> upper stamp scallops
    for (let i = lowerSideScallops.length - 1; i >= 0; i -= 1) {
      const s = lowerSideScallops[i];
      cmds.push(`L ${fmt(left)} ${fmt(s.end)}`);
      cmds.push(`A ${fmt(pr)} ${fmt(pr)} 0 0 0 ${fmt(left)} ${fmt(s.start)}`);
    }
    cmds.push(`L ${fmt(left)} ${fmt(safeNotchY + nr)}`);
    cmds.push(`A ${fmt(nr)} ${fmt(nr)} 0 0 0 ${fmt(left)} ${fmt(safeNotchY - nr)}`);
    for (let i = upperSideScallops.length - 1; i >= 0; i -= 1) {
      const s = upperSideScallops[i];
      cmds.push(`L ${fmt(left)} ${fmt(s.end)}`);
      cmds.push(`A ${fmt(pr)} ${fmt(pr)} 0 0 0 ${fmt(left)} ${fmt(s.start)}`);
    }
    cmds.push(`L ${fmt(left)} ${fmt(top)}`);
    cmds.push('Z');

    return {
      path: cmds.join(' '),
      width: safeW,
      height: safeH,
      notchY: safeNotchY,
      notchRadius: nr,
      safeWidth: safeW,
      safeHeight: safeH,
      clampedNotchY: safeNotchY,
      clampedNotchRadius: nr,
    };
  }

  // Default: 'scalloped' (classic wavy top & bottom edges + left/right tear notches)
  const diameter = r * 2;
  const targetPitch = diameter * 1.65;
  const count = Math.max(5, Math.floor((innerW - r * 1.2) / targetPitch));
  const totalCutoutWidth = count * diameter;
  const landCount = count + 1;
  const land = (innerW - totalCutoutWidth) / landCount;

  const scallops: Array<{ startX: number; endX: number }> = [];
  let cursor = left + land;
  for (let i = 0; i < count; i += 1) {
    scallops.push({ startX: cursor, endX: cursor + diameter });
    cursor += diameter + land;
  }

  const maxPossibleNr = Math.max(3, (innerH - r * 2 - 8) / 2);
  const nr = Math.min(rawNotchR, maxPossibleNr);
  const minNotchY = top + r + nr + 4;
  const maxNotchY = Math.max(minNotchY, bottom - r - nr - 4);
  const safeNotchY = Math.max(minNotchY, Math.min(maxNotchY, finiteOr(notchY, safeH * 0.75)));

  const cmds: string[] = [];

  cmds.push(`M ${fmt(left)} ${fmt(top)}`);

  // Top edge (left -> right): inward semicircular scallops dipping down
  for (let i = 0; i < scallops.length; i += 1) {
    const s = scallops[i];
    cmds.push(`L ${fmt(s.startX)} ${fmt(top)}`);
    cmds.push(`A ${fmt(r)} ${fmt(r)} 0 0 0 ${fmt(s.endX)} ${fmt(top)}`);
  }
  cmds.push(`L ${fmt(right)} ${fmt(top)}`);

  // Right edge (top -> bottom) with inward semicircular tear notch
  cmds.push(`L ${fmt(right)} ${fmt(safeNotchY - nr)}`);
  cmds.push(`A ${fmt(nr)} ${fmt(nr)} 0 0 0 ${fmt(right)} ${fmt(safeNotchY + nr)}`);
  cmds.push(`L ${fmt(right)} ${fmt(bottom)}`);

  // Bottom edge (right -> left): inward semicircular scallops dipping up
  for (let i = scallops.length - 1; i >= 0; i -= 1) {
    const s = scallops[i];
    cmds.push(`L ${fmt(s.endX)} ${fmt(bottom)}`);
    cmds.push(`A ${fmt(r)} ${fmt(r)} 0 0 0 ${fmt(s.startX)} ${fmt(bottom)}`);
  }
  cmds.push(`L ${fmt(left)} ${fmt(bottom)}`);

  // Left edge (bottom -> top) with inward semicircular tear notch
  cmds.push(`L ${fmt(left)} ${fmt(safeNotchY + nr)}`);
  cmds.push(`A ${fmt(nr)} ${fmt(nr)} 0 0 0 ${fmt(left)} ${fmt(safeNotchY - nr)}`);
  cmds.push(`L ${fmt(left)} ${fmt(top)}`);
  cmds.push('Z');

  return {
    path: cmds.join(' '),
    width: safeW,
    height: safeH,
    notchY: safeNotchY,
    notchRadius: nr,
    safeWidth: safeW,
    safeHeight: safeH,
    clampedNotchY: safeNotchY,
    clampedNotchRadius: nr,
  };
}

/**
 * Builds a crisp miniature SVG ticket outline for the 2-column gallery grid and
 * style picker thumbnails, honoring each TicketStyleId silhouette.
 */
export function buildMiniTicketPath(
  width: number,
  height: number,
  scallopRadius: number,
  style: TicketStyleId = 'scalloped',
): string {
  const safeW = Math.max(36, finiteOr(width, 160));
  const safeH = Math.max(40, finiteOr(height, 240));
  const inset = 0.5;
  const left = inset;
  const right = Math.max(left + 16, safeW - inset);
  const top = inset;
  const bottom = Math.max(top + 24, safeH - inset);
  const innerW = right - left;
  const innerH = bottom - top;

  const rawR = Math.max(1.5, finiteOr(scallopRadius, 4.4));

  if (style === 'cinema') {
    const cr = Math.min(Math.max(4.5, innerW * 0.08), 11, innerW / 6, innerH / 7);
    const nr = Math.min(Math.max(2.6, innerW * 0.036), 5.5, (innerH - cr * 2 - 8) / 2);
    const notchY = top + innerH * 0.72;

    const cmds: string[] = [
      `M ${fmt(left + cr)} ${fmt(top)}`,
      `L ${fmt(right - cr)} ${fmt(top)}`,
      `A ${fmt(cr)} ${fmt(cr)} 0 0 0 ${fmt(right)} ${fmt(top + cr)}`,
      `L ${fmt(right)} ${fmt(notchY - nr)}`,
      `A ${fmt(nr)} ${fmt(nr)} 0 0 0 ${fmt(right)} ${fmt(notchY + nr)}`,
      `L ${fmt(right)} ${fmt(bottom - cr)}`,
      `A ${fmt(cr)} ${fmt(cr)} 0 0 0 ${fmt(right - cr)} ${fmt(bottom)}`,
      `L ${fmt(left + cr)} ${fmt(bottom)}`,
      `A ${fmt(cr)} ${fmt(cr)} 0 0 0 ${fmt(left)} ${fmt(bottom - cr)}`,
      `L ${fmt(left)} ${fmt(notchY + nr)}`,
      `A ${fmt(nr)} ${fmt(nr)} 0 0 0 ${fmt(left)} ${fmt(notchY - nr)}`,
      `L ${fmt(left)} ${fmt(top + cr)}`,
      `A ${fmt(cr)} ${fmt(cr)} 0 0 0 ${fmt(left + cr)} ${fmt(top)}`,
      'Z',
    ];
    return cmds.join(' ');
  }

  if (style === 'boarding' || style === 'minimal') {
    const isMinimal = style === 'minimal';
    const cr = Math.min(isMinimal ? 3 : Math.max(6, innerW * 0.075), isMinimal ? 3 : 12, innerW / 6, innerH / 7);
    const nr = Math.min(
      isMinimal ? Math.max(2, innerW * 0.025) : Math.max(3, innerW * 0.04),
      isMinimal ? 4 : 6.5,
      (innerH - cr * 2 - 8) / 2,
    );
    const notchY = top + innerH * 0.72;

    const cmds: string[] = [
      `M ${fmt(left + cr)} ${fmt(top)}`,
      `L ${fmt(right - cr)} ${fmt(top)}`,
      `A ${fmt(cr)} ${fmt(cr)} 0 0 1 ${fmt(right)} ${fmt(top + cr)}`,
      `L ${fmt(right)} ${fmt(notchY - nr)}`,
      `A ${fmt(nr)} ${fmt(nr)} 0 0 0 ${fmt(right)} ${fmt(notchY + nr)}`,
      `L ${fmt(right)} ${fmt(bottom - cr)}`,
      `A ${fmt(cr)} ${fmt(cr)} 0 0 1 ${fmt(right - cr)} ${fmt(bottom)}`,
      `L ${fmt(left + cr)} ${fmt(bottom)}`,
      `A ${fmt(cr)} ${fmt(cr)} 0 0 1 ${fmt(left)} ${fmt(bottom - cr)}`,
      `L ${fmt(left)} ${fmt(notchY + nr)}`,
      `A ${fmt(nr)} ${fmt(nr)} 0 0 0 ${fmt(left)} ${fmt(notchY - nr)}`,
      `L ${fmt(left)} ${fmt(top + cr)}`,
      `A ${fmt(cr)} ${fmt(cr)} 0 0 1 ${fmt(left + cr)} ${fmt(top)}`,
      'Z',
    ];
    return cmds.join(' ');
  }

  if (style === 'postage') {
    const pr = Math.min(Math.max(1.6, rawR * 0.78), innerW / 11, innerH / 12);
    const horizScallops = distributeScallops(left + pr * 0.9, right - pr * 0.9, pr, 1.65, 3);
    const vertScallops = distributeScallops(top + pr * 0.9, bottom - pr * 0.9, pr, 1.7, 4);

    const cmds: string[] = [`M ${fmt(left)} ${fmt(top)}`];

    for (let i = 0; i < horizScallops.length; i += 1) {
      const s = horizScallops[i];
      cmds.push(`L ${fmt(s.start)} ${fmt(top)}`);
      cmds.push(`A ${fmt(pr)} ${fmt(pr)} 0 0 0 ${fmt(s.end)} ${fmt(top)}`);
    }
    cmds.push(`L ${fmt(right)} ${fmt(top)}`);

    for (let i = 0; i < vertScallops.length; i += 1) {
      const s = vertScallops[i];
      cmds.push(`L ${fmt(right)} ${fmt(s.start)}`);
      cmds.push(`A ${fmt(pr)} ${fmt(pr)} 0 0 0 ${fmt(right)} ${fmt(s.end)}`);
    }
    cmds.push(`L ${fmt(right)} ${fmt(bottom)}`);

    for (let i = horizScallops.length - 1; i >= 0; i -= 1) {
      const s = horizScallops[i];
      cmds.push(`L ${fmt(s.end)} ${fmt(bottom)}`);
      cmds.push(`A ${fmt(pr)} ${fmt(pr)} 0 0 0 ${fmt(s.start)} ${fmt(bottom)}`);
    }
    cmds.push(`L ${fmt(left)} ${fmt(bottom)}`);

    for (let i = vertScallops.length - 1; i >= 0; i -= 1) {
      const s = vertScallops[i];
      cmds.push(`L ${fmt(left)} ${fmt(s.end)}`);
      cmds.push(`A ${fmt(pr)} ${fmt(pr)} 0 0 0 ${fmt(left)} ${fmt(s.start)}`);
    }
    cmds.push(`L ${fmt(left)} ${fmt(top)}`);
    cmds.push('Z');

    return cmds.join(' ');
  }

  // Default: 'scalloped'
  const r = Math.min(rawR, innerW / 10, innerH / 6);
  const diameter = r * 2;
  const targetPitch = diameter * 1.7;
  const count = Math.max(4, Math.floor((innerW - r) / targetPitch));
  const totalCutoutWidth = count * diameter;
  const land = (innerW - totalCutoutWidth) / (count + 1);

  const scallops: Array<{ startX: number; endX: number }> = [];
  let cursor = left + land;
  for (let i = 0; i < count; i += 1) {
    scallops.push({ startX: cursor, endX: cursor + diameter });
    cursor += diameter + land;
  }

  const cmds: string[] = [];
  cmds.push(`M ${fmt(left)} ${fmt(top)}`);

  // Top edge (left -> right): inward scallops dipping down
  for (let i = 0; i < scallops.length; i += 1) {
    const s = scallops[i];
    cmds.push(`L ${fmt(s.startX)} ${fmt(top)}`);
    cmds.push(`A ${fmt(r)} ${fmt(r)} 0 0 0 ${fmt(s.endX)} ${fmt(top)}`);
  }
  cmds.push(`L ${fmt(right)} ${fmt(top)}`);
  cmds.push(`L ${fmt(right)} ${fmt(bottom)}`);

  // Bottom edge (right -> left): inward scallops dipping up
  for (let i = scallops.length - 1; i >= 0; i -= 1) {
    const s = scallops[i];
    cmds.push(`L ${fmt(s.endX)} ${fmt(bottom)}`);
    cmds.push(`A ${fmt(r)} ${fmt(r)} 0 0 0 ${fmt(s.startX)} ${fmt(bottom)}`);
  }
  cmds.push(`L ${fmt(left)} ${fmt(bottom)}`);
  cmds.push('Z');

  return cmds.join(' ');
}

/**
 * Backwards-compatible helper for miniature scalloped outlines.
 */
export function buildMiniScallopPath(
  width: number,
  height: number,
  scallopRadius: number,
): string {
  return buildMiniTicketPath(width, height, scallopRadius, 'scalloped');
}

/**
 * Pure deterministic barcode bar generator for vector SVG ticket footers.
 * Produces variable-width bars (1x, 2x, 3x unit thickness) framed by classic
 * start/end guard bars fitting cleanly within [0, totalWidth].
 */
export function buildBarcodeBars(seed: string, totalWidth: number): BarcodeBar[] {
  const safeW = finiteOr(totalWidth, 0);
  if (safeW <= 8) {
    return [];
  }

  // Deterministic FNV-1a 32-bit hash
  const normalizedSeed = seed && seed.trim().length > 0 ? seed.trim() : 'MEMORY-TICKET';
  let state = 2166136261 >>> 0;
  for (let i = 0; i < normalizedSeed.length; i += 1) {
    state ^= normalizedSeed.charCodeAt(i);
    state = Math.imul(state, 16777619) >>> 0;
  }
  if (state === 0) {
    state = 0x9e3779b9;
  }

  const nextUint = () => {
    // xorshift32
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state = state >>> 0;
    return state;
  };

  // Base module unit width scales subtly with available width
  const unit = Math.max(1.15, Math.min(2.2, safeW / 96));
  const endGuardWidth = unit * 5; // bar(1) + gap(1) + bar(2) + gap(1)
  const bars: BarcodeBar[] = [];

  // Start guard bars: thin, wide
  let x = 0;
  bars.push({ x: fmt(x), width: fmt(unit * 1.4) });
  x += unit * 2.4;
  bars.push({ x: fmt(x), width: fmt(unit) });
  x += unit * 2.2;

  const bodyLimit = safeW - endGuardWidth - unit;
  const barMultipliers = [1, 1, 1.5, 2, 2.6, 1, 1.8, 3];
  const gapMultipliers = [1, 1.3, 1.8, 1, 2.2, 1.2];

  while (x < bodyLimit) {
    const r1 = nextUint();
    const r2 = nextUint();
    const w = unit * barMultipliers[r1 % barMultipliers.length];
    const gap = unit * gapMultipliers[r2 % gapMultipliers.length];

    if (x + w > bodyLimit) {
      break;
    }

    bars.push({ x: fmt(x), width: fmt(w) });
    x += w + gap;
  }

  // End guard bars anchored cleanly near right edge
  const endBar1W = fmt(unit);
  const endBar2W = fmt(unit * 1.4);
  const endBar1X = Math.max(fmt(x), fmt(safeW - unit * 4.4));
  if (endBar1X + endBar1W <= safeW + 0.001) {
    bars.push({ x: endBar1X, width: endBar1W });
  }
  const endBar2X = Math.max(0, fmt(safeW - endBar2W));
  if (endBar2X > endBar1X + unit * 1.5 && endBar2X + endBar2W <= safeW + 0.001) {
    bars.push({ x: endBar2X, width: endBar2W });
  }

  return bars;
}
