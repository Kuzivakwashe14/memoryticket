import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_SETTINGS,
  countUniquePlaces,
  filterTicketsInMemory,
  generateTicketId,
  isAppAccentId,
  isPaperThemeId,
  isPhotoFrameId,
  isPhotoTintId,
  isThemePreference,
  isTicketCategoryId,
  isTicketFontId,
  isTicketFooterStyleId,
  isTicketStyleId,
  normalizeRating,
  pickThrowbackTicket,
} from '@/db/ticketQueries';
import type { Ticket } from '@/types/ticket';

function makeTicket(overrides: Partial<Ticket>): Ticket {
  return {
    id: overrides.id ?? 't1',
    title: overrides.title ?? 'Memory',
    locationName: overrides.locationName ?? null,
    latitude: overrides.latitude ?? null,
    longitude: overrides.longitude ?? null,
    memoryDate: overrides.memoryDate ?? '2025-05-08',
    quote: overrides.quote ?? null,
    photoFilename: overrides.photoFilename ?? 'photo.jpg',
    paperTheme: overrides.paperTheme ?? 'classic_white',
    category: overrides.category ?? 'everyday',
    ticketStyle: overrides.ticketStyle ?? 'scalloped',
    fontStyle: overrides.fontStyle ?? 'classic',
    photoFrame: overrides.photoFrame ?? 'sharp',
    photoTint: overrides.photoTint ?? 'original',
    footerStyle: overrides.footerStyle ?? 'stamp',
    rating: overrides.rating ?? null,
    subtitle: overrides.subtitle ?? null,
    createdAt: overrides.createdAt ?? '2025-05-08T10:00:00.000Z',
    updatedAt: overrides.updatedAt ?? '2025-05-08T10:00:00.000Z',
  };
}

