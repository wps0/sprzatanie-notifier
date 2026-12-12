/**
 * @fileoverview "Historia": what got done in past weeks, as a flat.
 *
 * Blameless on purpose: one summary for the whole flat, no per-person
 * scores, and a task nobody ticked off reads "Nieodhaczone" in a neutral
 * colour, because it may well have been done.
 */

import type {AppState} from '../../shared/types.ts';
import type {Model} from '../app.ts';
import {
  avatar,
  button,
  CARD,
  MUTED,
  PAGE_TITLE,
  sectionTitle,
  statusPill,
  SURFACE,
} from '../components.ts';
import {cx, h, icon} from '../dom.ts';
import {capitalize, formatWeekRange} from '../format.ts';
import type {History, HistoryRow, HistoryWeek} from '../history.ts';
import {buildHistory} from '../history.ts';

/** Weeks listed before "Pokaż starsze". */
const PAGE_SIZE = 6;
/** Weeks drawn in the summary chart. */
const CHART_WEEKS = 12;

/** How many weeks are listed; grows with "Pokaż starsze". */
let shownWeeks = PAGE_SIZE;

function shortDate(isoDate: string): string {
  const [, month, day] = isoDate.split('-');
  return `${Number(day)}.${month}`;
}

/** One bar per week, oldest on the left; the height is the share done. */
function chart(history: History): HTMLElement {
  const weeks = history.weeks.slice(0, CHART_WEEKS).reverse();
  return h(
    'div',
    {class: 'mt-5 flex h-24 items-end gap-1.5', 'aria-hidden': 'true'},
    ...weeks.map(({week, done, total}) => {
      const bar = h('div', {
        class: cx(
          'w-full rounded-md',
          done === total
            ? 'bg-emerald-500'
            : 'bg-emerald-300 dark:bg-emerald-700',
        ),
      });
      // At least a sliver, so an empty week is still visible as a week.
      bar.style.height = `${Math.max(6, Math.round((done / total) * 100))}%`;
      return h(
        'div',
        {
          class: 'flex h-full min-w-0 flex-1 flex-col justify-end gap-1',
          title: `${formatWeekRange(week.start, week.end)}: ${done} z ${total}`,
        },
        h(
          'div',
          {
            class: cx(
              'flex flex-1 items-end rounded-md bg-stone-100',
              'dark:bg-stone-800',
            ),
          },
          bar,
        ),
        h(
          'span',
          {
            class: cx(
              'truncate text-center text-[0.625rem] tabular-nums',
              MUTED,
            ),
          },
          shortDate(week.start),
        ),
      );
    }),
  );
}

function summary(history: History): HTMLElement {
  const weeks = history.weeks.length;
  return h(
    'section',
    // Stays in view next to the long list of weeks on wider screens.
    {class: 'grid grid-cols-1 gap-3 md:sticky md:top-6'},
    sectionTitle('Razem'),
    h(
      'div',
      {class: CARD},
      h(
        'p',
        {class: 'text-3xl font-extrabold tracking-tight tabular-nums'},
        `${history.done} z ${history.total}`,
      ),
      h(
        'p',
        {class: MUTED},
        weeks === 1
          ? 'zadań odhaczonych w ostatnim tygodniu'
          : `zadań odhaczonych w ostatnich ${weeks} tygodniach`,
      ),
      chart(history),
    ),
    h(
      'p',
      {class: cx('px-1 text-sm', MUTED)},
      'Liczą się tylko odhaczone zadania — część nieodhaczonych pewnie ' +
        'też została zrobiona.',
    ),
  );
}

function notTicked(): HTMLElement {
  return h(
    'span',
    {
      class: cx(
        'inline-flex shrink-0 items-center rounded-full px-2.5 py-1',
        'text-xs font-semibold',
        'bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400',
      ),
    },
    'Nieodhaczone',
  );
}

function row(entry: HistoryRow, state: AppState, me: string | null) {
  const {people} = state.schedule;
  const who = entry.person ? (entry.person === me ? 'Ty' : entry.person) : '';
  return h(
    'li',
    {
      class: cx(
        'flex items-center gap-3 px-4 py-2.5',
        entry.done === null && 'opacity-60',
      ),
    },
    entry.person
      ? avatar(entry.person, people, 'size-8 text-xs')
      : h('span', {class: 'size-8 shrink-0'}),
    h(
      'span',
      {class: 'min-w-0 flex-1'},
      h(
        'span',
        {class: 'block truncate text-sm font-semibold'},
        entry.task.free ? 'Wolne' : capitalize(entry.task.title),
      ),
      h('span', {class: cx('block truncate text-xs', MUTED)}, who),
    ),
    entry.done === true && statusPill('done'),
    entry.done === false && notTicked(),
  );
}

function weekCard(entry: HistoryWeek, state: AppState, me: string | null) {
  const complete = entry.done === entry.total;
  return h(
    'article',
    {class: cx(SURFACE, 'overflow-hidden')},
    h(
      'header',
      {class: 'flex items-center justify-between gap-3 px-4 pt-4 pb-2'},
      h(
        'h3',
        {class: 'font-bold'},
        formatWeekRange(entry.week.start, entry.week.end),
      ),
      h(
        'span',
        {
          class: cx(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-1',
            'text-xs font-semibold tabular-nums',
            complete
              ? 'bg-emerald-600 text-white'
              : 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-200',
          ),
        },
        complete && icon('check', 'size-3.5'),
        `${entry.done} z ${entry.total}`,
      ),
    ),
    h(
      'ul',
      {class: 'divide-y divide-stone-100 dark:divide-stone-800'},
      ...entry.rows.map(item => row(item, state, me)),
    ),
  );
}

export function renderHistory(
  model: Model,
  state: AppState,
  rerender: () => void,
): HTMLElement {
  const history = buildHistory(state);
  const header = h(
    'header',
    {},
    h('p', {class: cx('font-medium', MUTED)}, 'Minione tygodnie'),
    h('h1', {class: PAGE_TITLE}, 'Historia'),
  );
  if (history.weeks.length === 0) {
    return h(
      'div',
      {class: 'grid grid-cols-1 gap-5'},
      header,
      h(
        'section',
        {class: cx(CARD, 'grid justify-items-center gap-2 py-10 text-center')},
        icon('history', cx('size-10', MUTED)),
        h('h2', {class: 'text-lg font-bold'}, 'Jeszcze nic tu nie ma'),
        h(
          'p',
          {class: cx('max-w-xs text-pretty', MUTED)},
          'Historia pojawi się, gdy skończy się pierwszy tydzień grafiku.',
        ),
      ),
    );
  }
  const visible = history.weeks.slice(0, shownWeeks);
  const hidden = history.weeks.length - visible.length;
  return h(
    'div',
    {class: 'grid grid-cols-1 gap-5'},
    header,
    h(
      'div',
      {
        class: cx(
          'grid grid-cols-1 items-start gap-5',
          'md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:gap-6',
        ),
      },
      summary(history),
      h(
        'section',
        {class: 'grid grid-cols-1 gap-3'},
        sectionTitle('Tydzień po tygodniu'),
        ...visible.map(entry => weekCard(entry, state, model.person)),
        hidden > 0 &&
          button(`Pokaż starsze (${hidden})`, {
            variant: 'ghost',
            onclick: () => {
              shownWeeks += PAGE_SIZE;
              rerender();
            },
          }),
      ),
    ),
  );
}
