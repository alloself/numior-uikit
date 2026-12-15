import type { FormBranch, FormContext } from '../../src';
import { recordScope, splitPath } from '../../src/components/smart-form/scope';

export interface PathField<V extends object> {
  readonly form: FormBranch<V, Readonly<Record<string, unknown>> | undefined>;
  readonly name: string;
}

export const pathField = <V extends object>(form: FormContext<V>, path: string): PathField<V> => {
  const { key } = splitPath(path);

  return { form: recordScope(form, path, { name: path }), name: key };
};
