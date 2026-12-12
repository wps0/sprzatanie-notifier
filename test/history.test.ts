import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

import {buildSchedule} from '../src/core/schedule.ts';
import {readFirstSheet} from '../src/core/xlsx.ts';
import type {AppState, TaskStatusEntry} from '../src/shared/types.ts';
import {buildHistory} from '../src/web/history.ts';

const FIXTURE = new URL('./fixtures/grafik.xlsx', import.meta.url);

async function stateOn(
  today: string,
  statuses: TaskStatusEntry[],
  statusesSince = '2026-01-01',
): Promise<AppState> {
  const sheet = await readFirstSheet(new Uint8Array(await readFile(FIXTURE)));
  return {
    now: 0,
    today,
    timezone: 'Europe/Warsaw',
    schedule: buildSchedule(sheet.rows),
    sheet: {fetchedAt: null, error: null, url: ''},
    statuses,
    statusesSince,
    vapidPublicKey: '',
    defaultRules: [],
  };
}

function entry(
  weekStart: string,
  taskKey: string,
  status: 'done' | 'acknowledged',
  updatedBy: string,
): TaskStatusEntry {
  return {weekStart, taskKey, status, updatedBy, updatedAt: 0};
}

test('past weeks, newest first: who had what and what got done', async () => {
  const state = await stateOn('2026-11-18', [
    entry('2026-11-09', 'smieci', 'done', 'Darek'),
    entry('2026-11-09', 'kuchnia', 'acknowledged', 'Ala'),
    // Ticked off by someone else: still simply "done".
    entry('2026-11-09', 'lazienka', 'done', 'Bartek'),
    entry('2026-11-02', 'smieci', 'done', 'Ewa'),
    // The current week is not history yet.
    entry('2026-11-16', 'smieci', 'done', 'Celina'),
  ]);
  const history = buildHistory(state);

  assert.deepEqual(
    history.weeks.map(w => w.week.start),
    ['2026-11-09', '2026-11-02', '2026-10-26'],
  );
  const [lastWeek] = history.weeks;
  assert.equal(lastWeek.total, 4, 'the free slot does not count');
  assert.equal(lastWeek.done, 2, 'acknowledged is not done');
  assert.deepEqual(
    lastWeek.rows.map(r => [r.task.key, r.person, r.done]),
    [
      ['smieci', 'Darek', true],
      ['lazienka', 'Ewa', true],
      ['kuchnia', 'Ala', false],
      ['korytarz-z-butami-ew-tez-z-chodnikiem', 'Bartek', false],
      ['free-6', 'Celina', null],
    ],
  );
  assert.equal(history.done, 3, 'the flat as a whole');
  assert.equal(history.total, 12);
  assert.ok(!('people' in history), 'nobody is ranked');
});

test('weeks older than the status window are left out', async () => {
  const state = await stateOn('2026-11-18', [], '2026-11-01');
  assert.deepEqual(
    buildHistory(state).weeks.map(w => w.week.start),
    ['2026-11-09', '2026-11-02'],
  );
});

test('no history before the first week has ended', async () => {
  assert.deepEqual(buildHistory(await stateOn('2026-10-28', [])), {
    weeks: [],
    done: 0,
    total: 0,
  });
});
