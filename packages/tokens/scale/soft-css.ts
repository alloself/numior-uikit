import { solidOf } from './css-text.ts';
import { SOFT_SHARE, SOFT_STEP, SoftState } from './scale.types.ts';
import type { Declaration, Tone } from './scale.types.ts';

const LAYER = 'var(--color-layer, var(--color-surface))';
const FLOOR = 'var(--soft-min-lightness)';

const softValue = (tone: Tone, share: number): string =>
  `oklab(from color-mix(in oklab, ${solidOf(tone, SOFT_STEP)} ${share}%, ${LAYER}) max(l, ${FLOOR}) a b)`;

export const softsOf = (tone: Tone): Declaration[] => [
  { name: `--color-${tone}-${SoftState.Rest}`, value: softValue(tone, SOFT_SHARE.rest) },
  { name: `--color-${tone}-${SoftState.Hover}`, value: softValue(tone, SOFT_SHARE.hover) },
  { name: `--color-${tone}-${SoftState.Pressed}`, value: solidOf(tone, SOFT_STEP) },
];
