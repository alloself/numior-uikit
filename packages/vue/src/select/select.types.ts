import { ListMove, type FloatingPlacement } from '@numior/primitives';
import type { NuiOption, NuiOptionKey, NuiOptionSource } from '../shared/options';
import type { NuiFieldControlProps } from '../shared/field-control.types';
import type { NuiSelectionView } from '../shared/selection-view.types';
import type { NuiTreeItem } from '../tree/tree.types';

export type SelectOpenFocus = (typeof SelectOpenFocus)[keyof typeof SelectOpenFocus];

export interface NuiSelectProps<T> extends NuiFieldControlProps {
  options: NuiOptionSource<T> | readonly NuiTreeItem<T>[];
  multiple?: boolean | undefined;
  selectionView?: NuiSelectionView | undefined;
  clearable?: boolean | undefined;
  placeholder?: string | undefined;
  name?: string | undefined;
  getKey?: NuiOptionKey<T> | undefined;
  loop?: boolean | undefined;
  loading?: boolean | undefined;
  locale?: string | undefined;
  placement?: FloatingPlacement | undefined;
  emptyLabel?: string | undefined;
  loadingLabel?: string | undefined;
  clearLabel?: string | undefined;
  toggleLabel?: string | undefined;
  countLabel?: ((count: number) => string) | undefined;
}

export interface NuiSelectValueSlot<T> {
  readonly selected: readonly NuiOption<T>[];
}

export const SelectOpenFocus = {
  Selected: 'selected',
  First: ListMove.First,
  Last: ListMove.Last,
} as const;
