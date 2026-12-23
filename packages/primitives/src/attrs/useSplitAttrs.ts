import { useAttrs } from 'vue';

export type AttrRecord = Readonly<Record<string, unknown>>;

export interface SplitAttrs {
  rootAttrs(): AttrRecord;
  controlAttrs(): AttrRecord;
}

export interface AttrParts {
  readonly root: AttrRecord;
  readonly control: AttrRecord;
}

const ROOT_KEYS: ReadonlySet<string> = new Set(['class', 'style']);

const pick = (attrs: AttrRecord, test: (key: string) => boolean): AttrRecord => {
  const picked: Record<string, unknown> = {};

  for (const key of Object.keys(attrs)) {
    if (!test(key)) {
      continue;
    }

    picked[key] = attrs[key];
  }

  return picked;
};

export const splitAttrs = (
  attrs: AttrRecord = {},
  rootKeys: ReadonlySet<string> = ROOT_KEYS,
): AttrParts => ({
  root: pick(attrs, (key) => rootKeys.has(key)),
  control: pick(attrs, (key) => !rootKeys.has(key)),
});

export const useSplitAttrs = (rootKeys: ReadonlySet<string> = ROOT_KEYS): SplitAttrs => {
  const attrs = useAttrs();

  return {
    rootAttrs: () => splitAttrs(attrs, rootKeys).root,
    controlAttrs: () => splitAttrs(attrs, rootKeys).control,
  };
};
