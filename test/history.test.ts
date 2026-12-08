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

test('past weeks, newest first, with who did what', async () => {
  const state = await stateOn('2026-11-18', [
    entry('2026-11-09', 'smieci', 'done', 'Darek'),
    entry('2026-11-09', 'kuchnia', 'acknowledged', 'Ala'),
    entry('2026-11-09', 'lazienka', 'done', 'Bartek'),
    entry('2026-11-02', 'smieci', 'done', 'Ewa'),
    // The current week is not history yet.
    entry('2026-11-16', 'smieci', 'done', 'Celina'),
  ]);
  const {weeks, people} = buildHistory(state);

  assert.deepEqual(
    weeks.map(w => w.week.start),
    ['2026-11-09', '2026-11-02', '2026-10-26'],
  );
  const [lastWeek] = weeks;
  assert.equal(lastWeek.total, 4, 'the free slot does not count');
  assert.equal(lastWeek.done, 2);
  assert.deepEqual(
    lastWeek.rows.map(r => [r.task.key, r.person, r.status, r.markedBy]),
    [
      ['smieci', 'Darek', 'done', null],
      ['lazienka', 'Ewa', 'done', 'Bartek'],
      ['kuchnia', 'Ala', 'acknowledged', null],
      ['korytarz-z-butami-ew-tez-z-chodnikiem', 'Bartek', 'pending', null],
      ['free-6', 'Celina', null, null],
    ],
  );

  assert.deepEqual(people, [
    {person: 'Ala', done: 0, total: 3},
    {person: 'Bartek', done: 0, total: 3},
    {person: 'Celina', done: 0, total: 2},
    {person: 'Darek', done: 1, total: 2},
    {person: 'Ewa', done: 2, total: 2},
  ]);
});

test('weeks older than the status window are left out', async () => {
  const state = await stateOn('2026-11-18', [], '2026-11-01');
  assert.deepEqual(
    buildHistory(state).weeks.map(w => w.week.start),
    ['2026-11-09', '2026-11-02'],
  );
});

test('no history before the first week has ended', async () => {
  const {weeks, people} = buildHistory(await stateOn('2026-10-28', []));
  assert.deepEqual(weeks, []);
  assert.ok(people.every(p => p.total === 0 && p.done === 0));
});
