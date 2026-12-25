import { describe, expect, it } from 'vite-plus/test';
import {
  SheetChartForm,
  SheetChartMark,
  SheetChartRole,
  SheetChartSeriesAxis,
  chartDataRange,
  chartFormOf,
  chartInForm,
  chartOfRange,
  chartRoles,
  createWorkbook,
  numberValue,
  printFormula,
  textValue,
  withRole,
  type FormulaNode,
  type Sheet,
  type SheetChart,
  type Workbook,
} from '../src/core';

type Row = readonly (string | number | undefined)[];

type Look = readonly [mark: SheetChartMark | undefined, axis: SheetChartSeriesAxis | undefined];

interface Scene {
  readonly book: Workbook;
  readonly sheet: Sheet;
}

const DAY = 46_000;

const LOST: FormulaNode = { kind: 'error', code: '#REF!' };

const looks = (chart: SheetChart): readonly Look[] =>
  chart.series.map(({ mark, axis }) => [mark, axis]);

const sceneOf = (
  rows: readonly Row[],
  dates: readonly (readonly [number, number])[] = [],
): Scene => {
  const book = createWorkbook();
  const sheet = book.addSheet('Sales');

  rows.forEach((row, rowIndex) => {
    row.forEach((value, colIndex) => {
      if (value === undefined) {
        return;
      }

      sheet.cells.set(
        rowIndex,
        colIndex,
        typeof value === 'number' ? numberValue(value) : textValue(value),
      );
    });
  });

  for (const [row, col] of dates) {
    sheet.formats.set(row, col, book.formats.id('dd.mm.yyyy'));
  }
  return { book, sheet };
};

const place = (node: FormulaNode | string | undefined): string | undefined =>
  node === undefined || typeof node === 'string'
    ? node
    : printFormula(node).replaceAll('$', '').replace('Sales!', '');

const builtIn = ({ book, sheet }: Scene, form: SheetChartForm): SheetChart => {
  const range = chartDataRange(sheet.cells, { top: 1, left: 1, bottom: 1, right: 1 });
  const chart = range === undefined ? undefined : chartOfRange({ book, sheet, range }, form);

  if (chart === undefined) {
    throw new Error(`no ${form} chart`);
  }
  return chart;
};

const valuesOf = (chart: SheetChart | undefined): (string | undefined)[] =>
  (chart?.series ?? []).map((series) => place(series.values));

const quotesOf = (chart: SheetChart): (string | undefined)[][] =>
  chart.series.map((series) => [series.quote ?? series.mark, place(series.values), series.axis]);

const bubbleOf = (chart: SheetChart): (string | undefined)[][] =>
  chart.series.map(({ name, categories, values, sizes }) =>
    [name, categories, values, sizes].map(place),
  );

const ADS: readonly Row[] = [
  ['Ad', 'Price', 'Rate', 'Budget', 'Clicks'],
  ['a', 10, 1, 300, 5],
  ['b', 20, 2, 500, 9],
  ['c', 30, 3, 400, 7],
  ['d', 40, 4, 200, 2],
];

const CANDLES: readonly Row[] = [
  ['Day', 'Open', 'High', 'Low', 'Close', 'Volume'],
  [DAY, 10, 14, 9, 12, 900],
  [DAY + 1, 12, 13, 8, 9, 700],
  [DAY + 2, 9, 11, 9, 11, 800],
];

const CANDLE_DATES = [
  [1, 0],
  [2, 0],
  [3, 0],
] as const;

