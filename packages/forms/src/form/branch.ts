import type { FormHost } from '../core/host';
import { joinPath } from '../paths/paths';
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
  path: () => joinPath(lens.path(), key),
  read: (values) => readKey(lens.read(values), key),
});

export const rowLens = <R, V extends ListHost<K> | Gap, K extends string>(
  lens: FormLens<R, V>,
  key: K,
  index: number,
): FormLens<R, ListRow<V, K> | undefined> => ({
  path: () => joinPath(lens.path(), key, index),
  read: (values) => rowAt(lens.read(values), key, index),
});

export const createBranch = <R extends object, V>(
  host: FormHost<R>,
  root: () => FormHandle,
  lens: FormLens<R, V>,
): FormBranch<R, V> => ({
  [FORM_HOST]: host,
  [FORM_LENS]: lens,
  [FORM_ROOT]: root,
  at: (key) => createBranch(host, root, childLens(lens, key)),
});
