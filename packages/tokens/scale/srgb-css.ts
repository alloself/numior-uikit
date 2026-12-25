import { round } from 'lodash-es';
import { WCAG } from './contrast.types.ts';
import type { LinearWeights } from './contrast.types.ts';

const DIGITS = 8;

export const exact = (value: number): string => String(round(value, DIGITS));

export const shown = (channel: string): string => `clamp(0, ${channel}, 1)`;

export const weighed = (
  [red, green, blue]: LinearWeights,
  read: (channel: string) => string,
): string => `${red} * ${read('r')} + ${green} * ${read('g')} + ${blue} * ${read('b')}`;

export const WCAG_LUMINANCE = weighed(WCAG.weights, shown);
