import { min, minBy } from 'lodash-es';
import { describe, expect, it } from 'vite-plus/test';
import { formatCell, formatRange, parseRange, pivotCaptions, type CellValue } from '../src/core';
import { buildPivotCache, pivotTableOf } from '../src/core/pivot/pivot-cache';
import { VALUES_FIELD, computePivot } from '../src/core/pivot/pivot-engine';
import { pivotFieldItems } from '../src/core/pivot/pivot-fields';
import { renderPivot } from '../src/core/pivot/pivot-render';
import type {
  PivotDefinition,
  PivotField,
  PivotSource,
  PivotValue,
} from '../src/core/pivot/pivot.types';
import { EMPTY, errorValue, numberValue, textValue } from '../src/core/values';
import { openBook } from './book-harness';

type Input = string | number;

const SALES: readonly (readonly Input[])[] = [
  ['Region', 'City', 'Year', 'Sales'],
  ['East', 'Boston', 2021, 100],
  ['East', 'NYC', 2021, 200],
  ['East', 'Boston', 2022, 50],
  ['West', 'LA', 2021, 150],
  ['West', 'LA', 2022, 70],
];

const GAPS: readonly (readonly Input[])[] = [
  ['Product', 'Month', 'Sales'],
  ['Pen', 1, 10],
  ['Ink', 2, 7],
  ['Pen', 3, 5],
  ['Ink', 3, 1],
  ['Cap', 1, 4],
];

const CAPTIONS = pivotCaptions('en');

const LONG_ITEMS = 4000;

const SHOW_AS_BUDGET_MS = 100;

const SHOW_AS_RUNS = 3;

const SOURCE_ROWS = 250_000;

const SOURCE_COLS = 12;

const SOURCE_KEYS = 500;

const CHANGE_BUDGET_MS = 100;

const FILTER_ITEMS = 50_000;

const FILTER_RUNS = 3;

const valueOf = (input: Input): CellValue => {
  if (typeof input === 'number') {
    return numberValue(input);
  }
  if (input === '') {
    return EMPTY;
  }
  return input.startsWith('#') ? errorValue('#N/A') : textValue(input);
};

const sum = (field: number, name: string): PivotValue => ({
  field,
  aggregate: 'sum',
  name,
  showAs: { kind: 'normal' },
  format: undefined,
});

const field = (changes: Partial<PivotField>): PivotField => ({
  order: [],
  hidden: [],
  sort: 'manual',
  subtotal: true,
  ...changes,
});

const definitionOf = (source: PivotSource, changes: Partial<PivotDefinition>): PivotDefinition => ({
  source,
  rows: [0, 1],
  columns: [2],
  filters: [],
  values: [sum(3, 'Sum of Sales')],
  fields: [],
  layout: 'compact',
  rowTotals: true,
  columnTotals: true,
  autofit: false,
  captions: CAPTIONS,
  ...changes,
});

const shownText = (value: CellValue, format: string | undefined): string => {
  switch (value.kind) {
    case 'number':
      return format === '0.00%' ? `${(value.value * 100).toFixed(2)}%` : String(value.value);
    case 'error':
      return value.code;
    case 'empty':
      return '';
    default:
      return String(value.value);
  }
};

const longPivot = (showAs: PivotValue['showAs']) => {
  const cache = buildPivotCache(
    pivotTableOf([
      [textValue('Key'), textValue('Side'), textValue('Value')],
      ...Array.from({ length: LONG_ITEMS * 2 }, (_, at) => [
        numberValue(at % LONG_ITEMS),
        textValue(at < LONG_ITEMS ? 'a' : 'b'),
        numberValue((at % LONG_ITEMS) + 1),
      ]),
    ]),
  );

  if (cache === undefined) {
    throw new Error('the source has no header');
  }

  const definition = definitionOf(
    { kind: 'lost' },
    { rows: [0], columns: [1], values: [{ ...sum(2, 'Shown'), showAs }] },
  );

  const laps = Array.from({ length: SHOW_AS_RUNS }, () => {
    const started = performance.now();
    const { cells } = computePivot(definition, cache);

    return { cells, spent: performance.now() - started };
  });

  return {
    cells: laps[0]?.cells ?? [],
    spent: minBy(laps, ({ spent }) => spent)?.spent ?? Infinity,
  };
};

