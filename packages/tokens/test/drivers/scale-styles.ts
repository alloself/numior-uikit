import { readFileSync } from 'node:fs';
import { max } from 'lodash-es';
import {
  accentSelectors,
  renderAccentScale,
  renderScale,
  scaleSheet,
  stepProperty,
} from '../../scale/css.ts';
import { distance } from '../../scale/oklab.ts';
import { greyScaleOf, scaleOf } from '../../scale/predict.ts';
import { FORMULA_STEPS, GREY, MIXED_STEPS, Scheme, Tone } from '../../scale/scale.types.ts';
import type {
  Declaration,
  FittedStep,
  Oklab,
  ScaleModel,
  ScaleSheet,
  ScaleSteps,
} from '../../scale/scale.types.ts';
import { readColour } from '../support/css-colour.ts';
import type { CssColour } from '../support/css-colour.ts';
import { sampleBases } from '../support/gamut.ts';

const SOURCE = new URL('../../src/', import.meta.url);
const STEPS: readonly FittedStep[] = [...MIXED_STEPS, ...FORMULA_STEPS];
const TONES: readonly Tone[] = Object.values(Tone);
const SAMPLE_EVERY = 29;
const SHARED_READ = /var\((--nui-scale-[a-z0-9-]+)\)/g;
const BASE_KEY = /^--color-/;
const SPACE = /\s+/g;
const THEME_INLINE = /@theme inline\s*\{([^}]*)\}/;

const compact = (text: string): string => text.replace(SPACE, '');

const sourceOf = (name: string): string => readFileSync(new URL(name, SOURCE), 'utf8');

export class ScaleStyles {
  private readonly model: ScaleModel;

  private readonly sheet: ScaleSheet;

  private readonly shared: ReadonlyMap<string, string>;

  constructor(model: ScaleModel) {
    this.model = model;
    this.sheet = scaleSheet(model);
    this.shared = new Map(this.sheet.shared.map(({ name, value }) => [name, value]));
  }

  get registered(): readonly string[] {
    return this.sheet.registered;
  }

  get text(): string {
    return `${this.renderedScale}${this.renderedAccent}`;
  }

  get renderedScale(): string {
    return compact(renderScale(this.sheet));
  }

  get committedScale(): string {
    return compact(sourceOf('generated/scale.css'));
  }

  get renderedAccent(): string {
    return compact(renderAccentScale(this.sheet, accentSelectors(sourceOf('accents.css'))));
  }

  get committedAccent(): string {
    return compact(sourceOf('generated/accent-scale.css'));
  }

  get stepsWithoutThemeKey(): string[] {
    const keys = compact(THEME_INLINE.exec(sourceOf('theme.css'))?.[1] ?? '');

    return [...TONES, GREY].flatMap((scale) =>
      STEPS.reduce<string[]>((missing, step) => {
        const alias = `--color-${scale}-${step}:var(${stepProperty(scale, step)});`;

        return keys.includes(alias) ? missing : [...missing, alias];
      }, []),
    );
  }

  valueOf(scheme: Scheme, name: string): string {
    return this.sheet.schemes[scheme].find((declaration) => declaration.name === name)?.value ?? '';
  }

  sharedValueOf(name: string): string {
    return this.shared.get(name) ?? '';
  }

  gapToModel(scheme: Scheme): number {
    return (
      max(
        sampleBases(SAMPLE_EVERY).map((base) => {
          const computed = this.computed(this.sheet.schemes[scheme], scheme, base);
          const tones = scaleOf(this.model, scheme, base);
          const greys = greyScaleOf(this.model, scheme, base);

          return Math.max(
            this.gapOf(computed, GREY, greys),
            max(TONES.map((tone) => this.gapOf(computed, tone, tones))) ?? 0,
          );
        }),
      ) ?? 0
    );
  }

  accentGapToModel(scheme: Scheme): number {
    return (
      max(
        sampleBases(SAMPLE_EVERY).map((base) =>
          this.gapOf(
            this.computed(this.sheet.accent, scheme, base),
            Tone.Primary,
            scaleOf(this.model, scheme, base),
          ),
        ),
      ) ?? 0
    );
  }

  private gapOf(
    computed: (name: string) => CssColour,
    scale: string,
    expected: ScaleSteps,
  ): number {
    return (
      max(STEPS.map((step) => distance(computed(stepProperty(scale, step)), expected[step]))) ?? 0
    );
  }

  private computed(
    declarations: readonly Declaration[],
    scheme: Scheme,
    base: Oklab,
  ): (name: string) => CssColour {
    const values = new Map(declarations.map(({ name, value }) => [name, value]));
    const known = new Map<string, CssColour>();

    const lookup = (name: string): CssColour => {
      if (BASE_KEY.test(name)) {
        return { ...base, alpha: 1 };
      }

      const held = known.get(name);

      if (held !== undefined) {
        return held;
      }

      const text = (values.get(name) ?? '').replace(
        SHARED_READ,
        (_, shared: string) => `(${this.shared.get(shared) ?? ''})`,
      );

      const colour = readColour(text, { lookup, dark: scheme === Scheme.Dark });

      known.set(name, colour);

      return colour;
    };

    return lookup;
  }
}
