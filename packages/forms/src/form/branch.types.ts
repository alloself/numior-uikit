import type { Leaf } from '../paths/paths.types';

export type Gap = null | undefined;

type KeyKind<V> =
  NonNullable<V> extends Leaf ? never : NonNullable<V> extends readonly unknown[] ? number : string;

export type BranchKey<V> = keyof NonNullable<V> & KeyKind<V>;

type Unlisted<V> = string extends keyof NonNullable<V>
  ? undefined
  : number extends keyof NonNullable<V>
    ? undefined
    : never;

export type BranchValue<V, K extends keyof NonNullable<V>> =
  | NonNullable<V>[K]
  | (V & Gap)
  | Unlisted<V>;

export type BranchInput<V, K extends keyof NonNullable<V>> = NonNullable<V>[K];

export type BranchChild<V, K extends keyof NonNullable<V>> = NonNullable<NonNullable<V>[K]>;

export type BranchEmpty<V, K extends keyof NonNullable<V>> = [BranchValue<V, K> & Gap] extends [
  never,
]
  ? [empty?: undefined]
  : [empty: () => BranchChild<V, K>];

export type ListHost<K extends string, Row = unknown> = {
  readonly [P in K]?: readonly Row[] | Gap;
};

export type GroupHost<K extends string, G> = { readonly [P in K]?: G | Gap };

export type ListRow<V extends ListHost<K> | Gap, K extends string> = NonNullable<
  NonNullable<V>[K]
>[number];

export type ValueWriter = (path: string, value: unknown) => void;

export interface FormLens<R, V> {
  readonly path: () => string;
  readonly read: (values: R) => V;
  readonly ensure: (values: R, write: ValueWriter) => void;
}
