import { clamp, min, sum } from 'lodash-es';
import { oklabToSrgb } from '../../scale/oklab.ts';
import type { Oklab } from '../../scale/scale.types.ts';

export interface TextContrast {
  readonly ratio: number;
  readonly contrast: number;
}

const BYTE = 255;
const LUMINANCE = [0.2126, 0.7152, 0.0722] as const;
const SCREEN_LUMINANCE = [0.2126729, 0.7151522, 0.072175] as const;
const ENCODED_KNEE = 0.04045;
const SOFT_FLOOR = 0.022;
const SOFT_POWER = Math.SQRT2;
const LOW_CONTRAST = 0.1;
const CONTRAST_OFFSET = 0.027;
const CONTRAST_SCALE = 1.14;

const onScreen = (colour: Oklab): number[] =>
  Object.values(oklabToSrgb(colour)).map(
    (channel) => Math.round(clamp(channel, 0, 1) * BYTE) / BYTE,
  );

const decoded = (channel: number): number =>
  channel <= ENCODED_KNEE ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;

const luminanceOf = (colour: Oklab): number =>
  sum(onScreen(colour).map((channel, at) => (LUMINANCE[at] ?? 0) * decoded(channel)));

const screenLuminanceOf = (colour: Oklab): number => {
  const plain = sum(
    onScreen(colour).map((channel, at) => (SCREEN_LUMINANCE[at] ?? 0) * channel ** 2.4),
  );

  return plain + Math.max(SOFT_FLOOR - plain, 0) ** SOFT_POWER;
};

export const wcagRatio = (text: Oklab, back: Oklab): number => {
  const one = luminanceOf(text);
  const two = luminanceOf(back);

  return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05);
};

export const apcaContrast = (text: Oklab, back: Oklab): number => {
  const ink = screenLuminanceOf(text);
  const paper = screenLuminanceOf(back);

  const contrast =
    CONTRAST_SCALE * (paper > ink ? paper ** 0.56 - ink ** 0.57 : ink ** 0.62 - paper ** 0.65);

  return contrast < LOW_CONTRAST ? 0 : (contrast - CONTRAST_OFFSET) * 100;
};

export const lowestContrast = (readings: readonly TextContrast[]): TextContrast => ({
  ratio: min(readings.map(({ ratio }) => ratio)) ?? 0,
  contrast: min(readings.map(({ contrast }) => contrast)) ?? 0,
});

export const contrastOn = (text: Oklab, fills: readonly Oklab[]): TextContrast =>
  lowestContrast(
    fills.map((fill) => ({ ratio: wcagRatio(text, fill), contrast: apcaContrast(text, fill) })),
  );
