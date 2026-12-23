import { computed, type ComputedRef } from 'vue';
import type { AttrRecord } from '@numior/primitives';
import type { NuiTableRowAttrs, TableRowAttrsReader } from '../table.types';
import type { TableContext } from './table-context';

export interface RowAttrsAreaOptions<T> {
  readonly rowAttrs: () => NuiTableRowAttrs<T> | undefined;
  readonly pinned: () => readonly T[];
}

export interface RowAttrsArea {
  readonly bodyAttrs: ComputedRef<TableRowAttrsReader | undefined>;
  readonly pinnedAttrs: ComputedRef<TableRowAttrsReader | undefined>;
}

export const useRowAttrsArea = <T>(
  table: TableContext<T>,
  own: RowAttrsAreaOptions<T>,
): RowAttrsArea => {
  const read = (row: T | undefined, position: number, pinned: boolean): AttrRecord | undefined =>
    row === undefined ? undefined : own.rowAttrs()?.({ row, position, pinned });

  const readBody: TableRowAttrsReader = (position) =>
    read(table.rowAtPosition(position), position, false);

  const readPinned: TableRowAttrsReader = (position) =>
    read(own.pinned()[position], position, true);

  const bodyAttrs = computed(() => (own.rowAttrs() === undefined ? undefined : readBody));
  const pinnedAttrs = computed(() => (own.rowAttrs() === undefined ? undefined : readPinned));

  return { bodyAttrs, pinnedAttrs };
};
