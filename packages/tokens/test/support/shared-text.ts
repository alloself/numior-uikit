import type { Declaration } from '../../scale/scale.types.ts';

const SHARED_READ = /var\((--nui-scale-[a-z0-9-]+)\)/g;

export const sharedTextReader = (
  declarations: readonly Declaration[],
): ((text: string) => string) => {
  const shared = new Map(declarations.map(({ name, value }) => [name, value]));
  const expansions = new Map<string, string>();

  const expanded = (text: string): string => {
    const known = expansions.get(text);

    if (known !== undefined) {
      return known;
    }

    const full = text.replace(SHARED_READ, (_, name: string) => expanded(shared.get(name) ?? ''));

    expansions.set(text, full);

    return full;
  };

  return expanded;
};
