import { LABEL_LUMINANCE, LABEL_RULE } from './contrast.types.ts';
import { SRGB_CHANNELS, SWITCH_GAIN, Scheme } from './scale.types.ts';
import type { Declaration, LabelTone } from './scale.types.ts';
import { WCAG_LUMINANCE, exact, shown } from './srgb-css.ts';

const FILL = '--nui-scale-fill';

const channelsProperty = (scheme: Scheme): string => `--nui-scale-label-${scheme}`;

const channelsShared = (scheme: Scheme): Declaration[] => {
  const { whiteBelow, tintFrom, tintTo } = LABEL_RULE[scheme];
  const name = channelsProperty(scheme);
  const slope = exact(LABEL_LUMINANCE / (tintTo - tintFrom));

  const channels = SRGB_CHANNELS.map(
    (channel) => `max(var(${name}-white), ${channel} * (var(${name}-share)))`,
  );

  return [
    { name: `${name}-white`, value: `clamp(0, (${whiteBelow} - alpha) * ${SWITCH_GAIN}, 1)` },
    {
      name: `${name}-share`,
      value: `clamp(0, (alpha - ${tintFrom}) * ${slope}, ${exact(LABEL_LUMINANCE)}) / max(alpha, ${whiteBelow})`,
    },
    { name, value: `${channels.join(' ')} / 1` },
  ];
};

export const labelKey = (tone: LabelTone): string => `--color-${tone}-foreground`;

export const labelProperty = (tone: LabelTone): string => `--nui-${tone}-label`;

export const labelShared = (): Declaration[] => [
  { name: FILL, value: `${SRGB_CHANNELS.map(shown).join(' ')} / calc(${WCAG_LUMINANCE})` },
  ...Object.values(Scheme).flatMap(channelsShared),
];

export const labelValue = (scheme: Scheme, tone: LabelTone): string =>
  `color(from color(from var(--color-${tone}) srgb-linear var(${FILL})) srgb-linear var(${channelsProperty(scheme)}))`;
