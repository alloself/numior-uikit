import { round } from 'lodash-es';
import { read, solidOf } from './css-text.ts';
import {
  ALPHA_FLOOR,
  ALPHA_PAPER,
  BASE_STEP,
  SRGB_CHANNELS,
  SWITCH_GAIN,
  Scheme,
} from './scale.types.ts';
import type { Declaration, ScaleStep, Srgb } from './scale.types.ts';

const DIGITS = 7;
const COVER = '--nui-scale-alpha-cover';
const CHANNELS = '--nui-scale-alpha-channels';
const ALL_STEPS: readonly ScaleStep[] = [1, 2, 3, 4, 5, 6, 7, 8, BASE_STEP, 10, 11, 12];

const papersOf = ({ red, green, blue }: Srgb): string[] =>
  [red, green, blue].map((channel) => String(round(channel, DIGITS)));

const perChannel = (scheme: Scheme, write: (channel: string, paper: string) => string): string[] =>
  papersOf(ALPHA_PAPER[scheme]).map((paper, at) => write(SRGB_CHANNELS[at] ?? '', paper));

const coverOf = (scheme: Scheme): string => {
  if (scheme === Scheme.Light) {
    return `1 - min(${SRGB_CHANNELS.join(', ')})`;
  }

  const rise = `max(${perChannel(scheme, (channel, paper) => `(${channel} - ${paper}) / (1 - ${paper})`).join(', ')})`;
  const fall = `1 - min(${perChannel(scheme, (channel, paper) => `${channel} / ${paper}`).join(', ')})`;

  return `max(${rise}, min(${fall}, 1 - ${SWITCH_GAIN} * ${rise}))`;
};

const channelsOf = (scheme: Scheme): string =>
  perChannel(
    scheme,
    (channel, paper) => `calc(${paper} + (${channel} - ${paper}) / max(alpha, ${ALPHA_FLOOR}))`,
  ).join(' ');

const laid = (solid: string, cover: string, channels: string): string =>
  `color(from color(from ${solid} srgb r g b / calc(${cover})) srgb ${channels})`;

export const alphaIn = (scheme: Scheme, solid: string): string =>
  laid(solid, coverOf(scheme), channelsOf(scheme));

export const alphaShared = (scheme: Scheme): Declaration[] => [
  { name: COVER, value: coverOf(scheme) },
  { name: CHANNELS, value: channelsOf(scheme) },
];

export const alphasOf = (scale: string): Declaration[] =>
  ALL_STEPS.map((step) => ({
    name: `--color-${scale}-a${step}`,
    value: laid(solidOf(scale, step), read(COVER), read(CHANNELS)),
  }));
