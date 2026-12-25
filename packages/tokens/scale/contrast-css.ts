import {
  APCA,
  INK_DIFFERENCE,
  INK_RATIO,
  INK_RULE,
  LIGHTNESS_ROOT,
  SRGB_CURVE,
  WCAG,
} from './contrast.types.ts';
import { Scheme } from './scale.types.ts';
import type { Declaration } from './scale.types.ts';
import { WCAG_LUMINANCE, exact, shown, weighed } from './srgb-css.ts';

const SPLIT = '--nui-scale-ink-split';

const goalProperty = (scheme: Scheme): string => `--nui-scale-${scheme}-ink-goal`;

const gapProperty = (scheme: Scheme): string => `--nui-scale-${scheme}-ink-gap`;

const encoded = (channel: string): string =>
  `max(${SRGB_CURVE.slope} * pow(${shown(channel)}, ${exact(1 / SRGB_CURVE.gamma)}) - ${SRGB_CURVE.offset}, 0)`;

const greyLightness = (channel: string): string =>
  `pow((${channel} + ${SRGB_CURVE.offset}) / ${SRGB_CURVE.slope}, ${exact(SRGB_CURVE.gamma / LIGHTNESS_ROOT)})`;

const APCA_LUMINANCE = weighed(
  APCA.weights,
  (channel) => `pow(${encoded(channel)}, ${APCA.gamma})`,
);

const APCA_LIGHTNESS = greyLightness(`pow(${APCA_LUMINANCE}, ${exact(1 / APCA.gamma)})`);

const WCAG_GOAL = `pow(max((${WCAG_LUMINANCE} + ${WCAG.flare}) / ${exact(INK_RATIO)} - ${WCAG.flare}, 0), ${exact(1 / LIGHTNESS_ROOT)})`;

const apcaGoal = (scheme: Scheme): string => {
  const { back, text } = APCA.powers[scheme];
  const sign = scheme === Scheme.Light ? '-' : '+';

  return greyLightness(
    `pow(max(pow(${APCA_LUMINANCE}, ${back}) ${sign} ${exact(INK_DIFFERENCE)}, 0), ${exact(1 / (text * APCA.gamma))})`,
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
