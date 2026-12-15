import type { Component } from 'vue';
import type {
  ControlOf,
  ControlProps,
  ControlValue,
  EmitsInto,
  NuiControlRegistry,
} from '@numior/primitives';
import { groupAt, rowAt } from '../../form/branch';
import type { Gap, GroupHost, ListHost } from '../../form/branch.types';
import type { KeepValue } from '../../paths/paths.types';
import { childPath } from '../../paths/paths';
import { adaptRule } from '../../rules/adapt-rule';
import type { AnyFieldRule } from '../../rules/async-rule';
import { groupScope, liftEntry, rowScope } from './lift';
import {
  NuiSmartFormEntryKind,
  type NuiSmartFormArray,
  type NuiSmartFormEntry,
  type NuiSmartFormField,
  type NuiSmartFormPropsFactory,
  type NuiSmartFormSection,
} from './smart-form.types';

type Accepts<V, Accepted> = [V] extends [Accepted] ? unknown : { readonly acceptsValue: Accepted };

type GroupEmpty<T, G> = [T & Gap] extends [never] ? [empty?: undefined] : [empty: () => G];

export interface SmartFieldConfig<S, R, C, M extends string = 'modelValue'> extends Omit<
  NuiSmartFormField<S>,
  'kind' | 'component' | 'name' | 'model' | 'props' | 'rules' | 'keepValue'
> {
  readonly model?: M | undefined;
  readonly keepValue?: KeepValue<R> | undefined;
  readonly props?: ControlProps<C, M> | NuiSmartFormPropsFactory<S, ControlProps<C, M>> | undefined;
  readonly rules?: readonly AnyFieldRule<R, S>[] | undefined;
}

export interface SmartArrayConfig<S, Row> extends Omit<
  NuiSmartFormArray<S>,
  'kind' | 'name' | 'newRow' | 'rows'
> {
  readonly newRow: () => Row;
  readonly fields: readonly NuiSmartFormEntry<Row>[];
}

export interface FormConfigOptions<R extends NuiControlRegistry> {
  readonly controls?: R | undefined;
}

export type ControlFieldConfig<
  S,
  R extends NuiControlRegistry,
  K extends keyof R & string,
  V,
> = SmartFieldConfig<S, V, ControlOf<R, K>['component'], ControlOf<R, K>['model']>;

const fieldEntry = <S, K extends keyof S & string>(
  name: K,
  component: Component,
  config: SmartFieldConfig<S, S[K], Component, string>,
  model?: string,
): NuiSmartFormField<S> => {
  const { rules, ...rest } = config;

  return {
    ...rest,
    kind: NuiSmartFormEntryKind.Field,
    component,
    ...(model === undefined ? {} : { model }),
    name: childPath('', name),
    rules: rules?.map((rule) =>
      adaptRule(rule, (_value: unknown, values: S) => [values[name], values] as const),
    ),
  };
};

export const smartArray = <S, Row>(
  name: string,
  config: SmartArrayConfig<S, Row>,
  rowOf: (values: S, index: number) => Row | undefined,
): NuiSmartFormArray<S> => {
  const { fields, ...rest } = config;

  return {
    ...rest,
    kind: NuiSmartFormEntryKind.Array,
    name,
    rows: (row) => fields.map((entry) => liftEntry(entry, rowScope(rowOf, row))),
  };
};

export const formConfig = <S, R extends NuiControlRegistry = NuiControlRegistry>(
  options: FormConfigOptions<R> = {},
) => ({
  field: <K extends keyof S & string, C extends Component, M extends string = 'modelValue'>(
    name: K,
    component: C & EmitsInto<C, S[K], M> & Accepts<S[K], ControlValue<C, M>>,
    config: SmartFieldConfig<S, S[K], C, M> = {},
  ): NuiSmartFormField<S> => fieldEntry(name, component, config),
  control: <K extends keyof S & string, C extends keyof R & string>(
    name: K,
    key: C & Accepts<S[K], ControlOf<R, C>['value']>,
    config: ControlFieldConfig<S, R, C, S[K]> = {},
  ): NuiSmartFormField<S> => {
    const control: C = key;
    const entry = options.controls?.[control];

    if (entry === undefined) {
      throw new Error(`formConfig({ controls }) has no control named "${control}"`);
    }
    return fieldEntry(name, entry.component, config, entry.model);
  },
  section: (config: Omit<NuiSmartFormSection<S>, 'kind'>): NuiSmartFormSection<S> => ({
    ...config,
    kind: NuiSmartFormEntryKind.Section,
  }),
  array: <K extends keyof S & string, Row>(
    name: K,
    config: SmartArrayConfig<S, Row>,
  ): NuiSmartFormArray<S & ListHost<K, Row>> =>
    smartArray(childPath('', name), config, (values: S & ListHost<K, Row>, index) =>
      rowAt<ListHost<K, Row>, K>(values, name, index),
    ),
  group: <K extends keyof S & string, G>(
    name: K,
    fields: readonly NuiSmartFormEntry<G>[],
    ...[empty]: GroupEmpty<S[K], G>
  ): readonly NuiSmartFormEntry<S & GroupHost<K, G>>[] =>
    fields.map((entry) =>
      liftEntry(
        entry,
        groupScope(name, (values: S & GroupHost<K, G>) => groupAt<K, G>(values, name), empty),
      ),
    ),
});
