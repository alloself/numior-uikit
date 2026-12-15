import type { ValidateOn } from '../../core/form.types';
import type { Gap, ListHost, ListRow } from '../../form/branch.types';
import type { FormBranch, FormHandle } from '../../form/form-context';
import type { AnyFieldRule } from '../../rules/async-rule';

export type RowPart = (typeof RowPart)[keyof typeof RowPart];

export type RowFocusKind = (typeof RowFocusKind)[keyof typeof RowFocusKind];

export interface NuiFieldArrayProps<
  F extends object,
  B extends ListHost<K> | Gap,
  K extends string,
> {
  form: FormBranch<F, B>;
  name: K;
  label?: string | undefined;
  description?: string | undefined;
  min?: number | undefined;
  max?: number | undefined;
  newRow?: (() => ListRow<B, K>) | undefined;
  reorderable?: boolean | undefined;
  disabled?: boolean | undefined;
  readonly?: boolean | undefined;
  rules?: readonly AnyFieldRule<readonly ListRow<B, K>[], F>[] | undefined;
  validateOn?: ValidateOn | undefined;
  addLabel?: string | undefined;
  emptyLabel?: string | undefined;
  rowLabel?: ((index: number) => string) | undefined;
  removeLabel?: ((index: number) => string) | undefined;
  moveLabel?: ((index: number) => string) | undefined;
}

export interface NuiFieldArrayRowProps {
  id: string;
  path: string;
  form: FormHandle;
  dragging?: boolean | undefined;
  reorderable?: boolean | undefined;
  removable?: boolean | undefined;
  gripDisabled?: boolean | undefined;
  label: string;
  moveLabel: string;
  removeLabel: string;
}

export const RowPart = { Control: 'control', Grip: 'grip' } as const;

export const RowFocusKind = { Row: 'row', Add: 'add' } as const;
