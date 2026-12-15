import type { ValidateOn } from '../../core/form.types';
import type { BranchKey, BranchValue } from '../../form/branch.types';
import type { FormBranch } from '../../form/form-context';
import type { KeepValue } from '../../paths/paths.types';
import type { AnyFieldRule } from '../../rules/async-rule';

export interface FieldScopeBinding<R, W = R> {
  readonly name: string;
  readonly modelValue: R;
  readonly 'onUpdate:modelValue': (value: W) => void;
}

export interface NuiFormFieldProps<F extends object, B, K extends BranchKey<B>> {
  form: FormBranch<F, B>;
  name: K;
  id?: string | undefined;
  label?: string | undefined;
  description?: string | undefined;
  required?: boolean | undefined;
  disabled?: boolean | undefined;
  readonly?: boolean | undefined;
  group?: boolean | undefined;
  reserveError?: boolean | undefined;
  keepValue?: KeepValue<BranchValue<B, K>> | undefined;
  rules?: readonly AnyFieldRule<BranchValue<B, K>, F>[] | undefined;
  validateOn?: ValidateOn | undefined;
  debounce?: number | undefined;
}
