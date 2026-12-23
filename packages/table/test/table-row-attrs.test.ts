import { afterEach, describe, expect, it } from 'vite-plus/test';
import type { NuiTableRowRef } from '../src';
import { TableDriver, type TableMountOptions } from './drivers/table';
import { staff, STAFF_COLUMNS, type Staff } from './support/staff';

const mounted: Array<{ unmount(): void }> = [];
const PERSON = 'https://schema.org/Person';

const markStaff = ({ row, pinned }: NuiTableRowRef<Staff>) => ({
  itemscope: true,
  itemtype: PERSON,
  class: pinned ? 'app-total' : `app-row-${row.id}`,
  role: 'presentation',
  'aria-rowindex': 999,
});

const mountStaff = (options: Partial<TableMountOptions<Staff>> = {}): TableDriver<Staff> => {
  const grid = TableDriver.mount<Staff>({
    columns: STAFF_COLUMNS,
    rows: staff(100),
    config: { locale: 'ru-RU' },
    width: 600,
    ...options,
  });

  mounted.push(grid);
  return grid;
};

afterEach(() => {
  for (const grid of mounted.splice(0)) {
    grid.unmount();
  }
});

describe('NuiTable row attrs', () => {
  it('leaves the rows as they are without the callback', async () => {
    const grid = mountStaff();

    await grid.settle();

    expect(grid.rowAttr(0, 'itemtype')).toBeUndefined();
    expect(grid.rowAttr(0, 'role')).toBe('row');
  });

  it('puts the attrs a row asks for on its tr and keeps the grid semantics over them', async () => {
    const grid = mountStaff({ props: { rowAttrs: markStaff } });

    await grid.settle();

    expect(grid.rowAttr(0, 'itemtype')).toBe(PERSON);
    expect(grid.rowAttr(0, 'itemscope')).toBe('');
    expect(grid.rowClasses(0)).toEqual(expect.arrayContaining(['app-row-0', 'nui-table__row']));
    expect(grid.rowAttr(0, 'role')).toBe('row');
    expect(grid.rowAttr(3, 'aria-rowindex')).not.toBe('999');
    expect(grid.rowClasses(3)).toContain('app-row-3');
  });

  it('marks pinned rows and tells the callback that they are pinned', async () => {
    const grid = mountStaff({
      props: { pinnedRows: staff(202).slice(200), rowAttrs: markStaff },
    });

    await grid.settle();

    expect(grid.rowClasses(0)).toContain('app-total');
    expect(grid.rowClasses(1)).toContain('app-total');
    expect(grid.rowAttr(1, 'itemtype')).toBe(PERSON);
    expect(grid.rowClasses(2)).toContain('app-row-0');
  });

  it('moves the attrs with the rows when the window scrolls and drops the old ones', async () => {
    const grid = mountStaff({ rows: staff(1000), props: { rowAttrs: markStaff } });

    await grid.settle();

    const before = grid.rowElements;

    await grid.scroll({ top: 4000 });

    const shown = grid.renderedRows.filter((position) => position > 0);

    expect(shown.length).toBeGreaterThan(0);
    expect(grid.rowElements.some((row) => before.includes(row))).toBe(true);

    expect(
      shown.map((position) => grid.rowClasses(position).includes(`app-row-${position}`)),
    ).toEqual(shown.map(() => true));

    expect(
      shown.map((position) =>
        grid.rowClasses(position).filter((name) => name.startsWith('app-row-')),
      ),
    ).toEqual(shown.map((position) => [`app-row-${position}`]));
  });

  it('reads the attrs again when the callback is replaced and removes them with it', async () => {
    const grid = mountStaff({ props: { rowAttrs: markStaff } });

    await grid.settle();
    await grid.receive({ rowAttrs: ({ row }) => ({ lang: row.id === 1 ? 'en' : undefined }) });

    expect(grid.rowAttr(1, 'lang')).toBe('en');
    expect(grid.rowAttr(0, 'lang')).toBeUndefined();
    expect(grid.rowAttr(1, 'itemtype')).toBeUndefined();

    await grid.receive({ rowAttrs: undefined });

    expect(grid.rowAttr(1, 'lang')).toBeUndefined();
  });

  it('leaves group rows without the attrs of data rows', async () => {
    const grid = mountStaff({ groupBy: ['city'], props: { rowAttrs: markStaff } });

    await grid.settle();

    expect(grid.rowAttr(0, 'itemtype')).toBeUndefined();
    expect(grid.rowAttr(0, 'role')).toBe('row');
  });
});
