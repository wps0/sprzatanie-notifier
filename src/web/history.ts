/**
 * @fileoverview Who did what in past weeks. Pure functions over the app
 * state, so they can be tested without a browser.
 */

import type {
  AppState,
  Task,
  TaskStatus,
  TaskStatusEntry,
  Week,
} from '../shared/types.ts';

/** One task of one past week. */
export interface HistoryRow {
  readonly task: Task;
  readonly person: string | null;
  /** Null for free slots, which have no status. */
  readonly status: TaskStatus | null;
  /** Who set the status, when it was someone other than the assignee. */
  readonly markedBy: string | null;
}

export interface HistoryWeek {
  readonly week: Week;
  readonly rows: readonly HistoryRow[];
  readonly done: number;
  /** Tasks that had to be done (free slots excluded). */
  readonly total: number;
}

export interface PersonSummary {
  readonly person: string;
  readonly done: number;
  readonly total: number;
}

export interface History {
  /** Newest first. */
  readonly weeks: readonly HistoryWeek[];
  /** In the order of the sheet. */
  readonly people: readonly PersonSummary[];
}

/**
 * Past weeks (ended before today) for which statuses are known, newest
 * first, with a per-person tally over all of them.
 */
export function buildHistory(state: AppState): History {
  const byKey = new Map<string, TaskStatusEntry>();
  for (const entry of state.statuses) {
    byKey.set(`${entry.weekStart}|${entry.taskKey}`, entry);
  }
  const {tasks, people} = state.schedule;
  const weeks = state.schedule.weeks
    .filter(week => week.end < state.today && week.start >= state.statusesSince)
    .slice()
    .reverse()
    .map(week => {
      const rows = tasks.map((task, index): HistoryRow => {
        const person = week.assignees[index] ?? null;
        if (task.free) return {task, person, status: null, markedBy: null};
        const entry = byKey.get(`${week.start}|${task.key}`);
        const markedBy =
          entry && entry.updatedBy !== person ? entry.updatedBy : null;
        return {task, person, status: entry?.status ?? 'pending', markedBy};
      });
      const due = rows.filter(row => row.status !== null);
      return {
        week,
        rows,
        done: due.filter(row => row.status === 'done').length,
        total: due.length,
      };
    });

  const tally = new Map(people.map(person => [person, {done: 0, total: 0}]));
  for (const {rows} of weeks) {
    for (const row of rows) {
      const count = row.person ? tally.get(row.person) : undefined;
      if (!count || row.status === null) continue;
      count.total++;
      if (row.status === 'done') count.done++;
    }
  }
  return {
    weeks,
    people: people.map(person => ({person, ...tally.get(person)!})),
  };
}