describe('chart forms of a range', () => {
  it('takes a column of dates as labels and leaves a column of remarks out', () => {
    const scene = sceneOf(
      [
        ['Day', 'Income', 'Note'],
        [DAY, 10, 'x'],
        [DAY + 1, 20, 'y'],
        [DAY + 2, 30, 'z'],
      ],
      CANDLE_DATES,
    );

    const chart = builtIn(scene, SheetChartForm.Line);

    expect(valuesOf(chart)).toEqual(['B2:B4']);
    expect(place(chart.series[0]?.categories)).toBe('A2:A4');
  });

  it('finds a column of dates past the row numbers and leaves the numbering out', () => {
    const scene = sceneOf(
      [
        ['No', 'Day', 'Income'],
        [1, DAY, 10],
        [2, DAY + 1, 20],
        [3, DAY + 2, 30],
        [4, DAY + 3, 5],
      ],
      [
        [1, 1],
        [2, 1],
        [3, 1],
        [4, 1],
      ],
    );

    const line = builtIn(scene, SheetChartForm.Line);
    const bubble = builtIn(scene, SheetChartForm.Bubble);

    expect(valuesOf(line)).toEqual(['C2:C5']);
    expect(place(line.series[0]?.categories)).toBe('B2:B5');
    expect(bubbleOf(bubble)).toEqual([['C1', 'B2:B5', 'C2:C5', undefined]]);
  });

  it('starts a dated table at its first date when the first number is missing', () => {
    const scene = sceneOf(
      [
        ['Day', 'Income'],
        [DAY, 'n/a'],
        [DAY + 1, 20],
        [DAY + 2, 30],
        [DAY + 3, 40],
      ],
      [...CANDLE_DATES, [4, 0]],
    );

    const chart = builtIn(scene, SheetChartForm.Line);

    expect(valuesOf(chart)).toEqual(['B2:B5']);
    expect(place(chart.series[0]?.name)).toBe('B1');
  });

  it('keeps a column of durations as numbers', () => {
    const { book, sheet } = sceneOf([
      ['Task', 'Spent'],
      ['a', 0.25],
      ['b', 0.5],
      ['c', 1.5],
    ]);

    for (const row of [1, 2, 3]) {
      sheet.formats.set(row, 1, book.formats.id('[h]:mm'));
    }

    expect(valuesOf(builtIn({ book, sheet }, SheetChartForm.Column))).toEqual(['B2:B4']);
  });

  it('takes a row of dates above the numbers as names of the series', () => {
    const scene = sceneOf(
      [
        ['City', DAY, DAY + 31],
        ['a', 1, 2],
        ['b', 3, 4],
        ['c', 5, 6],
      ],
      [
        [0, 1],
        [0, 2],
      ],
    );

    const chart = builtIn(scene, SheetChartForm.Column);

    expect(valuesOf(chart)).toEqual(['B2:B4', 'C2:C4']);
    expect(chart.series.map(({ name }) => place(name))).toEqual(['B1', 'C1']);
  });

  it('keeps numbers of a sheet with nothing but dates', () => {
    const scene = sceneOf(
      [[DAY], [DAY + 1]],
      [
        [0, 0],
        [1, 0],
      ],
    );

    const range = { top: 0, left: 0, bottom: 1, right: 0 };

    expect(valuesOf(chartOfRange({ ...scene, range }, SheetChartForm.Line))).toEqual(['A1:A2']);
  });

  it('builds bubbles from three columns: across, up and the size', () => {
    const chart = builtIn(sceneOf(ADS), SheetChartForm.Bubble);

    expect(bubbleOf(chart)).toEqual([['C1', 'B2:B5', 'C2:C5', 'D2:D5']]);
    expect(chart.legend).toBe(false);
  });

  it('puts dates across for bubbles and draws equal circles without a third column', () => {
    const scene = sceneOf(
      [
        ['Day', 'Rate'],
        [DAY, 1],
        [DAY + 1, 2],
        [DAY + 2, 3],
      ],
      CANDLE_DATES,
    );

    expect(bubbleOf(builtIn(scene, SheetChartForm.Bubble))).toEqual([
      ['B1', 'A2:A4', 'B2:B4', undefined],
    ]);
  });

  it('finds the prices and the volume by the numbers whatever their order', () => {
    const [head = [], ...days] = CANDLES;

    const volumeFirst = [head, ...days].map(([day, ...rest]) => [
      day,
      rest.at(-1),
      ...rest.slice(0, -1),
    ]);

    expect(quotesOf(builtIn(sceneOf(CANDLES, CANDLE_DATES), SheetChartForm.Stock))).toEqual([
      ['column', 'F2:F4', undefined],
      ['open', 'B2:B4', 'secondary'],
      ['high', 'C2:C4', 'secondary'],
      ['low', 'D2:D4', 'secondary'],
      ['close', 'E2:E4', 'secondary'],
    ]);

    expect(quotesOf(builtIn(sceneOf(volumeFirst, CANDLE_DATES), SheetChartForm.Stock))).toEqual([
      ['column', 'B2:B4', undefined],
      ['open', 'C2:C4', 'secondary'],
      ['high', 'D2:D4', 'secondary'],
      ['low', 'E2:E4', 'secondary'],
      ['close', 'F2:F4', 'secondary'],
    ]);
  });

  it('finds the prices past an extra column and a row that breaks them', () => {
    const scene = sceneOf(
      [
        ['Day', 'Open', 'High', 'Low', 'Close', 'Adjusted', 'Volume'],
        [DAY, 0, 0, 0, 318, 11, 0],
        [DAY + 1, 12, 13, 8, 9, 8, 700],
        [DAY + 2, 9, 11, 9, 11, 10, 800],
        [DAY + 3, 11, 12, 10, 10, 9, 600],
      ],
      [...CANDLE_DATES, [4, 0]],
    );

    expect(quotesOf(builtIn(scene, SheetChartForm.Stock))).toEqual([
      ['column', 'G2:G5', undefined],
      ['open', 'B2:B5', 'secondary'],
      ['high', 'C2:C5', 'secondary'],
      ['low', 'D2:D5', 'secondary'],
      ['close', 'E2:E5', 'secondary'],
    ]);
  });

  it('reads three columns as high, low and close on one scale', () => {
    const scene = sceneOf([
      ['Day', 'High', 'Low', 'Close'],
      ['Mon', 14, 9, 12],
      ['Tue', 13, 8, 9],
      ['Wed', 15, 9, 10],
    ]);

    expect(quotesOf(builtIn(scene, SheetChartForm.Stock))).toEqual([
      ['high', 'B2:B4', undefined],
      ['low', 'C2:C4', undefined],
      ['close', 'D2:D4', undefined],
    ]);
  });

  it('draws the last column as a line and gives it a scale of its own when the numbers are far apart', () => {
    const far = sceneOf([
      ['Month', 'Income', 'Costs', 'Margin'],
      ['Jan', 1200, 800, 0.3],
      ['Feb', 1500, 900, 0.4],
      ['Mar', 1400, 700, 0.5],
      ['Apr', 1600, 950, 0.4],
    ]);

    const near = sceneOf(ADS.map(([ad, price, , , clicks]) => [ad, price, clicks]));

    expect(looks(builtIn(far, SheetChartForm.Combo))).toEqual([
      [SheetChartMark.Column, undefined],
      [SheetChartMark.Column, undefined],
      [SheetChartMark.Line, SheetChartSeriesAxis.Secondary],
    ]);

    expect(looks(builtIn(near, SheetChartForm.Combo))).toEqual([
      [SheetChartMark.Column, undefined],
      [SheetChartMark.Line, undefined],
    ]);
  });

  it('refuses a form that has too few columns of numbers', () => {
    const { book, sheet } = sceneOf(ADS.map((row) => row.slice(0, 2)));
    const range = { top: 0, left: 0, bottom: 4, right: 1 };

    const built = [SheetChartForm.Bubble, SheetChartForm.Combo, SheetChartForm.Stock].map((form) =>
      chartOfRange({ book, sheet, range }, form),
    );

    expect(built).toEqual([undefined, undefined, undefined]);
  });
});

