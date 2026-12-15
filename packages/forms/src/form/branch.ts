import { once } from 'lodash-es';
import type { FormHost } from '../core/host';
import { childPath } from '../paths/paths';
import type {
  BranchKey,
  BranchValue,
  FormLens,
  Gap,
  GroupHost,
  ListHost,
  ListRow,
} from './branch.types';
import { FORM_HOST, FORM_LENS, FORM_ROOT, type FormBranch, type FormHandle } from './form-context';

const isPresent = <T>(value: T) => value !== null && value !== undefined;

const isGap = (value: unknown) => value === null || value === undefined;

const readKey = <V, K extends keyof NonNullable<V>>(parent: V, key: K): BranchValue<V, K> => {
  if (isPresent(parent)) {
    return parent[key];
  }
  if (isGap(parent)) {
    return parent;
  }
  throw new Error('A form value is either present or missing');
};

export const rowAt = <V extends ListHost<K> | Gap, K extends string>(
  values: V,
  key: K,
  index: number,
): ListRow<V, K> | undefined => {
  if (!isPresent(values)) {
    return undefined;
  }
  const list = values[key];

  return isPresent(list) ? list[index] : undefined;
};

export const groupAt = <K extends string, G>(values: GroupHost<K, G>, key: K): G | undefined => {
  const value = values[key];
  return isPresent(value) ? value : undefined;
};

export const rowsOf = <V extends ListHost<K> | Gap, K extends string>(
  values: V,
  key: K,
): readonly ListRow<V, K>[] => {
  if (!isPresent(values)) {
    return [];
  }
  const list = values[key];

  return isPresent(list) ? list : [];
};

export const childLens = <R, V, K extends BranchKey<V>>(
  lens: FormLens<R, V>,
  key: K,
): FormLens<R, BranchValue<V, K>> => ({
  path: () => childPath(lens.path(), key),
  read: (values) => readKey(lens.read(values), key),
  ensure: lens.ensure,
});

const noEmpty = (): never => {
  throw new Error('A value that may be missing needs an empty value: form.at(key, () => empty)');
};

const filledLens = <R, V>(
  lens: FormLens<R, V>,
  empty: () => NonNullable<V> = noEmpty,
): FormLens<R, NonNullable<V>> => {
  const blank = once(empty);

  return {
    path: lens.path,
    read: (values) => lens.read(values) ?? blank(),
    ensure: (values, write) => {
      lens.ensure(values, write);

      if (!isGap(lens.read(values))) {
        return;
      }

      write(lens.path(), empty());
    },
  };
};

const narrowLens = <R, V, S extends V>(
  lens: FormLens<R, V>,
  is: (value: V) => value is S,
): FormLens<R, S | undefined> => ({
  ...lens,
  read: (values) => {
    const value = lens.read(values);
    return is(value) ? value : undefined;
  },
});

export const rootLens = <V>(): FormLens<V, V> => ({
  path: () => '',
  read: (values) => values,
  ensure: () => undefined,
});

export const rowLens = <R, V extends ListHost<K> | Gap, K extends string>(
  lens: FormLens<R, V>,
  key: K,
  index: number,
  row: ListRow<V, K>,
): FormLens<R, ListRow<V, K>> => ({
  path: () => childPath(lens.path(), key, index),
  read: (values) => rowAt(lens.read(values), key, index) ?? row,
  ensure: lens.ensure,
});

export const createBranch = <R extends object, V>(
  host: FormHost<R>,
  root: () => FormHandle,
  lens: FormLens<R, V>,
): FormBranch<R, V> => ({
  [FORM_HOST]: host,
  [FORM_LENS]: lens,
  [FORM_ROOT]: root,
  at: (key, ...[empty]) => createBranch(host, root, filledLens(childLens(lens, key), empty)),
  narrow: (is, empty) => createBranch(host, root, filledLens(narrowLens(lens, is), empty)),
});
