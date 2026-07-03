const {
  deadlineFromOption,
  isOnReadlist,
  getDeadlineSection,
  computeImminentSet,
  daysOverdue,
  formatDueLabel,
} = require('../readlist-utils');

const DAY_MS = 24 * 60 * 60 * 1000;

afterEach(() => jest.restoreAllMocks());

// ─── isOnReadlist ─────────────────────────────────────────────────────────────

describe('isOnReadlist', () => {
  test('a page with a deadline is on the readlist', () => {
    expect(isOnReadlist({ readBy: Date.now() })).toBe(true);
  });

  test('a page flagged onReadlist (no deadline) is on the readlist', () => {
    expect(isOnReadlist({ onReadlist: true })).toBe(true);
  });

  test('a plain saved page (no deadline, no flag) is not on the readlist', () => {
    expect(isOnReadlist({ savedAt: 1 })).toBe(false);
  });
});

// ─── deadlineFromOption ──────────────────────────────────────────────────────

describe('deadlineFromOption', () => {
  const NOW = new Date('2026-06-10T12:00:00').getTime();

  beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));

  test.each([
    ['Tomorrow', 1],
    ['3 days', 3],
    ['7 days', 7],
    ['30 days', 30],
    ['3 months', 90],
  ])('"%s" maps to %i days from now', (option, days) => {
    expect(deadlineFromOption(option)).toBe(NOW + days * DAY_MS);
  });

  test('unknown option returns null', () => {
    expect(deadlineFromOption('Next year')).toBeNull();
  });

  test('undefined option returns null', () => {
    expect(deadlineFromOption(undefined)).toBeNull();
  });
});

// ─── getDeadlineSection ──────────────────────────────────────────────────────

describe('getDeadlineSection', () => {
  const NOW = new Date('2026-06-10T12:00:00').getTime();

  beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));

  test('no readBy returns backlog', () => {
    expect(getDeadlineSection(undefined)).toBe('backlog');
    expect(getDeadlineSection(null)).toBe('backlog');
  });

  test('before start of today is pastdue, but earlier today is not', () => {
    expect(getDeadlineSection(NOW - 13 * 60 * 60 * 1000)).toBe('pastdue');
    expect(getDeadlineSection(NOW - 1 * 60 * 60 * 1000)).toBe('week');
  });

  test.each([
    [1, 'week'],
    [7, 'week'],
    [8, 'month'],
    [30, 'month'],
    [31, 'later'],
    [90, 'later'],
  ])('due at %i days falls in %s', (days, section) => {
    expect(getDeadlineSection(NOW + days * DAY_MS)).toBe(section);
  });
});

// ─── computeImminentSet ──────────────────────────────────────────────────────

describe('computeImminentSet', () => {
  const NOW = new Date('2026-06-10T12:00:00').getTime();

  beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));

  const entry = (url, readBy) => ({ url, site: 'x.com', readBy });

  test('empty array returns []', () => {
    expect(computeImminentSet([])).toEqual([]);
  });

  test('ignores entries without readBy', () => {
    const result = computeImminentSet([
      { url: 'a', site: 'x.com' },
      entry('b', NOW + DAY_MS),
    ]);
    expect(result.map((e) => e.url)).toEqual(['b']);
  });

  test('overdue items come first, most overdue at the front', () => {
    const result = computeImminentSet([
      entry('soon', NOW + DAY_MS),
      entry('very-overdue', NOW - 5 * DAY_MS),
      entry('overdue', NOW - 1 * DAY_MS),
    ]);
    expect(result.map((e) => e.url)).toEqual(['very-overdue', 'overdue', 'soon']);
  });

  test('fills to max=6 across buckets and truncates the rest', () => {
    const entries = [1, 2, 3, 4, 5, 6, 7, 8].map((d) => entry(`u${d}`, NOW + d * DAY_MS));
    const result = computeImminentSet(entries);
    expect(result).toHaveLength(6);
    expect(result.map((e) => e.url)).toEqual(['u1', 'u2', 'u3', 'u4', 'u5', 'u6']);
  });

  test('respects a custom max', () => {
    const entries = [1, 2, 3].map((d) => entry(`u${d}`, NOW + d * DAY_MS));
    expect(computeImminentSet(entries, 2)).toHaveLength(2);
  });

  test('does not mutate the input array', () => {
    const entries = [entry('b', NOW + 2 * DAY_MS), entry('a', NOW + DAY_MS)];
    computeImminentSet(entries);
    expect(entries[0].url).toBe('b');
  });
});

// ─── formatDueLabel ──────────────────────────────────────────────────────────

describe('formatDueLabel', () => {
  const NOW = new Date('2026-06-10T12:00:00').getTime();

  beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));

  test('no deadline shows saved date with label-saved class', () => {
    const savedAt = new Date('2026-06-01T09:00:00').getTime();
    expect(formatDueLabel(undefined, savedAt)).toEqual({
      text: 'Saved Jun 1, 2026',
      colorClass: 'label-saved',
    });
  });

  test('future deadline shows due-in text; readBy earlier today is "Due today"', () => {
    expect(formatDueLabel(NOW + 3 * DAY_MS, 0)).toEqual({
      text: 'Due in 3 days · Jun 13, 2026',
      colorClass: 'label-due',
    });
    expect(formatDueLabel(NOW + DAY_MS, 0).text).toBe('Due in 1 day · Jun 11, 2026');
    expect(formatDueLabel(new Date('2026-06-10T08:00:00').getTime(), 0).text).toBe('Due today · Jun 10, 2026');
  });

  test('overdue deadline shows days-overdue with label-overdue class', () => {
    const readBy = new Date('2026-06-08T12:00:00').getTime();
    expect(formatDueLabel(readBy, 0)).toEqual({
      text: '2 days overdue · Jun 8, 2026',
      colorClass: 'label-overdue',
    });
    expect(formatDueLabel(new Date('2026-06-09T18:00:00').getTime(), 0).text).toBe('1 day overdue · Jun 9, 2026');
  });
});

// ─── daysOverdue ─────────────────────────────────────────────────────────────

describe('daysOverdue', () => {
  const NOW = new Date('2026-06-10T12:00:00').getTime();

  beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));

  test('yesterday is 1 day overdue', () => {
    expect(daysOverdue(new Date('2026-06-09T18:00:00').getTime())).toBe(1);
  });

  test('three days ago is 3 days overdue', () => {
    expect(daysOverdue(new Date('2026-06-07T12:00:00').getTime())).toBe(3);
  });
});
