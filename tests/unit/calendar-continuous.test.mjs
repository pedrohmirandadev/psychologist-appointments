import { test } from 'vitest';
import assert from 'node:assert/strict';
import { QueryClient, InfiniteQueryObserver } from '@tanstack/react-query';
import { addCalendarDays, twoWeekRange, calendarInstant, mergeCalendarSlices, expandCalendarBlocks } from '../../src/features/calendar/ranges.ts';

test('continuous pages are Monday-aligned and always contain exactly two weeks', () => {
  assert.deepEqual(twoWeekRange('2026-10-13'), { startDate: '2026-10-12', endDate: '2026-10-26' });
  assert.deepEqual(twoWeekRange('2026-10-18'), { startDate: '2026-10-12', endDate: '2026-10-26' });
  assert.deepEqual(twoWeekRange('2026-12-31'), { startDate: '2026-12-28', endDate: '2027-01-11' });
  assert.deepEqual(twoWeekRange('2028-02-28'), { startDate: '2028-02-28', endDate: '2028-03-13' });
  assert.equal(calendarInstant('2026-10-12').toISOString(), '2026-10-12T03:00:00.000Z');
});

test('page merging does not duplicate events or blocks spanning a boundary', () => {
  const event = { id: 'event', title: 'original' };
  const pages = [{ events: [event], blocks: [{ id: 'block' }] }, { events: [{ ...event, title: 'updated' }], blocks: [{ id: 'block' }] }];
  const result = mergeCalendarSlices(pages);
  assert.equal(result.events.length, 1);
  assert.equal(result.events[0].title, 'updated');
  assert.equal(result.blocks.length, 1);
});

test('blocked intervals are expanded beyond a one-year horizon and respect exclusive boundaries', () => {
  const block = { id: 'weekly', title: 'Break', start_at: '2026-01-05T12:00:00-03:00', end_at: '2026-01-05T13:00:00-03:00', recurrence_rule: 'FREQ=WEEKLY', timezone: 'America/Sao_Paulo' };
  const range = twoWeekRange('2030-10-15');
  const blocks = expandCalendarBlocks([block], calendarInstant(range.startDate), calendarInstant(range.endDate));
  assert.equal(blocks.length, 2);
  assert.ok(blocks.every((row) => row.start >= calendarInstant(range.startDate) && row.start < calendarInstant(range.endDate)));
  const daily = { ...block, recurrence_rule: 'FREQ=DAILY' };
  assert.equal(expandCalendarBlocks([daily], calendarInstant('2026-10-12'), calendarInstant('2026-10-26')).length, 14);
  const explicit = { ...block, recurrence_rule: null, end_at: '2026-10-12T00:00:00-03:00' };
  assert.equal(expandCalendarBlocks([explicit], calendarInstant('2026-10-12'), calendarInstant('2026-10-26')).length, 0);
});

test('recurrences preserve their local hour across daylight-saving changes', () => {
  const block = { id: 'dst', title: 'Local break', start_at: '2026-03-02T09:00:00-05:00', end_at: '2026-03-02T10:00:00-05:00', recurrence_rule: 'FREQ=WEEKLY', timezone: 'America/New_York' };
  const result = expandCalendarBlocks([block], calendarInstant('2026-03-09'), calendarInstant('2026-03-23'));
  assert.deepEqual(result.map((row) => row.start.toISOString()), ['2026-03-09T13:00:00.000Z', '2026-03-16T13:00:00.000Z']);
});

test('infinite loading advances even through empty weeks, retries without losing pages, and resets on Today', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const requests = [];
  let fail = false;
  const first = { ...twoWeekRange('2026-10-13'), events: [{ id: 'existing' }], blocks: [] };
  const observer = new InfiniteQueryObserver(client, {
    queryKey: ['calendar-weeks', 'test', first.startDate],
    initialPageParam: first.startDate,
    initialData: { pages: [first], pageParams: [first.startDate] },
    staleTime: Infinity,
    retry: false,
    queryFn: async ({ pageParam }) => {
      requests.push(pageParam);
      if (fail) throw new Error('offline');
      return { startDate: pageParam, endDate: addCalendarDays(pageParam, 14), events: [], blocks: [] };
    },
    getNextPageParam: (page) => page.endDate,
  });
  const unsubscribe = observer.subscribe(() => {});
  try {
    assert.equal(requests.length, 0);
    await observer.fetchNextPage({ cancelRefetch: false });
    assert.equal(observer.getCurrentResult().data.pages.length, 2);
    assert.equal(observer.getCurrentResult().hasNextPage, true);
    fail = true;
    await observer.fetchNextPage({ cancelRefetch: false });
    assert.equal(observer.getCurrentResult().isFetchNextPageError, true);
    assert.equal(observer.getCurrentResult().data.pages.length, 2);
    fail = false;
    await observer.fetchNextPage({ cancelRefetch: false });
    assert.equal(observer.getCurrentResult().data.pages.length, 3);
    assert.deepEqual(observer.getCurrentResult().data.pageParams, ['2026-10-12', '2026-10-26', '2026-11-09']);
    assert.deepEqual(requests, ['2026-10-26', '2026-11-09', '2026-11-09']);
    unsubscribe();
    client.setQueryData(['calendar-weeks', 'test', first.startDate], (current) => ({ ...current, pages: current.pages.slice(0, 1), pageParams: current.pageParams.slice(0, 1) }));
    assert.equal(client.getQueryData(['calendar-weeks', 'test', first.startDate]).pages.length, 1);
  } finally { unsubscribe(); client.clear(); }
});

test('repeated scroll notifications do not request or append a page twice', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const first = { ...twoWeekRange('2026-10-13'), events: [], blocks: [] };
  let requests = 0;
  let release;
  const ready = new Promise((resolve) => { release = resolve; });
  const observer = new InfiniteQueryObserver(client, {
    queryKey: ['calendar-weeks', 'concurrent'], initialPageParam: first.startDate,
    initialData: { pages: [first], pageParams: [first.startDate] }, staleTime: Infinity,
    queryFn: async ({ pageParam }) => { requests++; await ready; return { startDate: pageParam, endDate: addCalendarDays(pageParam, 14), events: [], blocks: [] }; },
    getNextPageParam: (page) => page.endDate,
  });
  const unsubscribe = observer.subscribe(() => {});
  try {
    const firstRequest = observer.fetchNextPage({ cancelRefetch: false });
    const duplicate = observer.fetchNextPage({ cancelRefetch: false });
    release();
    await Promise.all([firstRequest, duplicate]);
    assert.equal(requests, 1);
    assert.equal(observer.getCurrentResult().data.pages.length, 2);
  } finally { unsubscribe(); client.clear(); }
});