const grid = (changes: Partial<PivotDefinition>, rows: readonly (readonly Input[])[] = SALES) => {
  const cache = buildPivotCache(pivotTableOf(rows.map((row) => row.map(valueOf))));

  if (cache === undefined) {
    throw new Error('the source has no header');
  }

  const definition = definitionOf({ kind: 'lost' }, changes);
  const output = renderPivot(definition, cache, computePivot(definition, cache));

  const lines = Array.from({ length: output.size.row }, () =>
    Array.from({ length: output.size.col }, () => ''),
  );

  output.cells.forEach((cell) => {
    const line = lines[cell.row];

    if (line === undefined) {
      return;
    }

    line[cell.col] = shownText(cell.value, cell.format);
  });

  return lines.map((line) => line.join(' | '));
};

const gapped = (showAs: PivotValue['showAs']) =>
  grid({ rows: [0], columns: [1], values: [{ ...sum(2, 'Shown'), showAs }] }, GAPS).slice(2);

const hiddenGap = (showAs: PivotValue['showAs']) =>
  grid(
    {
      rows: [0],
      columns: [1],
      values: [{ ...sum(2, 'Shown'), showAs }],
      fields: [field({}), field({ hidden: [numberValue(2)] })],
    },
    GAPS,
  ).slice(2);

const rangeAt = (address: string) => {
  const range = parseRange(address);

  if (range === undefined) {
    throw new Error(`${address} is not a range`);
  }
  return range;
};

const salesBook = () => {
  const sheet = openBook();

  SALES.forEach((row, index) => {
    row.forEach((input, col) => {
      sheet.type(`${'ABCD'.charAt(col)}${String(index + 1)}`, String(input));
    });
  });

  const source: PivotSource = { kind: 'range', sheet: 'Sheet1', range: rangeAt('A1:D6') };

  const place = (anchor = { row: 2, col: 0 }, changes: Partial<PivotDefinition> = {}) =>
    sheet.commit({
      kind: 'setPivot',
      sheet: 'Rates',
      name: 'Sales',
      pivot: { anchor, definition: definitionOf(source, { rows: [0], ...changes }) },
    });

  const footprint = (): string | undefined => {
    const pivot = sheet.book.pivots.get(sheet.rates, 'Sales');

    return pivot?.footprint === undefined ? undefined : formatRange(pivot.footprint);
  };

  const formatAt = (row: number, col: number): string | undefined =>
    sheet.book.formats.code(sheet.rates.formats.get(row, col));

  return { ...sheet, place, footprint, formatAt };
};

const wideBook = () => {
  const sheet = openBook();
  const { cells } = sheet.first;

  for (let col = 0; col < SOURCE_COLS; col += 1) {
    cells.set(0, col, textValue(`Field ${String(col)}`));
  }
  for (let row = 1; row <= SOURCE_ROWS; row += 1) {
    cells.set(row, 0, textValue(`key ${String(row % SOURCE_KEYS)}`));

    for (let col = 1; col < SOURCE_COLS; col += 1) {
      cells.set(row, col, numberValue(row * col));
    }
  }

  const definition = definitionOf(
    {
      kind: 'range',
      sheet: 'Sheet1',
      range: { top: 0, left: 0, bottom: SOURCE_ROWS, right: SOURCE_COLS - 1 },
    },
    { rows: [0], columns: [], values: [sum(1, 'Total')] },
  );

  const place = (changes: Partial<PivotDefinition> = {}) =>
    sheet.commit({
      kind: 'setPivot',
      sheet: 'Rates',
      name: 'Wide',
      pivot: { anchor: { row: 0, col: 0 }, definition: { ...definition, ...changes } },
    });

  return { ...sheet, definition, place };
};

const itemsBook = () => {
  const sheet = openBook();
  const { cells } = sheet.first;
  const items = Array.from({ length: FILTER_ITEMS }, (_, at) => textValue(`Item ${String(at)}`));

  ['Item', 'Side', 'Sales'].forEach((name, col) => {
    cells.set(0, col, textValue(name));
  });

  items.forEach((item, at) => {
    cells.set(at + 1, 0, item);
    cells.set(at + 1, 1, textValue(at % 2 === 0 ? 'left' : 'right'));
    cells.set(at + 1, 2, numberValue(at));
  });

  const source: PivotSource = {
    kind: 'range',
    sheet: 'Sheet1',
    range: { top: 0, left: 0, bottom: FILTER_ITEMS, right: 2 },
  };

  const hide = (hidden: readonly CellValue[]): number => {
    const started = performance.now();

    const { ok } = sheet.commit({
      kind: 'setPivot',
      sheet: 'Rates',
      name: 'Items',
      pivot: {
        anchor: { row: 0, col: 0 },
        definition: definitionOf(source, {
          rows: [0],
          columns: [1],
          values: [sum(2, 'Sum')],
          fields: [field({ hidden, sort: 'ascending' })],
        }),
      },
    });

    const spent = performance.now() - started;

    expect(ok).toBe(true);
    return spent;
  };

  return { ...sheet, items, hide };
};