describe('columns of a chart', () => {
  it('offers every column of numbers next to the data and swaps two roles', () => {
    const { book, sheet } = sceneOf(ADS);
    const chart = builtIn({ book, sheet }, SheetChartForm.Bubble);
    const roles = chartRoles(book, sheet, chart);

    if (roles === undefined) {
      throw new Error('no columns');
    }

    expect(roles.lanes).toEqual([1, 2, 3, 4]);

    expect(bubbleOf(withRole(chart, roles, SheetChartRole.Size, 4))).toEqual([
      ['C1', 'B2:B5', 'C2:C5', 'E2:E5'],
    ]);

    expect(bubbleOf(withRole(chart, roles, SheetChartRole.Y, 3))).toEqual([
      ['D1', 'B2:B5', 'D2:D5', 'C2:C5'],
    ]);

    expect(bubbleOf(withRole(chart, roles, SheetChartRole.Size, undefined))).toEqual([
      ['C1', 'B2:B5', 'C2:C5', undefined],
    ]);
  });

  it('takes the volume off a stock chart and leaves the prices on one scale', () => {
    const { book, sheet } = sceneOf(CANDLES, CANDLE_DATES);
    const chart = builtIn({ book, sheet }, SheetChartForm.Stock);
    const roles = chartRoles(book, sheet, chart);

    if (roles === undefined) {
      throw new Error('no columns');
    }

    const next = withRole(chart, roles, SheetChartRole.Volume, undefined);

    expect(quotesOf(next)).toEqual([
      ['open', 'B2:B4', undefined],
      ['high', 'C2:C4', undefined],
      ['low', 'D2:D4', undefined],
      ['close', 'E2:E4', undefined],
    ]);

    expect(place(next.series[0]?.categories)).toBe('A2:A4');
  });

  it('gives a taken column to an empty role, only a required price keeps it too', () => {
    const { book, sheet } = sceneOf(CANDLES, CANDLE_DATES);
    const chart = builtIn({ book, sheet }, SheetChartForm.Stock);

    const after = (
      from: SheetChart,
      role: SheetChartRole,
      lane: number | undefined,
    ): SheetChart => {
      const roles = chartRoles(book, sheet, from);

      if (roles === undefined) {
        throw new Error('no columns');
      }
      return withRole(from, roles, role, lane);
    };

    const closed = after(chart, SheetChartRole.Open, undefined);
    const fromVolume = after(closed, SheetChartRole.Open, 5);
    const fromHigh = after(closed, SheetChartRole.Open, 2);

    expect(quotesOf(fromVolume)).toEqual([
      ['open', 'F2:F4', undefined],
      ['high', 'C2:C4', undefined],
      ['low', 'D2:D4', undefined],
      ['close', 'E2:E4', undefined],
    ]);

    expect(chartRoles(book, sheet, fromHigh)?.picks).toEqual(
      new Map([
        [SheetChartRole.Volume, 5],
        [SheetChartRole.Open, 2],
        [SheetChartRole.High, 2],
        [SheetChartRole.Low, 3],
        [SheetChartRole.Close, 4],
      ]),
    );
  });

  it('works along rows when the data is wider than tall', () => {
    const { book, sheet } = sceneOf([
      ['', 'a', 'b', 'c', 'd', 'e'],
      ['Price', 1, 2, 3, 4, 5],
      ['Rate', 5, 6, 7, 8, 9],
      ['Budget', 9, 8, 7, 6, 5],
    ]);

    const chart = builtIn({ book, sheet }, SheetChartForm.Bubble);

    expect(bubbleOf(chart)).toEqual([['A3', 'B2:F2', 'B3:F3', 'B4:F4']]);
    expect(chartRoles(book, sheet, chart)?.lanes).toEqual([1, 2, 3]);
  });

  it('keeps the other roles when the column of one is gone', () => {
    const { book, sheet } = sceneOf(CANDLES, CANDLE_DATES);
    const chart = builtIn({ book, sheet }, SheetChartForm.Stock);

    const broken: SheetChart = {
      ...chart,
      series: chart.series.map((series) =>
        series.quote === 'high' ? { ...series, name: LOST, values: LOST } : series,
      ),
    };

    const roles = chartRoles(book, sheet, broken);

    if (roles === undefined) {
      throw new Error('no columns');
    }

    const volumeOff = withRole(broken, roles, SheetChartRole.Volume, undefined);
    const mended = withRole(broken, roles, SheetChartRole.High, 2);

    expect(roles.picks.has(SheetChartRole.High)).toBe(false);
    expect(roles.lanes).toEqual([0, 1, 2, 3, 4, 5]);
    expect(volumeOff.series.map(({ quote }) => quote)).toEqual(['open', 'high', 'low', 'close']);
    expect(quotesOf(mended)).toEqual(quotesOf(chart));
    expect(chartInForm(book, sheet, broken, SheetChartForm.Column)?.kind).toBe('column');
  });

  it('offers the columns of the sheet the data stands on', () => {
    const { book, sheet } = sceneOf(ADS);
    const other = book.addSheet('Charts');
    const chart = builtIn({ book, sheet }, SheetChartForm.Column);
    const bubble = chartInForm(book, other, chart, SheetChartForm.Bubble);

    if (bubble === undefined) {
      throw new Error('no bubble chart');
    }

    const roles = chartRoles(book, other, bubble);
    const combo = chartInForm(book, other, chart, SheetChartForm.Combo);

    expect(roles?.sheet).toBe(sheet);
    expect(roles?.lanes).toEqual([1, 2, 3, 4]);
    expect(combo?.series.at(-1)?.axis).toBe(SheetChartSeriesAxis.Secondary);
  });

  it('has no columns to offer for a plain chart', () => {
    const { book, sheet } = sceneOf(ADS);

    expect(
      chartRoles(book, sheet, builtIn({ book, sheet }, SheetChartForm.Column)),
    ).toBeUndefined();
  });
});

