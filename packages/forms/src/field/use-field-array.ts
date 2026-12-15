import { computed, onBeforeUnmount, toValue, type ComputedRef, type MaybeRefOrGetter } from 'vue';
import { createOwnerState } from '../core/owner-state';
import {
  arranged,
  droppedPlaces,
  insertedAt,
  keptPlaces,
  movedPlaces,
  removedAt,
  swappedPlaces,
  type Relocation,
} from '../engine/places';
import type { ValidateOn } from '../core/form.types';
import { createBranch, rowLens, rowsOf } from '../form/branch';
import type { Gap, ListHost, ListRow } from '../form/branch.types';
import { FORM_HOST, FORM_LENS, FORM_ROOT, type FormBranch } from '../form/form-context';
import { childPath } from '../paths/paths';
import { createRuleSet, type RuleSource } from './rule-set';
import { inertOf } from '../core/inert';
import { EntryKind } from '../core/core.types';

export interface FieldArrayRowState<Row> {
  readonly key: string;
  readonly index: number;
  readonly path: string;
  readonly value: Row;
  readonly isFirst: boolean;
  readonly isLast: boolean;
}

export interface FieldArrayRow<F extends object, Row> extends FieldArrayRowState<Row> {
  readonly form: FormBranch<F, Row>;
}

export interface UseFieldArrayOptions<F extends object, B, Row> {
  readonly form: MaybeRefOrGetter<FormBranch<F, B>>;
  readonly rules?: RuleSource<readonly Row[], F>;
  readonly validateOn?: MaybeRefOrGetter<ValidateOn | undefined>;
  readonly label?: MaybeRefOrGetter<string | undefined>;
  readonly element?: MaybeRefOrGetter<HTMLElement | null | undefined>;
  readonly focus?: (() => void) | undefined;
  readonly active?: MaybeRefOrGetter<boolean | undefined>;
  readonly disabled?: MaybeRefOrGetter<boolean | undefined>;
  readonly readonly?: MaybeRefOrGetter<boolean | undefined>;
}

export interface FieldArray<F extends object, Row> {
  readonly path: ComputedRef<string>;
  readonly fields: ComputedRef<readonly FieldArrayRow<F, Row>[]>;
  readonly errorMessage: ComputedRef<string | undefined>;
  readonly errors: ComputedRef<readonly string[]>;
  push(value: Row): Promise<void>;
  prepend(value: Row): Promise<void>;
  insert(index: number, value: Row): Promise<void>;
  remove(index: number): Promise<void>;
  move(from: number, to: number): Promise<void>;
  swap(first: number, second: number): Promise<void>;
  replace(values: readonly Row[]): Promise<void>;
  update(index: number, value: Row): Promise<void>;
}

export const useFieldArray = <F extends object, B extends ListHost<K> | Gap, K extends string>(
  name: MaybeRefOrGetter<K>,
  options: UseFieldArrayOptions<F, B, ListRow<B, K>>,
): FieldArray<F, ListRow<B, K>> => {
  const host = toValue(options.form)[FORM_HOST];
  const { engine } = host;
  const lens = computed(() => toValue(options.form)[FORM_LENS]);
  const path = computed(() => childPath(lens.value.path(), toValue(name)));
  const array = engine.array(() => path.value);
  const state = createOwnerState();
  const rules = createRuleSet(options.rules);

  const items = (values: F): readonly ListRow<B, K>[] =>
    rowsOf(lens.value.read(values), toValue(name));

  const list = computed(() => items(engine.values));

  const entry = host.add({
    kind: EntryKind.Array,
    path: () => path.value,
    active: () => toValue(options.active) ?? true,
    inert: () => inertOf(options),
    label: () => toValue(options.label),
    element: () => toValue(options.element),
    focus: options.focus,
    flush: undefined,
    value: () => items(engine.raw),
    check: (context) => rules.check(items(context.values), context),
    checkAsync: (context) => rules.checkAsync(items(context.values), context),
    hasAsync: () => rules.hasAsync(),
    debounce: () => undefined,
    validateOn: () => toValue(options.validateOn),
    keepValue: () => true,
    state,
  });

  rules.onChange(() => {
    void host.rulesChanged(entry);
  });

  const mutate = (
    relocation: (length: number) => Relocation,
    change: () => void,
  ): Promise<void> => {
    const relocate = relocation(items(engine.raw).length);

    lens.value.ensure(engine.values, (place, value) => {
      engine.setValue(place, value);
    });

    change();
    host.reshape(path.value, relocate);
    return host.revalidate([entry], 'own');
  };

  onBeforeUnmount(() => {
    host.remove(entry);
  });

  return {
    path,
    fields: computed(() => {
      const keys = array.keys.value;
      const rows = list.value;

      return rows.map((value, index) => ({
        key: String(keys[index] ?? `${path.value}.${index}`),
        index,
        path: childPath(path.value, index),
        value,
        form: createBranch(
          host,
          toValue(options.form)[FORM_ROOT],
          rowLens(lens.value, toValue(name), index, value),
        ),
        isFirst: index === 0,
        isLast: index === rows.length - 1,
      }));
    }),
    errorMessage: computed(() => state.errors.value[0]),
    errors: computed(() => state.errors.value),
    push: (value) =>
      mutate(
        () => keptPlaces,
        () => array.push(value),
      ),
    prepend: (value) =>
      mutate(
        (length) => insertedAt(length, 0),
        () => array.prepend(value),
      ),
    insert: (index, value) =>
      mutate(
        (length) => insertedAt(length, index),
        () => array.insert(index, value),
      ),
    remove: (index) =>
      mutate(
        (length) => removedAt(length, index),
        () => array.remove(index),
      ),
    move: (from, to) =>
      mutate(
        (length) => arranged(movedPlaces(length, from, to)),
        () => array.move(from, to),
      ),
    swap: (first, second) =>
      mutate(
        (length) => arranged(swappedPlaces(length, first, second)),
        () => array.swap(first, second),
      ),
    replace: (values) =>
      mutate(
        () => droppedPlaces,
        () => array.replace(values),
      ),
    update: (index, value) => host.write(childPath(path.value, index), value),
  };
};
