import { shallowRef, watch, type ShallowRef, type WatchSource } from 'vue';
import { labelContrastOf } from '../own-color';
import type { LabelContrast } from '../theme.types';

type Contrasts = readonly (LabelContrast | undefined)[];

const srgbOf = (probe: HTMLElement, property: 'backgroundColor' | 'color'): string => {
  const computed = getComputedStyle(probe)[property];

  probe.style.outlineColor = `color(from ${computed} srgb r g b)`;

  return getComputedStyle(probe).outlineColor;
};

const contrastIn = (scope: HTMLElement): LabelContrast | undefined => {
  const fills = [...scope.querySelectorAll('span')];
  const [first] = fills;

  return first === undefined
    ? undefined
    : labelContrastOf(
        srgbOf(first, 'color'),
        fills.map((fill) => srgbOf(fill, 'backgroundColor')),
      );
};

export const useLabelContrast = (
  scopes: Readonly<ShallowRef<readonly HTMLElement[] | null>>,
  source: WatchSource,
): Readonly<ShallowRef<Contrasts>> => {
  const contrasts = shallowRef<Contrasts>([]);

  watch(
    source,
    () => {
      contrasts.value = (scopes.value ?? []).map(contrastIn);
    },
    { flush: 'post' },
  );

  return contrasts;
};
