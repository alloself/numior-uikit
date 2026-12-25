import { round } from 'lodash-es';
import { BASE_STEP } from './scale.types.ts';
import type { FittedStep, ScaleStep } from './scale.types.ts';

const DIGITS = 4;

export const numeral = (value: number): string => String(round(value, DIGITS));

export const product = (weight: number, factor: string): string => {
  if (round(weight, DIGITS) === 0) {
    return '';
  }

  return factor === '' ? numeral(weight) : `${numeral(weight)} * ${factor}`;
};

export const chain = (parts: readonly string[]): string => {
  const text = parts.filter((part) => part !== '').join(' + ');

  return text === '' ? '0' : text;
};

export const read = (name: string): string => `var(${name})`;

export const stepProperty = (scale: string, step: FittedStep): string => `--nui-${scale}-${step}`;

export const solidOf = (scale: string, step: ScaleStep): string =>
  `var(--color-${scale}-${step}, ${read(step === BASE_STEP ? `--color-${scale}` : stepProperty(scale, step))})`;
