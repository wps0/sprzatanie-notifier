/** @fileoverview "Historia": who did what in past weeks. */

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
import type {History, HistoryWeek, PersonSummary} from '../history.ts';
import {buildHistory} from '../history.ts';

/** Weeks shown before "Pokaż starsze". */
const PAGE_SIZE = 6;

/** How many weeks are listed; grows with "Pokaż starsze". */
let shownWeeks = PAGE_SIZE;

/** "z ostatniego tygodnia", "z ostatnich 6 tygodni". */
function fromLastWeeks(count: number): string {
  return count === 1 ? 'z ostatniego tygodnia' : `z ostatnich ${count} tygodni`;
}

function summaryRow(
  summary: PersonSummary,
  people: readonly string[],
  me: string | null,
): HTMLElement {
  const share = summary.total ? summary.done / summary.total : 0;
  const fill = h('div', {class: 'h-full rounded-full bg-emerald-500'});
  fill.style.width = `${Math.round(share * 100)}%`;
  return h(
    'li',
    {class: 'flex items-center gap-3 py-2'},
    avatar(summary.person, people, 'size-9 text-sm'),
    h(
      'div',
      {class: 'min-w-0 flex-1'},
      h(
        'div',
        {class: 'flex items-baseline justify-between gap-2'},
        h(
          'span',
          {class: 'truncate font-semibold'},
          summary.person === me ? `${summary.person} (Ty)` : summary.person,
        ),
        h(
          'span',
          {class: cx('shrink-0 text-sm tabular-nums', MUTED)},
          `${summary.done} z ${summary.total}`,
        ),
      ),
      h(
        'div',
        {
          class: cx(
            'mt-1.5 h-2 overflow-hidden rounded-full bg-stone-100',
            'dark:bg-stone-800',
          ),
          role: 'progressbar',
          'aria-label': `${summary.person}: zrobione zadania`,
          'aria-valuemin': '0',
          'aria-valuemax': String(summary.total),
          'aria-valuenow': String(summary.done),
        },
        fill,
      ),
    ),
  );
}

function summary(history: History, state: AppState, me: string | null) {
  const {people} = state.schedule;
  return h(
    'section',
    // Stays in view next to the long list of weeks on wider screens.
    {class: 'grid grid-cols-1 gap-3 md:sticky md:top-6'},
    sectionTitle('Kto ile zrobił'),
    h(
      'ul',
      {class: cx(CARD, 'py-3')},
      ...history.people.map(row => summaryRow(row, people, me)),
    ),
    h(
      'p',
      {class: cx('px-1 text-sm', MUTED)},
      `Zrobione zadania ${fromLastWeeks(history.weeks.length)}. ` +
        'Wolne tygodnie się nie liczą.',
    ),
  );
}

function weekCard(entry: HistoryWeek, state: AppState, me: string | null) {
  const {people} = state.schedule;
  const complete = entry.done === entry.total;
  return h(
    'article',
    {class: cx(SURFACE, 'overflow-hidden')},
    h(
      'header',
      {
        class: cx('flex items-center justify-between gap-3 px-4 pt-4 pb-2'),
      },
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
      ...entry.rows.map(row => {
        const who = row.person
          ? row.person === me
            ? 'Ty'
            : row.person
          : 'Nikt';
        const note = row.markedBy ? ` · oznaczone przez: ${row.markedBy}` : '';
        return h(
          'li',
          {
            class: cx(
              'flex items-center gap-3 px-4 py-2.5',
              row.status === null && 'opacity-60',
            ),
          },
          row.person
            ? avatar(row.person, people, 'size-8 text-xs')
            : h('span', {class: 'size-8 shrink-0'}),
          h(
            'span',
            {class: 'min-w-0 flex-1'},
            h(
              'span',
              {class: 'block truncate text-sm font-semibold'},
              row.task.free ? 'Wolne' : capitalize(row.task.title),
            ),
            h('span', {class: cx('block truncate text-xs', MUTED)}, who + note),
          ),
          row.status && statusPill(row.status, undefined, true),
        );
      }),
    ),
  );
}

export function renderHistory(
  model: Model,
  state: AppState,
  rerender: () => void,
): HTMLElement {
  const history = buildHistory(state);
  const me = model.person;
  const header = h(
    'header',
    {},
    h('p', {class: cx('font-medium', MUTED)}, 'Kto co zrobił'),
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
      summary(history, state, me),
      h(
        'section',
        {class: 'grid grid-cols-1 gap-3'},
        sectionTitle('Minione tygodnie'),
        ...visible.map(entry => weekCard(entry, state, me)),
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
