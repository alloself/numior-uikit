import { difference, max, range, sumBy } from 'lodash-es';
import { accentSelectors, scaleSheet } from '../../scale/css.ts';
import { labelKey, labelProperty } from '../../scale/label-css.ts';
import { labelOf } from '../../scale/label.ts';
import { BLACK, WHITE, distance, srgbToOklab } from '../../scale/oklab.ts';
import { statesOf } from '../../scale/predict.ts';
import { LabelTone, Scheme, Tone } from '../../scale/scale.types.ts';
import type { Declaration, Oklab, ScaleModel, ScaleSheet } from '../../scale/scale.types.ts';
import { readColour } from '../support/css-colour.ts';
import { sharedTextReader } from '../support/shared-text.ts';
import { contrastOn, lowestContrast } from '../support/text-contrast.ts';
import type { TextContrast } from '../support/text-contrast.ts';
import { computedThemeKeys, kitColours, sourceOf } from '../support/theme-source.ts';

const TONES: readonly LabelTone[] = Object.values(LabelTone);
const CUBE_LEVELS = 18;
const COARSE_LEVELS = 11;
const PRIMARY_KEY = labelKey(Tone.Primary);
const GENERAL_CLASS = ':where(.nui-theme--accent)';
const RULE = /([^{}]+)\{([^{}]*)\}/g;

const cube = (count = CUBE_LEVELS): Oklab[] => {
  const levels = range(count).map((at) => at / (count - 1));

  return levels.flatMap((red) =>
    levels.flatMap((green) => levels.map((blue) => srgbToOklab({ red, green, blue }))),
  );
};

const isWhite = (colour: Oklab): boolean => colour.l === WHITE.l;

const valueIn = (declarations: readonly Declaration[], name: string): string =>
  declarations.find((declaration) => declaration.name === name)?.value ?? '';

export class ScaleLabels {
  private readonly model: ScaleModel;

  private readonly sheet: ScaleSheet;

  private readonly expanded: (text: string) => string;

  constructor(model: ScaleModel) {
    this.model = model;
    this.sheet = scaleSheet(model);
    this.expanded = sharedTextReader(this.sheet.shared);
  }

  get tonesWithoutThemeKey(): LabelTone[] {
    const keys = computedThemeKeys();

    return TONES.filter((tone) => keys.get(labelKey(tone)) !== `var(${labelProperty(tone)})`);
  }

  get accentClassesWithoutLabel(): string[] {
    const rules = Array.from(sourceOf('generated/accent-scale.css').matchAll(RULE));

    const labelled = rules.flatMap(([, selectors = '', body = '']) =>
      body.includes(`${PRIMARY_KEY}:`) ? selectors.trim().split(/,\s+/) : [],
    );

    return difference([GENERAL_CLASS, ...accentSelectors(sourceOf('accents.css'))], labelled);
  }

  gapToModel(scheme: Scheme): number {
    return this.widestGap(scheme, TONES, (tone) =>
      valueIn(this.sheet.schemes[scheme], labelProperty(tone)),
    );
  }

  accentGapToModel(scheme: Scheme): number {
    const { primary, otherScales } = this.sheet.accent;

    return this.widestGap(scheme, TONES, (tone) =>
      valueIn([...primary, ...otherScales], labelProperty(tone)),
    );
  }

  accentKeyGapToModel(scheme: Scheme): number {
    return this.widestGap(scheme, [Tone.Primary], () =>
      valueIn(this.sheet.accent.primaryLabel, PRIMARY_KEY),
    );
  }

  isWhiteOn(scheme: Scheme, fill: Oklab): boolean {
    return isWhite(labelOf(scheme, fill));
  }

  contrast(scheme: Scheme, fill: Oklab): TextContrast {
    return this.contrastOf(scheme, fill, labelOf(scheme, fill));
  }

  contrastOfKit(scheme: Scheme): TextContrast {
    return lowestContrast(kitColours(scheme).map((fill) => this.contrast(scheme, fill)));
  }

  lowestContrast(scheme: Scheme): TextContrast {
    return lowestContrast(cube().map((fill) => this.contrast(scheme, fill)));
  }

  lostToOtherLabel(scheme: Scheme): number {
    return (
      max(
        cube().map((fill) => {
          const label = labelOf(scheme, fill);
          const other = isWhite(label) ? BLACK : WHITE;

          return (
            this.contrastOf(scheme, fill, other).contrast -
            this.contrastOf(scheme, fill, label).contrast
          );
        }),
      ) ?? Infinity
    );
  }

  darkLabelsShortOf(scheme: Scheme, contrast: number): number {
    return sumBy(cube(), (fill) => {
      const label = labelOf(scheme, fill);
      const short = this.contrastOf(scheme, fill, label).contrast < contrast;
      const blackReads = this.contrastOf(scheme, fill, BLACK).contrast >= contrast;

      return !isWhite(label) && short && blackReads ? 1 : 0;
    });
  }

  private contrastOf(scheme: Scheme, fill: Oklab, label: Oklab): TextContrast {
    const { hover, pressed } = statesOf(this.model, scheme, fill);

    return contrastOn(label, [fill, hover, pressed]);
  }

  private widestGap(
    scheme: Scheme,
    tones: readonly LabelTone[],
    textOf: (tone: LabelTone) => string,
  ): number {
    return (
      max(
        tones.flatMap((tone) => {
          const text = this.expanded(textOf(tone));

          return [...cube(COARSE_LEVELS), ...kitColours(scheme)].map((fill) =>
            distance(
              readColour(text, {
                lookup: (name) => ({ ...(name === `--color-${tone}` ? fill : BLACK), alpha: 1 }),
                dark: scheme === Scheme.Dark,
              }),
              labelOf(scheme, fill),
            ),
          );
        }),
      ) ?? Infinity
    );
  }
}