describe('another form of a chart', () => {
  it('goes from columns to every form and back without losing the title', () => {
    const { book, sheet } = sceneOf(ADS);
    const chart = { ...builtIn({ book, sheet }, SheetChartForm.Column), title: 'Ads' };

    for (const form of Object.values(SheetChartForm)) {
      const next = chartInForm(book, sheet, chart, form);

      if (next === undefined) {
        throw new Error(`no ${form} chart`);
      }

      const back = chartInForm(book, sheet, next, SheetChartForm.Column);

      expect([chartFormOf(next), next.title, back?.title]).toEqual([form, 'Ads', 'Ads']);
      expect(back?.series.every(({ mark, quote, sizes }) => !mark && !quote && !sizes)).toBe(true);
    }
  });

  it('brings every column and the labels back after bubbles and prices', () => {
    const ads = sceneOf(ADS);
    const prices = sceneOf(CANDLES, CANDLE_DATES);

    const scenes = [
      { scene: ads, form: SheetChartForm.Bubble },
      { scene: prices, form: SheetChartForm.Bubble },
      { scene: prices, form: SheetChartForm.Stock },
    ];

    for (const { scene, form } of scenes) {
      const { book, sheet } = scene;
      const chart = builtIn(scene, SheetChartForm.Column);
      const next = chartInForm(book, sheet, chart, form);

      const back =
        next === undefined ? undefined : chartInForm(book, sheet, next, SheetChartForm.Column);

      expect(back?.series).toEqual(chart.series);
      expect(back?.legend).toBe(chart.legend);
    }
  });

  it('puts the line on a scale of its own when the columns are shares of the whole', () => {
    const { book, sheet } = sceneOf(ADS.map(([ad, price, , , clicks]) => [ad, price, clicks]));

    const chart: SheetChart = {
      ...builtIn({ book, sheet }, SheetChartForm.Column),
      stacking: 'percent',
    };

    const combo = chartInForm(book, sheet, chart, SheetChartForm.Combo);

    expect(combo?.series.at(-1)?.axis).toBe(SheetChartSeriesAxis.Secondary);
  });

  it('refuses a form the data of the chart cannot fill', () => {
    const { book, sheet } = sceneOf(ADS.map((row) => row.slice(0, 2)));
    const chart = builtIn({ book, sheet }, SheetChartForm.Column);

    expect(chartInForm(book, sheet, chart, SheetChartForm.Combo)).toBeUndefined();
    expect(chartInForm(book, sheet, chart, SheetChartForm.Stock)).toBeUndefined();
    expect(chartInForm(book, sheet, chart, SheetChartForm.Radar)?.kind).toBe('radar');
  });
});
