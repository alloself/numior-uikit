import { clamp, sum } from 'lodash-es';
import { distance, linearToOklab, oklabToLinear } from '../../scale/oklab.ts';
import type { Oklab } from '../../scale/scale.types.ts';

const HUE_STEP = 3;
const LIGHTNESS_STEPS = [0.3, 0.42, 0.5, 0.55, 0.6, 0.65, 0.7, 0.76, 0.8, 0.85, 0.9, 0.95];
const CHROMA_STEPS = [0.005, 0.02, 0.05, 0.08, 0.12, 0.16, 0.2, 0.24, 0.28, 0.32];
const GAMUT_SLACK = 0.0005;
const HALF_TURN = 180;
const GREY_TINT = 0.05;
const LUMINANCE = [0.2126729, 0.7151522, 0.072175] as const;
const TOE_END = 0.008856;
const TOE_SLOPE = 903.3;

export const fromOklch = (lightness: number, chroma: number, hue: number): Oklab => ({
  l: lightness,
  a: chroma * Math.cos((hue * Math.PI) / HALF_TURN),
  b: chroma * Math.sin((hue * Math.PI) / HALF_TURN),
});

const inSrgb = (colour: Oklab): boolean =>
  oklabToLinear(colour).every((channel) => channel >= -GAMUT_SLACK && channel <= 1 + GAMUT_SLACK);

export const srgbExcess = (colour: Oklab): number => {
  const [red, green, blue] = oklabToLinear(colour);

  return distance(colour, linearToOklab(clamp(red, 0, 1), clamp(green, 0, 1), clamp(blue, 0, 1)));
};

export const shownLightness = (colour: Oklab): number => {
  const luminance = sum(
    oklabToLinear(colour).map((channel, at) => clamp(channel, 0, 1) * (LUMINANCE[at] ?? 0)),
  );

  return luminance <= TOE_END ? TOE_SLOPE * luminance : 116 * Math.cbrt(luminance) - 16;
};

export const gamutBases = (): Oklab[] =>
  Array.from({ length: 360 / HUE_STEP }, (_, turn) => turn * HUE_STEP).flatMap((hue) =>
    LIGHTNESS_STEPS.flatMap((lightness) =>
      CHROMA_STEPS.reduce<Oklab[]>((kept, chroma) => {
        const base = fromOklch(lightness, chroma, hue);

        return inSrgb(base) ? [...kept, base] : kept;
      }, []),
    ),
  );

export const sampleBases = (every: number): Oklab[] =>
  gamutBases().reduce<Oklab[]>(
    (kept, base, index) => (index % every === 0 ? [...kept, base] : kept),
    [],
  );

export const tintedGreys = (): Oklab[] =>
  Array.from({ length: 360 / HUE_STEP }, (_, turn) => fromOklch(0.55, GREY_TINT, turn * HUE_STEP));

export const greyBases = (): Oklab[] =>
  [0, 0.2, 0.6, 1].map((lightness) => fromOklch(lightness, 0, 0));

export const hueTurn = (one: Oklab, two: Oklab): number => {
  const turn = ((Math.atan2(one.b, one.a) - Math.atan2(two.b, two.a)) * HALF_TURN) / Math.PI;

  return Math.abs(((((turn + HALF_TURN) % 360) + 360) % 360) - HALF_TURN);
};
