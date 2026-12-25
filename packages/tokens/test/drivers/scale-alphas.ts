import { clamp, max } from 'lodash-es';
import { alphaOf, overPaper } from '../../scale/alpha.ts';
import { renderScale, scaleSheet } from '../../scale/css.ts';
import { fromOklch, hexToOklab, oklabToSrgb } from '../../scale/oklab.ts';
import { greyScaleOf, scaleOf } from '../../scale/predict.ts';
import { ALPHA_PAPER, BASE_STEP, Scheme, Tone } from '../../scale/scale.types.ts';
import type { AlphaColour, Oklab, ScaleModel, ScaleSheet, Srgb } from '../../scale/scale.types.ts';
import { readColour } from '../support/css-colour.ts';
import { sampleBases } from '../support/gamut.ts';
import { publishedAlphas } from '../support/radix-alpha.ts';
import { computedThemeKeys, kitColours, kitGrey, missingKeys } from '../support/theme-source.ts';

const LEVELS = 255;
const SAMPLE_EVERY = 29;
const SCHEME_TEXT = /var\((--nui-scale-alpha-[a-z]+)\)/g;
const ALPHA_KEY = /^--color-[a-z]+-a\d+$/;
const KEY_PARTS = /^--color-([a-z]+)-a(\d+)$/;
const ANY_SOLID = `--color-${Tone.Primary}-a${BASE_STEP}`;
const FITS_SLACK = 0.000001;
const PUBLISHED_LEVEL = 17 / LEVELS;

const PUBLISHED_PAPER: Readonly<Record<Scheme, Srgb>> = {
  light: ALPHA_PAPER.light,
  dark: { red: PUBLISHED_LEVEL, green: PUBLISHED_LEVEL, blue: PUBLISHED_LEVEL },
};

const solidRead = (scale: string, step: number): string =>
  `var(--color-${scale}-${step}, var(${step === BASE_STEP ? `--color-${scale}` : `--nui-${scale}-${step}`}))`;

const ANY_SOLID_READ = solidRead(Tone.Primary, BASE_STEP);

const EDGE_SOLIDS: readonly Oklab[] = [
  fromOklch(1, 0, 0),
  fromOklch(0, 0, 0),
  hexToOklab('#18181b'),
  hexToOklab('#111111'),
  hexToOklab('#0a0a0a'),
  hexToOklab('#120a0a'),
  fromOklch(0.12, 0.02, 265),
  fromOklch(0.6, 0.3, 145),
  fromOklch(0.93, 0.2, 100),
];

const channelsOf = (colour: Srgb): number[] => [colour.red, colour.green, colour.blue];

const shownOf = (colour: Srgb): number[] =>
  channelsOf(colour).map((channel) => clamp(channel, 0, 1));

const gapInLevels = (one: readonly number[], two: readonly number[]): number =>
  (max(one.map((channel, at) => Math.abs(channel - (two[at] ?? 0)))) ?? 0) * LEVELS;

const fits = (scheme: Scheme, solid: Srgb): boolean => {
  const papers = channelsOf(ALPHA_PAPER[scheme]);
  const lifts = channelsOf(solid).map((channel, at) => channel - (papers[at] ?? 0));

  return (
    scheme === Scheme.Light ||
    lifts.every((lift) => lift >= -FITS_SLACK) ||
    lifts.every((lift) => lift <= FITS_SLACK)
  );
};

export class ScaleAlphas {
  private readonly model: ScaleModel;

  private readonly sheet: ScaleSheet;

  private readonly themeKeys = computedThemeKeys();

  constructor(model: ScaleModel) {
    this.model = model;
    this.sheet = scaleSheet(model);
  }

  get keys(): string[] {
    return this.sheet.alphas.map(({ name }) => name);
  }

  get keysToWrite(): string[] {
    return missingKeys(this.themeKeys, this.sheet.alphas);
  }

  get keysToRemove(): string[] {
    const emitted = new Set(this.keys);

    return Array.from(this.themeKeys.keys()).filter(
      (name) => ALPHA_KEY.test(name) && !emitted.has(name),
    );
  }

  get keysOffTheirStep(): string[] {
    return this.sheet.alphas.reduce<string[]>((off, { name, value }) => {
      const [, scale = '', step = ''] = KEY_PARTS.exec(name) ?? [];

      const read = solidRead(scale, Number(step));

      return value === this.valueOf(ANY_SOLID).replace(ANY_SOLID_READ, read) ? off : [...off, name];
    }, []);
  }

