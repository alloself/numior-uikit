import { isRecord } from '@numior/primitives';
import { createBranch } from '../../form/branch';
import type { ListHost } from '../../form/branch.types';
import { FORM_HOST, FORM_ROOT, type FormBranch, type FormContext } from '../../form/form-context';
import { joinPath, segmentsOf } from '../../paths/paths';
import { getAt } from '../../values/access';

export interface PathSplit {
  readonly parent: string;
  readonly key: string;
}

export const splitPath = (path: string): PathSplit => {
  const segments = segmentsOf(path);

  return { parent: joinPath(...segments.slice(0, -1)), key: segments.at(-1) ?? '' };
};

const listAt = (values: object, path: string): readonly unknown[] | undefined => {
  const value = getAt(values, path);
  return Array.isArray(value) ? value : undefined;
};

export const recordScope = <T extends object>(
  form: FormContext<T>,
  path: string,
): FormBranch<T, Readonly<Record<string, unknown>> | undefined> =>
  createBranch(form[FORM_HOST], form[FORM_ROOT], {
    path: () => path,
    read: (values) => {
      const value = getAt(values, path);
      return isRecord(value) ? value : undefined;
    },
  });

export const listScope = <T extends object>(
  form: FormContext<T>,
  split: PathSplit,
): FormBranch<T, ListHost<string>> =>
  createBranch(form[FORM_HOST], form[FORM_ROOT], {
    path: () => split.parent,
    read: (values) => ({ [split.key]: listAt(values, joinPath(split.parent, split.key)) }),
  });
