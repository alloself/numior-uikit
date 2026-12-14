import { afterEach, describe, expect, expectTypeOf, it } from 'vite-plus/test';
import type { NuiTableColumn, NuiTableField } from '../src';
import { TableDriver } from './drivers/table';
import type { Person } from './support/people';

interface Sku {
  readonly code: string;
  readonly price: number | null;
}

const SKU_COLUMNS: readonly NuiTableColumn<Sku>[] = [
  { key: 'code', label: 'Артикул', type: 'text', width: 120, value: 'code' },
  { key: 'price', label: 'Цена', type: 'number', width: 120, value: 'price' },
];

const mounted: Array<{ unmount(): void }> = [];

const mountSkus = (rows: readonly Sku[]): TableDriver<Sku> => {
  const grid = TableDriver.mount<Sku>({
    columns: SKU_COLUMNS,
    rows,
    config: { locale: 'ru-RU' },
  });

  mounted.push(grid);
  return grid;
};

const columnTexts = (
  grid: TableDriver<Sku>,
  col: number,
  count: number,
): Array<string | undefined> =>
  Array.from({ length: count }, (_, position) => grid.cellText(position, col));

afterEach(() => {
  for (const grid of mounted.splice(0)) {
    grid.unmount();
  }
});

describe('NuiTable column value', () => {
  it('offers only the fields whose type fits the column', () => {
    expectTypeOf<NuiTableField<Person, string>>().toEqualTypeOf<
      'name' | 'city' | 'note' | 'team'
    >();

    expectTypeOf<NuiTableField<Person, number>>().toEqualTypeOf<'id' | 'salary'>();
    expectTypeOf<NuiTableField<Person, Date | number>>().toEqualTypeOf<'id' | 'salary' | 'hired'>();
    expectTypeOf<NuiTableField<Person, boolean>>().toEqualTypeOf<'remote'>();
  });

  it('reads cells by the field key and sorts the column by it', async () => {
    const grid = mountSkus([
      { code: 'B-2', price: 30 },
      { code: 'A-1', price: 20 },
      { code: 'C-3', price: null },
    ]);

    await grid.settle();

    expect(columnTexts(grid, 0, 3)).toEqual(['B-2', 'A-1', 'C-3']);
    expect(columnTexts(grid, 1, 3)).toEqual(['30', '20', '']);

    await grid.sortBy(1);

    expect(columnTexts(grid, 0, 3)).toEqual(['A-1', 'B-2', 'C-3']);
  });

  it('shows a field of another type as an empty cell instead of passing it to the column', async () => {
    const rows: Sku[] = JSON.parse(
      '[{ "code": 7, "price": "10" }, { "code": "A-1", "price": 20 }]',
    );

    const grid = mountSkus(rows);
    await grid.settle();

    expect(columnTexts(grid, 0, 2)).toEqual(['', 'A-1']);
    expect(columnTexts(grid, 1, 2)).toEqual(['', '20']);
  });
});
