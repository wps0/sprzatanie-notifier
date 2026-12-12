/**
 * @fileoverview What got done in past weeks, as a flat. Pure functions over
 * the app state, so they can be tested without a browser.
 *
 * The history is blameless by design: it counts what was ticked off, for the
 * whole flat, and never ranks people or labels anyone's task as failed. A
 * task nobody ticked off may well have been done.
 */

import type {AppState, Task, TaskStatusEntry, Week} from '../shared/types.ts';

/** One task of one past week. */
export interface HistoryRow {
  readonly task: Task;
  readonly person: string | null;
  /** Whether it was ticked off as done; null for free slots. */
  readonly done: boolean | null;
}

export interface HistoryWeek {
  readonly week: Week;
  readonly rows: readonly HistoryRow[];
  readonly done: number;
  /** Tasks of the week (free slots excluded). */
  readonly total: number;
}

export interface History {
  /** Newest first. */
  readonly weeks: readonly HistoryWeek[];
  /** Ticked-off tasks over all weeks, for the whole flat. */
  readonly done: number;
  readonly total: number;
}

/** Past weeks (ended before today) for which statuses are known. */
export function buildHistory(state: AppState): History {
  const byKey = new Map<string, TaskStatusEntry>();
  for (const entry of state.statuses) {
    byKey.set(`${entry.weekStart}|${entry.taskKey}`, entry);
  }
  const {tasks} = state.schedule;
  const weeks = state.schedule.weeks
    .filter(week => week.end < state.today && week.start >= state.statusesSince)
    .slice()
    .reverse()
    .map((week): HistoryWeek => {
      const rows = tasks.map((task, index): HistoryRow => ({
        task,
        person: week.assignees[index] ?? null,
        done: task.free
          ? null
          : byKey.get(`${week.start}|${task.key}`)?.status === 'done',
      }));
      const due = rows.filter(row => row.done !== null);
      return {
        week,
        rows,
        done: due.filter(row => row.done).length,
        total: due.length,
      };
    });
  return {
    weeks,
    done: weeks.reduce((sum, week) => sum + week.done, 0),
    total: weeks.reduce((sum, week) => sum + week.total, 0),
  };
}
