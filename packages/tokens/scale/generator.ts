import { minBy, range, sortBy } from 'lodash-es';
import { chromaOf, distance, fromOklch, inSrgb } from './oklab.ts';
import { radixGreyReference, radixReference } from './reference.ts';
import { BASE_STEP, Scheme } from './scale.types.ts';
import type {
  BaseGrid,
  Neighbour,
  Oklab,
  Reference,
  ReferenceScale,
  ScaleStep,
  WholeSteps,
} from './scale.types.ts';

const CHROMA_GROWTH = 1.5;
const GAMUT_PASSES = 12;

const FITTING_GRID: BaseGrid = {
  lightness: [0.45, 0.6, 0.75, 0.9],
  chroma: [0.06, 0.12, 0.18],
  hues: 24,
  offset: 0,
};

const closestOf = (steps: WholeSteps, base: Oklab): Oklab =>
  minBy(Object.values(steps), (colour) => distance(colour, base)) ?? steps[BASE_STEP];

const neighbourOf = (scale: ReferenceScale, grey: boolean, base: Oklab): Neighbour => {
  const steps = { ...scale.steps, [BASE_STEP]: scale.base };
  const closest = closestOf(steps, base);

  return { grey, steps, closest, gap: distance(closest, base) };
};

const pairOf = (neighbours: readonly Neighbour[]): [Neighbour, Neighbour] => {
  const [first, ...others] = sortBy(neighbours, ({ gap }) => gap);
  const second = others.find(({ grey }) => !(first?.grey === true && grey));

  if (first === undefined || second === undefined) {
    throw new Error('A generated scale needs two reference scales');
  }

  return [first, second];
};

const shareOf = (first: Neighbour, second: Neighbour): number => {
  const near = first.gap ** 2;
  const far = second.gap ** 2;
  const between = distance(first.closest, second.closest) ** 2;

  return Math.max(0, (near + between - far) / (far + between - near)) / 2;
};

const blended = (one: Oklab, two: Oklab, share: number): Oklab => ({
  l: one.l + (two.l - one.l) * share,
  a: one.a + (two.a - one.a) * share,
  b: one.b + (two.b - one.b) * share,
});

const stepsOf = (colourOf: (step: ScaleStep) => Oklab): WholeSteps => ({
  1: colourOf(1),
  2: colourOf(2),
  3: colourOf(3),
  4: colourOf(4),
  5: colourOf(5),
  6: colourOf(6),
  7: colourOf(7),
  8: colourOf(8),
  9: colourOf(9),
  10: colourOf(10),
  11: colourOf(11),
  12: colourOf(12),
});

const shownColour = (lightness: number, chroma: number, base: Oklab): Oklab => {
  const full = chroma / chromaOf(base);

  const at = (share: number): Oklab => ({
    l: lightness,
    a: base.a * full * share,
    b: base.b * full * share,
  });

  if (inSrgb(at(1))) {
    return at(1);
  }

  return at(
    range(1, GAMUT_PASSES + 1).reduce(
      (kept, pass) => (inSrgb(at(kept + 0.5 ** pass)) ? kept + 0.5 ** pass : kept),
      0,
    ),
  );
};

export const generatedScale = (scheme: Scheme, base: Oklab): ReferenceScale => {
  const [first, second] = pairOf([
    ...radixReference()[scheme].map((scale) => neighbourOf(scale, false, base)),
    ...radixGreyReference()[scheme].map((scale) => neighbourOf(scale, true, base)),
  ]);

  const share = shareOf(first, second);
  const mixed = stepsOf((step) => blended(first.steps[step], second.steps[step], share));
  const growth = chromaOf(base) / chromaOf(closestOf(mixed, base));

  const chromaAt = (step: ScaleStep): number =>
    Math.min(chromaOf(mixed[step]) * growth, chromaOf(base) * CHROMA_GROWTH);

  const textChroma = Math.max(chromaOf(base), chromaAt(8));

  return {
    name: 'generated',
    base,
    steps: stepsOf((step) =>
      shownColour(
        mixed[step].l,
        step > BASE_STEP ? Math.min(chromaAt(step), textChroma) : chromaAt(step),
        base,
      ),
    ),
  };
};

export const basesOf = ({ lightness, chroma, hues, offset }: BaseGrid): Oklab[] =>
  lightness.flatMap((l) =>
    chroma.flatMap((c) =>
      range(hues).reduce<Oklab[]>((kept, at) => {
        const base = fromOklch(l, c, (at * 360) / hues + offset);

        return inSrgb(base) ? [...kept, base] : kept;
      }, []),
    ),
  );

export const generatedReference = (): Reference => {
  const bases = basesOf(FITTING_GRID);

  return {
    light: bases.map((base) => generatedScale(Scheme.Light, base)),
    dark: bases.map((base) => generatedScale(Scheme.Dark, base)),
  };
};