describe('ticket queries, filtering & throwback selection', () => {
  const sampleTickets: Ticket[] = [
    makeTicket({
      id: 'a',
      title: 'Ghibli Park',
      locationName: 'Nagakute',
      latitude: 35.1709,
      longitude: 137.0886,
      memoryDate: '2025-05-08',
      quote: "howl's moving castle!",
      category: 'travel',
      ticketStyle: 'cinema',
      fontStyle: 'editorial',
      rating: 5,
      subtitle: 'ADMIT ONE',
      createdAt: '2025-05-08T10:00:00.000Z',
    }),
    makeTicket({
      id: 'b',
      title: 'Jazz at Blue Note',
      locationName: 'Tokyo',
      memoryDate: '2024-05-08',
      quote: 'encore midnight set',
      category: 'concert',
      rating: 4,
      subtitle: 'SEAT 4B',
      createdAt: '2024-05-08T22:00:00.000Z',
    }),
    makeTicket({
      id: 'c',
      title: 'Morning Espresso',
      locationName: '  tokyo  ',
      memoryDate: '2025-05-08',
      quote: '   ', // whitespace-only quote should NOT satisfy withQuoteOnly
      category: 'food',
      rating: null,
      createdAt: '2025-05-08T08:00:00.000Z',
    }),
    makeTicket({
      id: 'd',
      title: 'Trail Ridge',
      latitude: 40.44,
      longitude: -105.75,
      memoryDate: '2023-07-04',
      category: 'nature',
      rating: 0 as unknown as number, // invalid 0 rating must be ignored by ratedOnly
      subtitle: 'SUMMIT PASS',
      createdAt: '2023-07-04T15:00:00.000Z',
    }),
  ];

  it('sorts newest and oldest consistently including createdAt tie-breaker', () => {
    const newest = filterTicketsInMemory(sampleTickets, { sort: 'newest' });
    assert.deepEqual(
      newest.map((t) => t.id),
      ['a', 'c', 'b', 'd'],
    );

    const oldest = filterTicketsInMemory(sampleTickets, { sort: 'oldest' });
    assert.deepEqual(
      oldest.map((t) => t.id),
      ['d', 'b', 'c', 'a'],
    );
  });

  it('filters by query across title, location, quote, subtitle, category label, and date formats', () => {
    assert.deepEqual(
      filterTicketsInMemory(sampleTickets, { query: 'CASTLE' }).map((t) => t.id),
      ['a'],
    );
    assert.deepEqual(
      filterTicketsInMemory(sampleTickets, { query: 'seat 4b' }).map((t) => t.id),
      ['b'],
    );
    assert.deepEqual(
      filterTicketsInMemory(sampleTickets, { query: 'ADMIT ONE' }).map((t) => t.id),
      ['a'],
    );
    // 'Music' is the label for 'concert'
    assert.deepEqual(
      filterTicketsInMemory(sampleTickets, { query: 'music' }).map((t) => t.id),
      ['b'],
    );
    assert.deepEqual(
      filterTicketsInMemory(sampleTickets, { query: '2023.07.04' }).map((t) => t.id),
      ['d'],
    );
    assert.deepEqual(
      filterTicketsInMemory(sampleTickets, { query: '2024-05-08' }).map((t) => t.id),
      ['b'],
    );
  });

  it('filters by year, category, withQuoteOnly, and ratedOnly', () => {
    assert.deepEqual(
      filterTicketsInMemory(sampleTickets, { year: '2025' }).map((t) => t.id),
      ['a', 'c'],
    );
    assert.deepEqual(
      filterTicketsInMemory(sampleTickets, { category: 'nature' }).map((t) => t.id),
      ['d'],
    );
    assert.deepEqual(
      filterTicketsInMemory(sampleTickets, { withQuoteOnly: true }).map((t) => t.id),
      ['a', 'b'],
    );
    assert.deepEqual(
      filterTicketsInMemory(sampleTickets, { ratedOnly: true }).map((t) => t.id),
      ['a', 'b'],
    );
    assert.deepEqual(
      filterTicketsInMemory(sampleTickets, {
        year: '2025',
        withQuoteOnly: true,
        ratedOnly: true,
        query: 'nagakute',
      }).map((t) => t.id),
      ['a'],
    );
  });

  it('counts unique trimmed case-insensitive places while ignoring empty locations', () => {
    assert.equal(countUniquePlaces([]), 0);
    // 'Nagakute' + 'Tokyo' / '  tokyo  ' = 2 unique places ('d' has null location)
    assert.equal(countUniquePlaces(sampleTickets), 2);
    assert.equal(
      countUniquePlaces([
        makeTicket({ id: 'p1', locationName: '   ' }),
        makeTicket({ id: 'p2', locationName: null }),
      ]),
      0,
    );
  });

  it('prioritizes On This Day (earlier year) and respects excludeId', () => {
    assert.equal(pickThrowbackTicket([], '2025-05-08'), null);

    // On 2025-05-08, ticket 'b' (2024-05-08) is an earlier-year On This Day match;
    // 'a' and 'c' are same-year (2025) so they are excluded from on_this_day.
    const onThisDay = pickThrowbackTicket(sampleTickets, '2025-05-08');
    assert.equal(onThisDay?.reason, 'on_this_day');
    assert.equal(onThisDay?.ticket.id, 'b');

    // Excluding 'b' falls back to random throwback among remaining tickets
    const shuffled = pickThrowbackTicket(sampleTickets, '2025-05-08', 'b');
    assert.equal(shuffled?.reason, 'throwback');
    assert.notEqual(shuffled?.ticket.id, 'b');

    // Single ticket still returns itself even when excluded
    const sole = pickThrowbackTicket([sampleTickets[0]], '2026-05-08', 'a');
    assert.equal(sole?.ticket.id, 'a');
  });

  it('validates v1.1 theme/customization guards, normalizeRating, defaults, and IDs', () => {
    assert.equal(isPaperThemeId('midnight'), true);
    assert.equal(isPaperThemeId('unknown'), false);
    assert.equal(isTicketCategoryId('concert'), true);
    assert.equal(isTicketCategoryId('invalid'), false);

    assert.equal(isThemePreference('dark'), true);
    assert.equal(isThemePreference('amoled'), true);
    assert.equal(isThemePreference('light'), true);
    assert.equal(isThemePreference('system'), true);
    assert.equal(isThemePreference('auto'), false);

    for (const style of ['scalloped', 'cinema', 'boarding', 'postage', 'minimal']) {
      assert.equal(isTicketStyleId(style), true);
    }
    assert.equal(isTicketStyleId('zigzag'), false);

    for (const font of ['classic', 'editorial', 'typewriter', 'handwritten', 'modern']) {
      assert.equal(isTicketFontId(font), true);
    }
    assert.equal(isTicketFontId('comic'), false);

    for (const frame of ['sharp', 'rounded', 'film', 'mat']) {
      assert.equal(isPhotoFrameId(frame), true);
    }
    assert.equal(isPhotoFrameId('circle'), false);

    for (const tint of ['original', 'warm_film', 'cool_fade', 'golden_hour', 'soft_vignette']) {
      assert.equal(isPhotoTintId(tint), true);
    }
    assert.equal(isPhotoTintId('sepia'), false);

    for (const footer of ['stamp', 'barcode', 'minimal']) {
      assert.equal(isTicketFooterStyleId(footer), true);
    }
    assert.equal(isTicketFooterStyleId('qr'), false);

    for (const accent of ['violet', 'rose', 'amber', 'emerald', 'ocean', 'coral', 'mono']) {
      assert.equal(isAppAccentId(accent), true);
    }
    assert.equal(isAppAccentId('neon'), false);

    assert.equal(normalizeRating(1), 1);
    assert.equal(normalizeRating(5), 5);
    assert.equal(normalizeRating(0), null);
    assert.equal(normalizeRating(6), null);
    assert.equal(normalizeRating(-2), null);
    assert.equal(normalizeRating(3.5), null);
    assert.equal(normalizeRating(Number.NaN), null);
    assert.equal(normalizeRating('5'), null);
    assert.equal(normalizeRating(null), null);
    assert.equal(normalizeRating(undefined), null);

    assert.deepEqual(DEFAULT_SETTINGS, {
      themePreference: 'dark',
      accentColor: 'mono',
      defaultPaperTheme: 'classic_white',
      defaultCategory: 'everyday',
      defaultTicketStyle: 'scalloped',
      defaultFontStyle: 'classic',
      hasSeenIntro: false,
    });

    const id1 = generateTicketId();
    const id2 = generateTicketId();
    assert.notEqual(id1, id2);
    assert.match(id1, /^[A-Za-z0-9-]+$/);
  });
});