describe('pivot engine', () => {
  it('lays out rows, columns and totals in compact, outline and tabular form', () => {
    expect(grid({})).toEqual([
      'Sum of Sales | Column Labels |  | ',
      'Row Labels | 2021 | 2022 | Grand Total',
      'East | 300 | 50 | 350',
      'Boston | 100 | 50 | 150',
      'NYC | 200 |  | 200',
      'West | 150 | 70 | 220',
      'LA | 150 | 70 | 220',
      'Grand Total | 450 | 120 | 570',
    ]);

    expect(grid({ layout: 'outline' })).toEqual([
      'Sum of Sales |  | Year |  | ',
      'Region | City | 2021 | 2022 | Grand Total',
      'East |  | 300 | 50 | 350',
      ' | Boston | 100 | 50 | 150',
      ' | NYC | 200 |  | 200',
      'West |  | 150 | 70 | 220',
      ' | LA | 150 | 70 | 220',
      'Grand Total |  | 450 | 120 | 570',
    ]);

    expect(grid({ layout: 'tabular' })).toEqual([
      'Sum of Sales |  | Year |  | ',
      'Region | City | 2021 | 2022 | Grand Total',
      'East | Boston | 100 | 50 | 150',
      ' | NYC | 200 |  | 200',
      'East Total |  | 300 | 50 | 350',
      'West | LA | 150 | 70 | 220',
      'West Total |  | 150 | 70 | 220',
      'Grand Total |  | 450 | 120 | 570',
    ]);
  });

  it('spreads several values over columns and a lone value over one cell', () => {
    const count: PivotValue = { ...sum(3, 'Count of Sales'), aggregate: 'count' };

    expect(grid({ columns: [], values: [sum(3, 'Sum of Sales'), count] })).toEqual([
      ' | Values | ',
      'Row Labels | Sum of Sales | Count of Sales',
      'East | 350 | 3',
      'Boston | 150 | 2',
      'NYC | 200 | 1',
      'West | 220 | 2',
      'LA | 220 | 2',
      'Grand Total | 570 | 5',
    ]);

    expect(grid({ rows: [0], values: [sum(3, 'Sum of Sales'), count] })).toEqual([
      ' | Column Labels |  |  |  |  | ',
      ' | 2021 |  | 2022 |  | Total Sum of Sales | Total Count of Sales',
      'Row Labels | Sum of Sales | Count of Sales | Sum of Sales | Count of Sales |  | ',
      'East | 300 | 2 | 50 | 1 | 350 | 3',
      'West | 150 | 1 | 70 | 1 | 220 | 2',
      'Grand Total | 450 | 3 | 120 | 2 | 570 | 5',
    ]);

    expect(grid({ rows: [], columns: [] })).toEqual(['Sum of Sales', '570']);
    expect(VALUES_FIELD).toBe(-2);
  });

  it('filters by page fields and hidden items and orders items by hand or by value', () => {
    expect(
      grid({ rows: [0], columns: [], filters: [{ field: 2, selected: numberValue(2021) }] }),
    ).toEqual([
      'Year | 2021',
      ' | ',
      'Row Labels | Sum of Sales',
      'East | 300',
      'West | 150',
      'Grand Total | 450',
    ]);

    expect(grid({ rows: [0], fields: [field({ hidden: [textValue('West')] })] }).slice(2)).toEqual([
      'East | 300 | 50 | 350',
      'Grand Total | 300 | 50 | 350',
    ]);

    expect(
      grid({ rows: [1], columns: [], fields: [field({}), field({ order: [textValue('nyc')] })] }),
    ).toEqual([
      'Row Labels | Sum of Sales',
      'NYC | 200',
      'Boston | 150',
      'LA | 220',
      'Grand Total | 570',
    ]);

    expect(
      grid({ rows: [0], columns: [], fields: [field({ sort: 'descending' })] }).slice(1, 3),
    ).toEqual(['West | 220', 'East | 350']);
  });

  it('shows blanks as their own item, keeps errors and leaves groups without values empty', () => {
    const rows = [...SALES, ['West', '', 2022, '#N/A'], ['North', 'Oslo', 2023, '']];

    expect(grid({ columns: [], layout: 'tabular' }, rows)).toEqual([
      'Region | City | Sum of Sales',
      'East | Boston | 150',
      ' | NYC | 200',
      'East Total |  | 350',
      'West | LA | 220',
      ' | (blank) | #N/A',
      'West Total |  | #N/A',
      'North | Oslo | ',
      'North Total |  | ',
      'Grand Total |  | #N/A',
    ]);
  });

  it('shows values as shares, running totals and differences', () => {
    expect(
      grid({
        columns: [],
        values: [{ ...sum(3, 'Share'), showAs: { kind: 'percentOfTotal' } }],
      }).slice(1, 4),
    ).toEqual(['East | 61.40%', 'Boston | 26.32%', 'NYC | 35.09%']);

    expect(
      grid({
        rows: [0],
        values: [{ ...sum(3, 'Running'), showAs: { kind: 'runTotal', field: 2 } }],
      }),
    ).toEqual([
      'Running | Column Labels |  | ',
      'Row Labels | 2021 | 2022 | Grand Total',
      'East | 300 | 350 | ',
      'West | 150 | 220 | ',
      'Grand Total | 450 | 570 | ',
    ]);

    expect(
      grid({
        rows: [0],
        values: [
          { ...sum(3, 'Change'), showAs: { kind: 'difference', field: 2, item: 'previous' } },
        ],
      }).slice(2),
    ).toEqual(['East |  | -250 | ', 'West |  | -80 | ', 'Grand Total |  | -330 | ']);
  });

  it('shows a running total of zero before the first sale and counts a month without sales as zero in a difference, as Excel does', () => {
    expect(gapped({ kind: 'runTotal', field: 1 })).toEqual([
      'Pen | 10 | 10 | 15 | ',
      'Ink | 0 | 7 | 8 | ',
      'Cap | 4 | 4 | 4 | ',
      'Grand Total | 14 | 21 | 27 | ',
    ]);

    expect(gapped({ kind: 'difference', field: 1, item: 'previous' })).toEqual([
      'Pen |  | -10 | 5 | ',
      'Ink |  | 7 | -6 | ',
      'Cap |  | -4 | 0 | ',
      'Grand Total |  | -7 | -1 | ',
    ]);
  });

  it.each<
    [
      string,
      (showAs: PivotValue['showAs']) => readonly string[],
      PivotValue['showAs'],
      readonly string[],
    ]
  >([
    [
      'share of the previous month',
      gapped,
      { kind: 'percent', field: 1, item: 'previous' },
      [
        'Pen | 100.00% | #NULL! |  | ',
        'Ink |  |  | 14.29% | ',
        'Cap | 100.00% | #NULL! | #NULL! | ',
        'Grand Total | 100.00% | 50.00% | 85.71% | ',
      ],
    ],
    [
      'growth over the previous month',
      gapped,
      { kind: 'percentDiff', field: 1, item: 'previous' },
      [
        'Pen |  | #NULL! |  | ',
        'Ink |  |  | -85.71% | ',
        'Cap |  | #NULL! | #NULL! | ',
        'Grand Total |  | -50.00% | -14.29% | ',
      ],
    ],
    [
      'share of month 1',
      gapped,
      { kind: 'percent', field: 1, item: numberValue(1) },
      [
        'Pen | 100.00% | #NULL! | 50.00% | ',
        'Ink |  |  |  | ',
        'Cap | 100.00% | #NULL! | #NULL! | ',
        'Grand Total | 100.00% | 50.00% | 42.86% | ',
      ],
    ],
    [
      'share of the next month',
      gapped,
      { kind: 'percent', field: 1, item: 'next' },
      [
        'Pen |  | #NULL! | 100.00% | ',
        'Ink | #NULL! | 700.00% | 100.00% | ',
        'Cap |  | #NULL! |  | ',
        'Grand Total | 200.00% | 116.67% | 100.00% | ',
      ],
    ],
    [
      'difference from the next month',
      gapped,
      { kind: 'difference', field: 1, item: 'next' },
      [
        'Pen | 10 | -5 |  | ',
        'Ink | -7 | 6 |  | ',
        'Cap | 4 | 0 |  | ',
        'Grand Total | 7 | 1 |  | ',
      ],
    ],
    [
      'growth over the next month',
      gapped,
      { kind: 'percentDiff', field: 1, item: 'next' },
      [
        'Pen |  | #NULL! |  | ',
        'Ink | #NULL! | 600.00% |  | ',
        'Cap |  | #NULL! |  | ',
        'Grand Total | 100.00% | 16.67% |  | ',
      ],
    ],
    [
      'share of the row',
      gapped,
      { kind: 'percentOfRow' },
      [
        'Pen | 66.67% | 0.00% | 33.33% | 100.00%',
        'Ink | 0.00% | 87.50% | 12.50% | 100.00%',
        'Cap | 100.00% | 0.00% | 0.00% | 100.00%',
        'Grand Total | 51.85% | 25.93% | 22.22% | 100.00%',
      ],
    ],
    [
      'share of the column',
      gapped,
      { kind: 'percentOfCol' },
      [
        'Pen | 71.43% | 0.00% | 83.33% | 55.56%',
        'Ink | 0.00% | 100.00% | 16.67% | 29.63%',
        'Cap | 28.57% | 0.00% | 0.00% | 14.81%',
        'Grand Total | 100.00% | 100.00% | 100.00% | 100.00%',
      ],
    ],
    [
      'share of the total',
      gapped,
      { kind: 'percentOfTotal' },
      [
        'Pen | 37.04% | 0.00% | 18.52% | 55.56%',
        'Ink | 0.00% | 25.93% | 3.70% | 29.63%',
        'Cap | 14.81% | 0.00% | 0.00% | 14.81%',
        'Grand Total | 51.85% | 25.93% | 22.22% | 100.00%',
      ],
    ],
    [
      'index',
      gapped,
      { kind: 'index' },
      [
        'Pen | 1.2857142857142858 | 0 | 1.5 | 1',
        'Ink | 0 | 3.375 | 0.5625 | 1',
        'Cap | 1.9285714285714286 | 0 | 0 | 1',
        'Grand Total | 1 | 1 | 1 | 1',
      ],
    ],
    [
      'difference from month 1',
      gapped,
      { kind: 'difference', field: 1, item: numberValue(1) },
      [
        'Pen |  | -10 | -5 | ',
        'Ink |  | 7 | 1 | ',
        'Cap |  | -4 | -4 | ',
        'Grand Total |  | -7 | -8 | ',
      ],
    ],
    [
      'growth over month 1',
      gapped,
      { kind: 'percentDiff', field: 1, item: numberValue(1) },
      [
        'Pen |  | #NULL! | -50.00% | ',
        'Ink |  |  |  | ',
        'Cap |  | #NULL! | #NULL! | ',
        'Grand Total |  | -50.00% | -57.14% | ',
      ],
    ],
    [
      'share of a hidden month',
      hiddenGap,
      { kind: 'percent', field: 1, item: numberValue(2) },
      [
        'Pen | #N/A | #N/A | #N/A',
        'Ink | #N/A | #N/A | #N/A',
        'Cap | #N/A | #N/A | #N/A',
        'Grand Total | #N/A | #N/A | #N/A',
      ],
    ],
    [
      'difference from a hidden month',
      hiddenGap,
      { kind: 'difference', field: 1, item: numberValue(2) },
      [
        'Pen | #N/A | #N/A | #N/A',
        'Ink | #N/A | #N/A | #N/A',
        'Cap | #N/A | #N/A | #N/A',
        'Grand Total | #N/A | #N/A | #N/A',
      ],
    ],
  ])('shows the %s over months without sales the way Excel does', (_name, pivot, showAs, lines) => {
    expect(pivot(showAs)).toEqual(lines);
  });

  it(
    'shows running totals, differences and shares of an item over thousands of items within the budget',
    { tags: ['budget'] },
    () => {
      const running = longPivot({ kind: 'runTotal', field: 0 });
      const change = longPivot({ kind: 'difference', field: 0, item: 'previous' });
      const share = longPivot({ kind: 'percent', field: 0, item: numberValue(0) });
      const last = LONG_ITEMS - 1;

      expect(running.cells[last]?.[1]).toEqual(numberValue((LONG_ITEMS * (LONG_ITEMS + 1)) / 2));
      expect(change.cells[0]?.[0]).toEqual(EMPTY);
      expect(change.cells[last]?.[0]).toEqual(numberValue(1));
      expect(share.cells[last]?.[0]).toEqual(numberValue(LONG_ITEMS));
      expect(Math.max(running.spent, change.spent, share.spent)).toBeLessThan(SHOW_AS_BUDGET_MS);
    },
  );

  it('averages, spreads and counts with Excel semantics', () => {
    expect(
      grid({
        rows: [0],
        columns: [],
        values: [
          { ...sum(3, 'Average'), aggregate: 'average' },
          { ...sum(3, 'Spread'), aggregate: 'stdDev' },
          { ...sum(1, 'Cities'), aggregate: 'count' },
        ],
      }).slice(2),
    ).toEqual([
      'East | 116.66666666666667 | 76.37626158259734 | 3',
      'West | 110 | 56.568542494923804 | 2',
      'Grand Total | 114 | 61.07372593840988 | 5',
    ]);
  });

  it('multiplies, counts numbers and takes extremes and variances', () => {
    const aggregates = ['product', 'countNums', 'min', 'max', 'var', 'varp', 'stdDevp'] as const;

    expect(
      grid({
        rows: [0],
        columns: [],
        values: aggregates.map((aggregate) => ({ ...sum(3, aggregate), aggregate })),
      }).slice(2, 4),
    ).toEqual([
      'East | 1000000 | 3 | 50 | 200 | 5833.333333333333 | 3888.8888888888887 | 62.36095644623236',
      'West | 10500 | 2 | 70 | 150 | 3200 | 1600 | 40',
    ]);
  });
});

