import { clamp } from 'lodash-es';
import { shownLinear, wcagLuminance } from './contrast.ts';
import { LABEL_LUMINANCE, LABEL_RULE } from './contrast.types.ts';
import { WHITE, linearToOklab } from './oklab.ts';
import type { Oklab, Scheme } from './scale.types.ts';

export const labelOf = (scheme: Scheme, fill: Oklab): Oklab => {
  const { whiteBelow, tintFrom, tintTo } = LABEL_RULE[scheme];
  const luminance = wcagLuminance(fill);

  if (luminance < whiteBelow) {
    return WHITE;
  }

  const tint = clamp((luminance - tintFrom) / (tintTo - tintFrom), 0, 1);
  const share = (LABEL_LUMINANCE * tint) / luminance;
  const [red = 0, green = 0, blue = 0] = shownLinear(fill).map((channel) => channel * share);

  return linearToOklab(red, green, blue);
};