  valueOf(key: string): string {
    return this.sheet.alphas.find(({ name }) => name === key)?.value ?? '';
  }

  schemeText(scheme: Scheme, name: string): string {
    return this.sheet.schemes[scheme].find((declaration) => declaration.name === name)?.value ?? '';
  }

  scopesDeclaring(name: string): number {
    return renderScale(this.sheet).split(`${name}:`).length - 1;
  }

  alphaFor(scheme: Scheme, hex: string): AlphaColour {
    return this.written(scheme, hexToOklab(hex));
  }

  gapToModel(scheme: Scheme): number {
    return (
      max(
        this.solids(scheme).map((solid) => {
          const written = this.written(scheme, solid);
          const expected = alphaOf(scheme, oklabToSrgb(solid));

          return Math.max(
            Math.abs(written.alpha - expected.alpha) * LEVELS,
            gapInLevels(
              channelsOf(overPaper(written, ALPHA_PAPER[scheme])),
              channelsOf(overPaper(expected, ALPHA_PAPER[scheme])),
            ),
          );
        }),
      ) ?? Infinity
    );
  }

  gapToSolidWhereItFits(scheme: Scheme): number {
    return (
      max(
        this.solids(scheme).map((solid) =>
          fits(scheme, oklabToSrgb(solid)) ? this.gapToSolid(scheme, solid) : 0,
        ),
      ) ?? Infinity
    );
  }

  widestGapToSolid(scheme: Scheme): number {
    return max(this.solids(scheme).map((solid) => this.gapToSolid(scheme, solid))) ?? Infinity;
  }

  gapToSolidOfKitColours(scheme: Scheme): number {
    return (
      max(
        kitColours(scheme).flatMap((base) =>
          [base, ...Object.values(scaleOf(this.model, scheme, base))].map((solid) =>
            this.gapToSolid(scheme, solid),
          ),
        ),
      ) ?? Infinity
    );
  }

  gapToSolidOfKitGrey(scheme: Scheme): number {
    const grey = kitGrey();

    return (
      max(
        [grey, ...Object.values(greyScaleOf(this.model, scheme, grey))].map((solid) =>
          this.gapToSolid(scheme, solid),
        ),
      ) ?? Infinity
    );
  }

  fartherThanPublished(scheme: Scheme): number {
    return (
      max(
        publishedAlphas(scheme).map(({ solid, alpha }) => {
          const paper = PUBLISHED_PAPER[scheme];

          const ours = gapInLevels(
            channelsOf(overPaper(alphaOf(scheme, solid, paper), paper)),
            shownOf(solid),
          );

          return ours - gapInLevels(channelsOf(overPaper(alpha, paper)), shownOf(solid));
        }),
      ) ?? Infinity
    );
  }

  alphaGapToPublished(scheme: Scheme): number {
    return (
      max(
        publishedAlphas(scheme).map(({ solid, alpha }) =>
          Math.abs(alphaOf(scheme, solid, PUBLISHED_PAPER[scheme]).alpha - alpha.alpha),
        ),
      ) ?? Infinity
    );
  }

  get publishedSteps(): number {
    return publishedAlphas(Scheme.Light).length + publishedAlphas(Scheme.Dark).length;
  }

  private gapToSolid(scheme: Scheme, solid: Oklab): number {
    return gapInLevels(
      channelsOf(overPaper(this.written(scheme, solid), ALPHA_PAPER[scheme])),
      shownOf(oklabToSrgb(solid)),
    );
  }

  private solids(scheme: Scheme): Oklab[] {
    return [
      ...EDGE_SOLIDS,
      ...[...sampleBases(SAMPLE_EVERY), ...kitColours(scheme)].flatMap((base) => [
        base,
        ...Object.values(scaleOf(this.model, scheme, base)),
        ...Object.values(greyScaleOf(this.model, scheme, base)),
      ]),
    ];
  }

  private written(scheme: Scheme, solid: Oklab): AlphaColour {
    const text = this.valueOf(ANY_SOLID)
      .replace(ANY_SOLID_READ, 'var(--solid)')
      .replace(SCHEME_TEXT, (_, name: string) => this.schemeText(scheme, name));

    const colour = readColour(text, {
      lookup: () => ({ ...solid, alpha: 1 }),
      dark: scheme === Scheme.Dark,
    });

    return { ...oklabToSrgb(colour), alpha: colour.alpha };
  }
}
