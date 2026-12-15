import { childPath, joinPath } from '../../paths/paths';
import { adaptRule } from '../../rules/adapt-rule';
import type { AnyFieldRule } from '../../rules/async-rule';
import {
  NuiSmartFormEntryKind,
  type NuiSmartFormCondition,
  type NuiSmartFormEntry,
  type NuiSmartFormParent,
  type NuiSmartFormPropsFactory,
  type SmartRow,
} from './smart-form.types';

export interface LiftScope<S, Inner> {
  readonly key: string;
  readonly empty?: (() => unknown) | undefined;
  readonly read: (values: S) => Inner | undefined;
  readonly row: (given: SmartRow | undefined) => SmartRow | undefined;
}

const liftCondition = <S, Inner>(
  when: NuiSmartFormCondition<Inner> | undefined,
  scope: LiftScope<S, Inner>,
): NuiSmartFormCondition<S> | undefined =>
  when &&
  ((values, given) => {
    const value = scope.read(values);
    return value !== undefined && when(value, scope.row(given));
  });

const liftProps = <S, Inner>(
  props: object | NuiSmartFormPropsFactory<Inner> | undefined,
  scope: LiftScope<S, Inner>,
): object | NuiSmartFormPropsFactory<S> | undefined => {
  if (typeof props !== 'function') {
    return props;
  }
  return (values) => {
    const value = scope.read(values);
    return value === undefined ? {} : props(value);
  };
};

const liftRule = <S, Inner>(
  rule: AnyFieldRule<unknown, Inner>,
  scope: LiftScope<S, Inner>,
): AnyFieldRule<unknown, S> =>
  adaptRule(rule, (value: unknown, values: S) => {
    const inner = scope.read(values);
    return inner === undefined ? undefined : ([value, inner] as const);
  });

const nameOf = (key: string, name: string): string =>
  key === '' ? name : joinPath(childPath('', key), name);

const liftParents = <S, Inner>(
  parents: readonly NuiSmartFormParent[] = [],
  { key, empty }: LiftScope<S, Inner>,
): readonly NuiSmartFormParent[] => {
  const inner = parents.map((parent) => ({ ...parent, name: nameOf(key, parent.name) }));

  return empty === undefined ? inner : [{ name: childPath('', key), empty }, ...inner];
};

export const liftEntry = <S, Inner>(
  entry: NuiSmartFormEntry<Inner>,
  scope: LiftScope<S, Inner>,
): NuiSmartFormEntry<S> => {
  const when = liftCondition(entry.when, scope);

  switch (entry.kind) {
    case NuiSmartFormEntryKind.Field:
      return {
        ...entry,
        name: nameOf(scope.key, entry.name),
        parents: liftParents(entry.parents, scope),
        props: liftProps(entry.props, scope),
        when,
        rules: entry.rules?.map((rule) => liftRule(rule, scope)),
      };
    case NuiSmartFormEntryKind.Section:
      return { ...entry, when, fields: entry.fields.map((child) => liftEntry(child, scope)) };
    case NuiSmartFormEntryKind.Array:
      return {
        ...entry,
        name: nameOf(scope.key, entry.name),
        parents: liftParents(entry.parents, scope),
        when,
        rows: (inner) => entry.rows(inner).map((child) => liftEntry(child, scope)),
      };
  }
};

export const rowScope = <S, Row>(
  read: (values: S, index: number) => Row | undefined,
  row: () => SmartRow | undefined,
): LiftScope<S, Row> => ({
  key: '',
  read: (values) => {
    const current = row();
    return current === undefined ? undefined : read(values, current.index);
  },
  row,
});

export const groupScope = <S, G>(
  key: string,
  read: (values: S) => G | undefined,
  empty: (() => G) | undefined,
): LiftScope<S, G> => ({
  key,
  empty,
  read: (values) => read(values) ?? empty?.(),
  row: (given) => given,
});
