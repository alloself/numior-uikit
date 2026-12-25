import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';
import { TableDriver, type TableMountOptions } from './drivers/table';
import { CHAR_WIDTH } from './harness/text-canvas';
import { LINE_HEIGHT, installTextLines, type TextLines } from './harness/text-lines';
import { people, PEOPLE_COLUMNS, type Person } from './support/people';

const LONG = 'Quarterly revenue of the northern region';

const HALF = Math.ceil(LONG.length / 2) * CHAR_WIDTH;

const mounted: TableDriver<Person>[] = [];

const mountPeople = (options: Partial<TableMountOptions<Person>> = {}): TableDriver<Person> => {
  const grid = TableDriver.mount<Person>({
    columns: PEOPLE_COLUMNS,
    rows: people(5),
    ...options,
  });

  mounted.push(grid);
  return grid;
};

describe('NuiTable fit height', () => {
  let lines: TextLines | undefined;

  beforeEach(() => {
    lines = installTextLines();
  });

  afterEach(() => {
    for (const grid of mounted.splice(0)) {
      grid.unmount();
    }

    lines?.restore();
  });

  it('measures every wrapped text in one layout and leaves nothing on the page', async () => {
    const grid = mountPeople();

    await grid.settle();

    const sizes = grid.wrappedSizes([
      { text: 'Up', width: HALF },
      { text: LONG, width: HALF },
      { text: `${LONG}\nUp`, width: HALF },
      { text: '', width: HALF },
    ]);

    expect(sizes).toEqual([
      { lines: 1, height: LINE_HEIGHT },
      { lines: 2, height: 2 * LINE_HEIGHT },
      { lines: 3, height: 3 * LINE_HEIGHT },
      { lines: 1, height: LINE_HEIGHT },
    ]);

    expect(lines?.layouts).toBe(1);
    expect(grid.gauges).toBe(0);
  });

  it('has no answer where text has no layout', async () => {
    lines?.restore();

    const grid = mountPeople();

    await grid.settle();

    expect(grid.wrappedSizes([{ text: LONG, width: HALF }])).toBeUndefined();
  });

  it('offers the height of a row to the app before a double click resets it', async () => {
    const grid = mountPeople({
      props: { rowHeaders: { resizable: true } },
      rowHeights: { 0: 64, 1: 64 },
      onRowFit: ({ key, preventDefault }) => {
        if (key !== '1') {
          return;
        }

        preventDefault();
      },
    });

    await grid.settle();
    await grid.resetRowHeight(0);
    await grid.resetRowHeight(1);
    await grid.resetRowHeight(2);

    expect(grid.rowFits).toEqual(['0', '1', '2']);
    expect(grid.rowHeights).toEqual({ 1: 64 });
    expect(grid.rowResizes).toEqual([[{ key: '0', height: undefined }]]);
  });
});
