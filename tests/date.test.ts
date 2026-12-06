import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  extractMonthDay,
  extractYear,
  formatBytes,
  formatTicketDate,
  parseExifDateToIso,
  parseIsoDateLocal,
  toIsoDateString,
} from '@/utils/date';

describe('date utilities', () => {
  it('formats ISO ticket dates into YYYY.MM.DD stub format', () => {
    assert.equal(formatTicketDate('2025-05-08'), '2025.05.08');
    assert.equal(formatTicketDate(' 2025-05-08T14:32:10Z '), '2025.05.08');
    assert.equal(formatTicketDate('invalid-date'), 'invalid-date');
  });

  it('formats JS Date into local calendar YYYY-MM-DD', () => {
    const d = new Date(2025, 0, 5, 23, 59, 59);
    assert.equal(toIsoDateString(d), '2025-01-05');
  });

  it('parses ISO calendar date safely in local noon to avoid UTC midnight shifts', () => {
    const parsed = parseIsoDateLocal('2025-11-09');
    assert.equal(parsed.getFullYear(), 2025);
    assert.equal(parsed.getMonth(), 10);
    assert.equal(parsed.getDate(), 9);
    assert.equal(parsed.getHours(), 12);
  });

  it('extracts year and month-day cleanly', () => {
    assert.equal(extractYear('2025-05-08'), '2025');
    assert.equal(extractYear(' 1999-12-31 '), '1999');
    assert.equal(extractYear('2025'), null);

    assert.equal(extractMonthDay('2025-05-08'), '05-08');
    assert.equal(extractMonthDay('bad'), null);
  });

  it('parses valid EXIF & ISO timestamps and rejects malformed dates', () => {
    assert.equal(parseExifDateToIso('2025:05:08 14:32:10'), '2025-05-08');
    assert.equal(parseExifDateToIso('2025:05:08'), '2025-05-08');
    assert.equal(parseExifDateToIso('2025-05-08T23:55:00Z'), '2025-05-08');
    assert.equal(parseExifDateToIso('2025/12/01'), '2025-12-01');
    assert.equal(parseExifDateToIso('May 8, 2025'), '2025-05-08');

    // Invalid calendar dates / blank EXIF stamps / bare digits
    assert.equal(parseExifDateToIso('0000:00:00 00:00:00'), null);
    assert.equal(parseExifDateToIso('2025-02-30'), null);
    assert.equal(parseExifDateToIso('2025-04-31'), null);
    assert.equal(parseExifDateToIso('1'), null);
    assert.equal(parseExifDateToIso('2025'), null);
    assert.equal(parseExifDateToIso(''), null);
    assert.equal(parseExifDateToIso(null), null);
    assert.equal(parseExifDateToIso(undefined), null);
    assert.equal(parseExifDateToIso(12345), null);
  });

  it('formats byte counts cleanly', () => {
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(-10), '0 B');
    assert.equal(formatBytes(Number.NaN), '0 B');
    assert.equal(formatBytes(512), '512 B');
    assert.equal(formatBytes(1536), '1.5 KB');
    assert.equal(formatBytes(14.2 * 1024 * 1024), '14 MB');
    assert.equal(formatBytes(2.5 * 1024 * 1024), '2.5 MB');
    assert.equal(formatBytes(1.25 * 1024 * 1024 * 1024), '1.3 GB');
  });
});
