import { round } from 'lodash-es';
import {
  APCA,
  INK_DIFFERENCE,
  INK_RATIO,
  INK_RULE,
  LIGHTNESS_ROOT,
  SRGB_CURVE,
  WCAG,
} from './contrast.types.ts';
import type { LinearWeights } from './contrast.types.ts';
import { Scheme } from './scale.types.ts';
import type { Declaration } from './scale.types.ts';

const DIGITS = 8;
const SPLIT = '--nui-scale-ink-split';

const numeral = (value: number): string => String(round(value, DIGITS));

const goalProperty = (scheme: Scheme): string => `--nui-scale-${scheme}-ink-goal`;

const gapProperty = (scheme: Scheme): string => `--nui-scale-${scheme}-ink-gap`;

const weighed = ([red, green, blue]: LinearWeights, read: (channel: string) => string): string =>
  `${red} * ${read('r')} + ${green} * ${read('g')} + ${blue} * ${read('b')}`;

const shown = (channel: string): string => `clamp(0, ${channel}, 1)`;

const encoded = (channel: string): string =>
  `max(${SRGB_CURVE.slope} * pow(${shown(channel)}, ${numeral(1 / SRGB_CURVE.gamma)}) - ${SRGB_CURVE.offset}, 0)`;

const greyLightness = (channel: string): string =>
  `pow((${channel} + ${SRGB_CURVE.offset}) / ${SRGB_CURVE.slope}, ${numeral(SRGB_CURVE.gamma / LIGHTNESS_ROOT)})`;

const WCAG_LUMINANCE = weighed(WCAG.weights, shown);

const APCA_LUMINANCE = weighed(
  APCA.weights,
  (channel) => `pow(${encoded(channel)}, ${APCA.gamma})`,
);

const APCA_LIGHTNESS = greyLightness(`pow(${APCA_LUMINANCE}, ${numeral(1 / APCA.gamma)})`);

const WCAG_GOAL = `pow(max((${WCAG_LUMINANCE} + ${WCAG.flare}) / ${numeral(INK_RATIO)} - ${WCAG.flare}, 0), ${numeral(1 / LIGHTNESS_ROOT)})`;

const apcaGoal = (scheme: Scheme): string => {
  const { back, text } = APCA.powers[scheme];
  const sign = scheme === Scheme.Light ? '-' : '+';

  return greyLightness(
    `pow(max(pow(${APCA_LUMINANCE}, ${back}) ${sign} ${numeral(INK_DIFFERENCE)}, 0), ${numeral(1 / (text * APCA.gamma))})`,
  );
};

const GOALS: Readonly<Record<Scheme, string>> = {
  light: `min(${WCAG_GOAL}, ${apcaGoal(Scheme.Light)})`,
  dark: apcaGoal(Scheme.Dark),
};

const GAPS: Readonly<Record<Scheme, string>> = {
  light: `${APCA_LIGHTNESS} - alpha`,
  dark: `alpha - ${APCA_LIGHTNESS}`,
};

export const inkShared = (): Declaration[] => [
  {
    name: SPLIT,
    value: 'calc(2 * alpha * l) calc(2 * alpha * a) calc(2 * alpha * b) / calc(2 * alpha - 1)',
  },
  ...Object.values(Scheme).flatMap((scheme) => [
    { name: goalProperty(scheme), value: `0 0 0 / calc(${GOALS[scheme]})` },
    { name: gapProperty(scheme), value: `r g b / calc(${GAPS[scheme]})` },
  ]),
];

const moved = (scheme: Scheme, ink: string, goal: string, gain: number): string => {
  const joined = `color-mix(in oklab, ${ink}, ${goal})`;
  const split = `oklab(from ${joined} var(${SPLIT}))`;
  const measured = `color(from ${split} srgb-linear var(${gapProperty(scheme)}))`;
  const sign = scheme === Scheme.Light ? '-' : '+';
  const shift = gain === 1 ? 'alpha' : `${gain} * alpha`;

  return `oklab(from ${measured} calc(l ${sign} ${shift}) a b / 1)`;
};

export const inkStages = (
  scheme: Scheme,
  ink: string,
  plain: string,
  fill: string,
): Declaration[] => {
  const goal = `var(${ink}-goal)`;

  return [
    { name: `${ink}-plain`, value: plain },
    { name: `${ink}-goal`, value: `color(from ${fill} srgb-linear var(${goalProperty(scheme)}))` },
    { name: `${ink}-near`, value: moved(scheme, `var(${ink}-plain)`, goal, 1) },
    { name: ink, value: moved(scheme, `var(${ink}-near)`, goal, INK_RULE.secondPass[scheme]) },
  ];
};

export const inkRegistered = (ink: string): string[] => [`${ink}-plain`, `${ink}-near`];
