import {
  computed,
  onBeforeUnmount,
  reactive,
  toValue,
  type ComputedRef,
  type MaybeRefOrGetter,
} from 'vue';
import type { FieldFlush, FieldMeta, FieldValidation, ValidateOn } from '../core/form.types';
import type { KeepValue } from '../paths/paths.types';
import { childLens } from '../form/branch';
import type { BranchInput, BranchKey, BranchValue } from '../form/branch.types';
import { FORM_HOST, FORM_LENS, type FormBranch } from '../form/form-context';
import { createRuleSet, type RuleSource } from './rule-set';
import { inertOf } from '../core/inert';
import { EntryKind } from '../core/core.types';

export interface UseFieldOptions<F extends object, B, R, W = R> {
  readonly form: MaybeRefOrGetter<FormBranch<F, B>>;
  readonly rules?: RuleSource<R, F>;
  readonly validateOn?: MaybeRefOrGetter<ValidateOn | undefined>;
  readonly debounce?: MaybeRefOrGetter<number | undefined>;
  readonly keepValue?: MaybeRefOrGetter<KeepValue<R> | undefined>;
  readonly label?: MaybeRefOrGetter<string | undefined>;
  readonly element?: MaybeRefOrGetter<HTMLElement | null | undefined>;
  readonly focus?: (() => void) | undefined;
  readonly flush?: FieldFlush<W> | undefined;
  readonly active?: MaybeRefOrGetter<boolean | undefined>;
  readonly disabled?: MaybeRefOrGetter<boolean | undefined>;
  readonly readonly?: MaybeRefOrGetter<boolean | undefined>;
}

export interface FieldBinding<R, W = R> {
  readonly modelValue: R;
  readonly 'onUpdate:modelValue': (value: W) => void;
  readonly onBlur: () => void;
}

export interface FormField<R, W = R> {
  readonly path: ComputedRef<string>;
  readonly value: ComputedRef<R>;
  readonly errorMessage: ComputedRef<string | undefined>;
  readonly errors: ComputedRef<readonly string[]>;
  readonly meta: FieldMeta;
  readonly binding: FieldBinding<R, W>;
  setValue(value: W): Promise<void>;
  handleBlur(): Promise<void>;
  validate(): Promise<FieldValidation>;
  guard(): (value: W) => boolean;
}

export const useField = <F extends object, B, K extends BranchKey<B>>(
  name: MaybeRefOrGetter<K>,
  options: UseFieldOptions<F, B, BranchValue<B, K>, BranchInput<B, K>>,
): FormField<BranchValue<B, K>, BranchInput<B, K>> => {
  const host = toValue(options.form)[FORM_HOST];
  const { engine } = host;
  const lens = computed(() => childLens(toValue(options.form)[FORM_LENS], toValue(name)));
  const path = computed(() => lens.value.path());
  const label = (): string | undefined => toValue(options.label);
  const state = engine.field(() => path.value, label);
  const rules = createRuleSet(options.rules);
  const value = computed(() => lens.value.read(engine.values));

  const entry = host.add({
    kind: EntryKind.Field,
    path: () => path.value,
    active: () => toValue(options.active) ?? true,
    inert: () => inertOf(options),
    label,
    element: () => toValue(options.element),
    focus: options.focus,
    flush: options.flush,
    value: () => value.value,
    prepare: () => {
      lens.value.ensure(engine.values, (place, next) => {
        engine.setValue(place, next);
      });
    },
    check: (context) => rules.check(lens.value.read(context.values), context),
    checkAsync: (context) => rules.checkAsync(lens.value.read(context.values), context),
    hasAsync: () => rules.hasAsync(),
    debounce: () => toValue(options.debounce),
    validateOn: () => toValue(options.validateOn),
    keepValue: () => toValue(options.keepValue) ?? true,
    state,
  });

  rules.onChange(() => {
    void host.rulesChanged(entry);
  });

  const errors = computed(() => state.errors.value);

  const update = (next: BranchInput<B, K>): Promise<void> => host.change(entry, next);
  const handleBlur = (): Promise<void> => host.blur(entry);

  onBeforeUnmount(() => {
    host.remove(entry);
  });

  return {
    path,
    value,
    errorMessage: computed(() => errors.value[0]),
    errors,
    meta: reactive({
      touched: state.touched,
      dirty: computed(() => host.isDirty(path.value)),
      valid: computed(() => errors.value.length === 0),
      pending: state.pending,
      validated: state.attempted,
    }),
    binding: reactive({ modelValue: value, 'onUpdate:modelValue': update, onBlur: handleBlur }),
    setValue: update,
    handleBlur,
    validate: () => host.validateEntry(entry),
    guard: () => host.guard(entry),
  };
};