describe('pivot steps', () => {
  it('writes the pivot into cells, refreshes it from the source and undoes both', () => {
    const book = salesBook();

    expect(book.place().ok).toBe(true);
    expect(book.footprint()).toBe('A3:D7');

    expect(['A3', 'B4', 'D5', 'D7'].map((address) => book.shown(address, 'Rates'))).toEqual([
      'Sum of Sales',
      '2021',
      '350',
      '570',
    ]);

    book.type('D2', '1000');
    expect(book.shown('D7', 'Rates')).toBe('570');
    expect(book.commit({ kind: 'refreshPivot', sheet: 'Rates', name: 'sales' }).ok).toBe(true);
    expect(book.shown('D7', 'Rates')).toBe('1470');

    book.history.undo();
    expect(book.shown('D7', 'Rates')).toBe('570');

    book.history.undo();
    book.history.undo();
    expect([book.footprint(), book.shown('A3', 'Rates')]).toEqual([undefined, '']);
  });

  it(
    'changes a pivot over a wide source and lists the items of its field within the budget',
    { tags: ['budget'] },
    () => {
      const book = wideBook();

      expect(book.place().ok).toBe(true);

      const started = performance.now();
      const changed = book.place({ values: [{ ...sum(1, 'Largest'), aggregate: 'max' }] });
      const items = pivotFieldItems(book.book, book.definition, 0);
      const spent = performance.now() - started;

      expect(changed.ok).toBe(true);
      expect(items).toHaveLength(SOURCE_KEYS);
      expect(book.rates.cells.get(SOURCE_KEYS + 1, 1)).toEqual(numberValue(SOURCE_ROWS));
      expect(spent).toBeLessThan(CHANGE_BUDGET_MS);
    },
  );

  it(
    'leaves one of fifty thousand items of a field within the budget',
    { tags: ['budget'] },
    () => {
      const book = itemsBook();

      const laps = Array.from({ length: FILTER_RUNS }, () => {
        book.hide([]);
        return book.hide(book.items.slice(1));
      });

      expect([book.seen('A3', 'Rates'), book.seen('A4', 'Rates'), book.rates.cells.size]).toEqual([
        'Item 0',
        'Grand Total',
        11,
      ]);

      expect(min(laps)).toBeLessThan(CHANGE_BUDGET_MS);
    },
  );

  it('moves over its own place and gives every cell back on undo', () => {
    const book = salesBook();

    const written = (): Map<string, string> => {
      const found = new Map<string, string>();

      book.rates.cells.forEachInRange({ top: 0, left: 0, bottom: 40, right: 40 }, (row, col) => {
        const cell = formatCell({ row, col });

        found.set(cell, book.seen(cell, 'Rates'));
      });

      return found;
    };

    book.place();
    book.commit({ kind: 'setCells', sheet: 'Rates', cells: [{ row: 6, col: 4, format: '0.0' }] });

    const before = written();

    [
      { row: 2, col: 1 },
      { row: 4, col: 0 },
      { row: 3, col: 2 },
      { row: 20, col: 20 },
    ].forEach((anchor) => {
      expect(book.place(anchor).ok).toBe(true);

      const { size } = written();

      book.history.undo();

      expect([size, written(), book.formatAt(6, 4)]).toEqual([before.size, before, '0.0']);
    });
  });

  it('leaves no format behind on the cells it moves away from', () => {
    const book = salesBook();
    const values = [{ ...sum(3, 'Share'), format: '0.00%' }];

    book.place({ row: 2, col: 0 }, { values });

    const held = book.formatAt(4, 1);

    book.place({ row: 20, col: 5 }, { values });

    expect([held, book.formatAt(4, 1), book.formatAt(22, 6)]).toEqual([
      '0.00%',
      'General',
      '0.00%',
    ]);
  });

  it.each([
    ['turned around', { top: 10, left: 0, bottom: 5, right: 2 }],
    ['as large as the sheet', { top: 0, left: 0, bottom: 1_048_575, right: 16_383 }],
  ])('leaves the sheet when its saved place is %s', (_, place) => {
    const book = salesBook();

    book.place();

    const pivot = book.book.pivots.get(book.rates, 'Sales');

    if (pivot === undefined) {
      throw new Error('the pivot is not on the sheet');
    }

    book.commit({
      kind: 'putPivot',
      sheet: 'Rates',
      name: 'Sales',
      pivot: { anchor: pivot.anchor, definition: pivot.definition, footprint: place },
    });

    const removed = book.commit({
      kind: 'setPivot',
      sheet: 'Rates',
      name: 'Sales',
      pivot: undefined,
    });

    expect([removed.ok, book.book.pivots.get(book.rates, 'Sales')]).toEqual([true, undefined]);
  });

  it('moves with lines, grows its source and refuses lines that cut through it', () => {
    const book = salesBook();

    book.place();
    expect(book.insert('1', 2, 'Rates').ok).toBe(true);
    expect(book.footprint()).toBe('A5:D9');

    expect(book.insert('6', 1, 'Rates')).toEqual({ ok: false, reason: 'pivot-overlap' });
    expect(book.remove('B', 1, 'Rates')).toEqual({ ok: false, reason: 'pivot-overlap' });

    book.insert('3');
    book.type('A3', 'North');
    book.type('D3', '5');
    book.commit({ kind: 'refreshPivot', sheet: 'Rates', name: 'Sales' });
    expect(book.shown('A8', 'Rates')).toBe('North');

    book.commit({ kind: 'renameSheet', from: 'Sheet1', to: 'Data' });
    expect(book.commit({ kind: 'refreshPivot', sheet: 'Rates', name: 'Sales' }).ok).toBe(true);

    expect(book.remove('5', 6, 'Rates').ok).toBe(true);
    expect(book.footprint()).toBeUndefined();

    book.history.undo();
    expect(book.footprint()).toBe('A5:E10');
  });

  it('drops the formats of its previous layout when the definition changes', () => {
    const book = salesBook();
    const share = { ...sum(3, 'Sum of Sales'), showAs: { kind: 'percentOfTotal' as const } };

    book.place({ row: 2, col: 0 }, { columns: [], values: [share] });

    expect(book.shown('B5', 'Rates')).toMatch(/%$/u);

    book.place({ row: 2, col: 0 }, { columns: [] });

    expect(book.shown('B5', 'Rates')).not.toMatch(/%$/u);
  });

  it('fits the columns it covers on every update and gives the widths back on undo', () => {
    const book = salesBook();
    const widths = () => [0, 1, 2].map((col) => book.rates.layout.cols.get(col)?.size);

    book.place({ row: 2, col: 0 }, { columns: [], autofit: true });

    expect(widths()).toEqual([13, 14, undefined]);

    book.type('A2', 'Northern Territories');
    book.commit({ kind: 'refreshPivot', sheet: 'Rates', name: 'Sales' });

    expect(widths()).toEqual([22, 14, undefined]);

    book.place({ row: 2, col: 0 }, { columns: [], autofit: false });
    book.type('A2', 'East');
    book.commit({ kind: 'refreshPivot', sheet: 'Rates', name: 'Sales' });

    expect(widths()).toEqual([22, 14, undefined]);

    book.history.undo();
    book.history.undo();
    book.history.undo();
    book.history.undo();

    expect(widths()).toEqual([13, 14, undefined]);

    book.history.undo();
    book.history.undo();

    expect(widths()).toEqual([undefined, undefined, undefined]);
  });

  it('refuses edits to its cells but lets them be formatted', () => {
    const book = salesBook();

    book.place();

    expect(() => {
      book.type('B5', '1', 'Rates');
    }).toThrow('pivot-output');

    expect(
      book.commit({
        kind: 'setCells',
        sheet: 'Rates',
        cells: [{ row: 4, col: 1, format: '0.0' }],
      }).ok,
    ).toBe(true);

    expect(book.shown('B5', 'Rates')).toBe('300.0');
    expect(book.commit({ kind: 'refreshPivot', sheet: 'Rates', name: 'Sales' }).ok).toBe(true);
    expect(book.shown('B5', 'Rates')).toBe('300.0');

    book.history.undo();
    book.history.undo();
    book.history.undo();
    expect(book.footprint()).toBeUndefined();

    book.type('B5', '1', 'Rates');
    expect(book.shown('B5', 'Rates')).toBe('1');
  });

  it('never covers cells that hold data, when placed and when a refresh grows it', () => {
    const book = salesBook();

    book.place();
    book.type('A8', 'note', 'Rates');
    book.type('A6', 'North');

    expect(book.commit({ kind: 'refreshPivot', sheet: 'Rates', name: 'Sales' })).toEqual({
      ok: false,
      reason: 'pivot-overlap',
    });

    expect([book.footprint(), book.shown('A8', 'Rates')]).toEqual(['A3:D7', 'note']);

    book.type('A8', '', 'Rates');

    expect(book.commit({ kind: 'refreshPivot', sheet: 'Rates', name: 'Sales' }).ok).toBe(true);
    expect([book.footprint(), book.shown('A7', 'Rates')]).toEqual(['A3:D8', 'North']);

    book.type('G2', '=1+1', 'Rates');

    expect(
      book.commit({
        kind: 'setPivot',
        sheet: 'Rates',
        name: 'Other',
        pivot: {
          anchor: { row: 0, col: 5 },
          definition: definitionOf({ kind: 'range', sheet: 'Sheet1', range: rangeAt('A1:D6') }, {}),
        },
      }),
    ).toEqual({ ok: false, reason: 'pivot-overlap' });

    expect(book.shown('G2', 'Rates')).toBe('2');
  });

  it('covers cells that only carry a format', () => {
    const book = salesBook();

    book.place();
    book.commit({ kind: 'setCells', sheet: 'Rates', cells: [{ row: 7, col: 0, format: '0.0' }] });
    book.type('A6', 'North');

    expect(book.commit({ kind: 'refreshPivot', sheet: 'Rates', name: 'Sales' }).ok).toBe(true);
    expect(book.footprint()).toBe('A3:D8');
  });

  it('refuses a pivot inside its own source and a table over a pivot', () => {
    const book = salesBook();

    expect(
      book.commit({
        kind: 'setPivot',
        sheet: 'Sheet1',
        name: 'Inside',
        pivot: {
          anchor: { row: 9, col: 0 },
          definition: definitionOf(
            { kind: 'range', sheet: 'Sheet1', range: rangeAt('A1:D20') },
            { rows: [0] },
          ),
        },
      }),
    ).toEqual({ ok: false, reason: 'pivot-overlap' });

    book.place();

    expect(book.table('A1:D5', undefined, 'Rates')).toEqual({
      ok: false,
      reason: 'pivot-overlap',
    });

    expect(book.table('F7:G9', undefined, 'Rates').ok).toBe(true);
  });

  it('follows its source table through a rename and the undo of the rename', () => {
    const book = salesBook();

    book.table('A1:D6', { name: 'Orders' });

    expect(
      book.commit({
        kind: 'setPivot',
        sheet: 'Rates',
        name: 'Sales',
        pivot: {
          anchor: { row: 2, col: 0 },
          definition: definitionOf({ kind: 'table', name: 'Orders' }, { rows: [0] }),
        },
      }).ok,
    ).toBe(true);

    expect(book.commit({ kind: 'renameTable', from: 'orders', to: 'Deals' }).ok).toBe(true);

    book.type('D2', '1000');

    expect(book.commit({ kind: 'refreshPivot', sheet: 'Rates', name: 'Sales' }).ok).toBe(true);
    expect(book.shown('D7', 'Rates')).toBe('1470');

    book.history.undo();
    book.history.undo();
    book.history.undo();

    expect(book.commit({ kind: 'refreshPivot', sheet: 'Rates', name: 'Sales' }).ok).toBe(true);
    expect(book.shown('D7', 'Rates')).toBe('570');
  });

  it('refuses pivots over other pivots and fields the source does not have', () => {
    const book = salesBook();

    book.place();

    expect(
      book.commit({
        kind: 'setPivot',
        sheet: 'Rates',
        name: 'Other',
        pivot: {
          anchor: { row: 4, col: 2 },
          definition: definitionOf({ kind: 'range', sheet: 'Sheet1', range: rangeAt('A1:D6') }, {}),
        },
      }),
    ).toEqual({ ok: false, reason: 'pivot-overlap' });

    expect(book.place({ row: 2, col: 0 }, { rows: [7] })).toEqual({
      ok: false,
      reason: 'invalid-pivot',
    });
  });
});
