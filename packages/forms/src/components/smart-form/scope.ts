import { isRecord } from '@numior/primitives';
import { createBranch } from '../../form/branch';
import type { ListHost, ValueWriter } from '../../form/branch.types';
import { FORM_HOST, FORM_ROOT, type FormBranch, type FormContext } from '../../form/form-context';
import { childPath, joinPath, parentPath, pathOf, segmentsOf } from '../../paths/paths';
import { getAt } from '../../values/access';
import type { NuiSmartFormParent } from './smart-form.types';

export interface PathSplit {
  readonly parent: string;
  readonly key: string;
}

interface Placed {
  readonly name: string;
  readonly parents?: readonly NuiSmartFormParent[] | undefined;
}

export const splitPath = (path: string): PathSplit => {
  const key = segmentsOf(path).at(-1) ?? '';

  return { parent: parentPath(path), key: String(key) };
};

const ensureParents =
  (path: string, { name, parents = [] }: Placed) =>
  (values: object, write: ValueWriter): void => {
    const prefix = pathOf(segmentsOf(path).slice(0, -segmentsOf(name).length));

    for (const parent of parents) {
      const place = joinPath(prefix, parent.name);
      const current = getAt(values, place);

      if (current !== undefined && current !== null) {
        continue;
      }

      write(place, parent.empty());
    }
  };

const listAt = (values: object, path: string): readonly unknown[] | undefined => {
  const value = getAt(values, path);
  return Array.isArray(value) ? value : undefined;
};

export const recordScope = <T extends object>(
  form: FormContext<T>,
  path: string,
  entry: Placed,
): FormBranch<T, Readonly<Record<string, unknown>> | undefined> => {
  const { parent } = splitPath(path);

  return createBranch(form[FORM_HOST], form[FORM_ROOT], {
    path: () => parent,
    read: (values) => {
      const value = getAt(values, parent);
      return isRecord(value) ? value : undefined;
    },
    ensure: ensureParents(path, entry),
  });
};

export const listScope = <T extends object>(
  form: FormContext<T>,
  path: string,
  entry: Placed,
): FormBranch<T, ListHost<string>> => {
  const { parent, key } = splitPath(path);

  return createBranch(form[FORM_HOST], form[FORM_ROOT], {
    path: () => parent,
    read: (values) => ({ [key]: listAt(values, childPath(parent, key)) }),
    ensure: ensureParents(path, entry),
  });
};
