export type Gap = null | undefined;

export type ObjectKey<V> = NonNullable<V> extends readonly unknown[] ? never : string;

export type BranchKey<V> = keyof NonNullable<V> & ObjectKey<V>;

export type BranchValue<V, K extends keyof NonNullable<V>> = NonNullable<V>[K] | (V & Gap);

export type ListHost<K extends string, Row = unknown> = {
  readonly [P in K]?: readonly Row[] | Gap;
};

export type GroupHost<K extends string, G> = { readonly [P in K]?: G | Gap };

export type ListRow<V extends ListHost<K> | Gap, K extends string> = NonNullable<
  NonNullable<V>[K]
>[number];

export interface FormLens<R, V> {
  readonly path: () => string;
  readonly read: (values: R) => V;
}
