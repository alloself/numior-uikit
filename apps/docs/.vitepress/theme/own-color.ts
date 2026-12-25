import { clamp, compact, min } from 'lodash-es';
import type { LabelContrast } from './theme.types';

type Channels = readonly number[];

const HEX_RE = /^#?([\da-f]{3}|[\da-f]{6})$/iu;
const SRGB_RE = /^color\(srgb (\S+) (\S+) (\S+?)\)$/u;
const WCAG_WEIGHTS = [0.2126, 0.7152, 0.0722];
const APCA_WEIGHTS = [0.2126729, 0.7151522, 0.072175];
const WCAG_FLARE = 0.05;
const SOFT_BLACK = 0.022;
const SOFT_BLACK_POWER = Math.SQRT2;
const BYTE = 255;

export const DEFAULT_OWN_COLOR = '#6d28d9';

export const ENOUGH_WCAG = 4.5;

export const hexColorOf = (text: string): string | undefined => {
  const digits = HEX_RE.exec(text.trim())?.[1]?.toLowerCase();

  if (digits === undefined) {
    return undefined;
  }

  return `#${digits.length === 3 ? digits.replaceAll(/./gu, '$&$&') : digits}`;
};

const weighed = (channels: Channels, weights: Channels): number =>
  channels.reduce((sum, channel, at) => sum + channel * (weights[at] ?? 0), 0);

const linear = (channel: number): number =>
  channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;

const wcagOf = (label: Channels, fill: Channels): number => {
  const one = weighed(label.map(linear), WCAG_WEIGHTS) + WCAG_FLARE;
  const two = weighed(fill.map(linear), WCAG_WEIGHTS) + WCAG_FLARE;

  return Math.max(one, two) / Math.min(one, two);
};

const screenLuminanceOf = (channels: Channels): number => {
  const plain = weighed(
    channels.map((channel) => channel ** 2.4),
    APCA_WEIGHTS,
  );

  return plain + Math.max(SOFT_BLACK - plain, 0) ** SOFT_BLACK_POWER;
};

const apcaOf = (label: Channels, fill: Channels): number => {
  const ink = screenLuminanceOf(label);
  const paper = screenLuminanceOf(fill);

  const contrast = 1.14 * (paper > ink ? paper ** 0.56 - ink ** 0.57 : ink ** 0.62 - paper ** 0.65);

  return contrast < 0.1 ? 0 : (contrast - 0.027) * 100;
};

const onScreen = (channel: string): number =>
  Math.round(clamp(Number(channel), 0, 1) * BYTE) / BYTE;

const channelsOf = (color: string): Channels | undefined => {
  const [, ...channels] = SRGB_RE.exec(color) ?? [];

  return channels.length === 0 ? undefined : channels.map(onScreen);
};

export const labelContrastOf = (
  label: string,
  fills: readonly string[],
): LabelContrast | undefined => {
  const ink = channelsOf(label);
  const papers = compact(fills.map(channelsOf));

  if (ink === undefined || papers.length < fills.length) {
    return undefined;
  }

  return {
    wcag: min(papers.map((paper) => wcagOf(ink, paper))) ?? 0,
    apca: min(papers.map((paper) => apcaOf(ink, paper))) ?? 0,
  };
};
