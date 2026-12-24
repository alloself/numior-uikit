import { readFileSync } from 'node:fs';
import { max, min, range } from 'lodash-es';
import {
  accentSelectors,
  renderAccentScale,
  renderScale,
  scaleSheet,
  stepProperty,
} from '../../scale/css.ts';
import { distance } from '../../scale/oklab.ts';
import { greyScaleOf, scaleOf, statesOf } from '../../scale/predict.ts';
import { radixReference } from '../../scale/reference.ts';
import {
  FORMULA_STEPS,
  FillState,
  GREY,
  MIXED_STEPS,
  SHIFTED_STEP,
  Scheme,
  Tone,
} from '../../scale/scale.types.ts';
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
import { fromOklch, sampleBases, shownLightness, srgbExcess } from '../support/gamut.ts';

const SOURCE = new URL('../../src/', import.meta.url);
const STEPS: readonly FittedStep[] = [...MIXED_STEPS, ...FORMULA_STEPS, SHIFTED_STEP];
const TONES: readonly Tone[] = Object.values(Tone);
const OKLCH = String.raw`oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)`;

const KIT_COLOUR = new RegExp(
  String.raw`--color-(?:${TONES.join('|')}):\s*light-dark\(\s*${OKLCH},\s*${OKLCH}\s*\)`,
  'g',
);

const SAMPLE_EVERY = 29;
const SAME_STEP = 0.00002;
const SHARED_READ = /var\((--nui-scale-[a-z0-9-]+)\)/g;
const SWEEP_STEPS = 256;
const FILL_STATES: readonly FillState[] = Object.values(FillState);

const EDGE_BASES: readonly Oklab[] = [
  fromOklch(0.08, 0.04, 265),
  fromOklch(0.18, 0.09, 25),
  fromOklch(0.97, 0.03, 100),
  fromOklch(0.99, 0.01, 200),
];

const BASE_KEY = /^--color-/;
const SPACE = /\s+/g;
const OPENED = /\(\s+/g;
const CLOSED = /\s+\)/g;
const THEME_INLINE = /@theme inline\s*\{([^}]*)\}/g;
const DECLARATION = /(--[\w-]+):\s*([^;]+);/g;

const ACCENT_SCOPES = /^:where\(([^)]*)\)/;

const STATE_KEY = new RegExp(String.raw`^--color-([a-z]+)-(?:${FILL_STATES.join('|')})$`);
const LABEL_TONES: readonly string[] = ['secondary', 'neutral'];

const spaced = (text: string): string =>
  text.replace(SPACE, ' ').replace(OPENED, '(').replace(CLOSED, ')').trim();

const grey = (lightness: number): Oklab => ({ l: lightness, a: 0, b: 0 });

const sweep = (): Oklab[] => range(SWEEP_STEPS).map((at) => grey(at / (SWEEP_STEPS - 1)));

const sourceOf = (name: string): string => readFileSync(new URL(name, SOURCE), 'utf8');

export class ScaleStyles {
  private readonly model: ScaleModel;

  private readonly sheet: ScaleSheet;

  private readonly shared: ReadonlyMap<string, string>;

  private readonly themeKeys: ReadonlyMap<string, string>;

  private readonly expansions = new Map<string, string>();

  constructor(model: ScaleModel) {
    this.model = model;
    this.sheet = scaleSheet(model);
    this.shared = new Map(this.sheet.shared.map(({ name, value }) => [name, value]));

    this.themeKeys = new Map(
      Array.from(sourceOf('theme.css').matchAll(THEME_INLINE), ([, block = '']) => block).flatMap(
        (block) =>
          Array.from(block.matchAll(DECLARATION), ([, name = '', value = '']): [string, string] => [
            name,
            spaced(value),
          ]),
      ),
    );
  }

  get registered(): readonly string[] {
    return this.sheet.registered;
  }

  get text(): string {
    return `${this.renderedScale}${this.renderedAccent}`;
  }

  get renderedScale(): string {
    return spaced(renderScale(this.sheet));
  }

  get committedScale(): string {
    return spaced(sourceOf('generated/scale.css'));
  }

  get renderedAccent(): string {
    return spaced(renderAccentScale(this.sheet, accentSelectors(sourceOf('accents.css'))));
  }

  get committedAccent(): string {
    return spaced(sourceOf('generated/accent-scale.css'));
  }

  get accentPresets(): string[] {
    return accentSelectors(sourceOf('accents.css'));
  }

  get accentScopes(): string[] {
    const [, list = ''] = ACCENT_SCOPES.exec(this.committedAccent) ?? [];

    return list.split(',').map((selector) => selector.trim());
  }

  get stepsWithoutThemeKey(): string[] {
    return [...TONES, GREY].flatMap((scale) =>
      STEPS.reduce<string[]>((missing, step) => {
        const key = `--color-${scale}-${step}`;
        const alias = `var(${stepProperty(scale, step)})`;

        return this.themeKeys.get(key) === alias ? missing : [...missing, `${key}: ${alias};`];
      }, []),
    );
  }

  get stateKeysToWrite(): string[] {
    return this.sheet.states.reduce<string[]>(
      (missing, { name, value }) =>
        this.themeKeys.get(name) === spaced(value) ? missing : [...missing, `${name}: ${value};`],
      [],
    );
  }

  get stateKeysToRemove(): string[] {
    const emitted = new Set(this.sheet.states.map(({ name }) => name));

    return Array.from(this.themeKeys.keys()).filter((name) => {
      const [, tone] = STATE_KEY.exec(name) ?? [];

      return tone !== undefined && !emitted.has(name) && !LABEL_TONES.includes(tone);
    });
  }

  referenceScalesOffStepTen(scheme: Scheme): string[] {
    return radixReference()[scheme].reduce<string[]>((names, { name, base }) => {
      const hover = this.state(Tone.Primary, FillState.Hover, scheme, base);
      const same = distance(hover, scaleOf(this.model, scheme, base)[SHIFTED_STEP]) < SAME_STEP;

      return same ? names : [...names, name];
    }, []);
  }

  get stateKeysOffPrimaryFormula(): string[] {
    return TONES.flatMap((tone) =>
      FILL_STATES.reduce<string[]>((off, state) => {
        const renamed = this.stateText(tone, state).replaceAll(
          `--color-${tone}`,
          `--color-${Tone.Primary}`,
        );

        return renamed === this.stateText(Tone.Primary, state)
          ? off
          : [...off, `--color-${tone}-${state}`];
      }, []),
    );
  }

  stateGapToModel(scheme: Scheme, state: FillState): number {
    return (
      max(
        [...sampleBases(SAMPLE_EVERY), ...EDGE_BASES, ...sweep()].map((base) =>
          distance(
            this.state(Tone.Primary, state, scheme, base),
            statesOf(this.model, scheme, base)[state],
          ),
        ),
      ) ?? Infinity
    );
  }

  hoverGapToStepTen(scheme: Scheme): number {
    return (
      max(
        this.kitColours(scheme).map((base) =>
          distance(
            this.state(Tone.Primary, FillState.Hover, scheme, base),
            scaleOf(this.model, scheme, base)[SHIFTED_STEP],
          ),
        ),
      ) ?? Infinity
    );
  }

  shownHoverMove(scheme: Scheme, lightness: number): number {
    return this.shownMove(scheme, grey(lightness)).hover;
  }

  shownHoverMovesOfKit(scheme: Scheme): number[] {
    return this.kitColours(scheme).map((base) => this.shownMove(scheme, base).hover);
  }

  faintestHover(scheme: Scheme): number {
    return min(sweep().map((base) => Math.abs(this.shownMove(scheme, base).hover))) ?? 0;
  }

  faintestHoverOfSample(scheme: Scheme): number {
    return (
      min(sampleBases(SAMPLE_EVERY).map((base) => Math.abs(this.shownMove(scheme, base).hover))) ??
      0
    );
  }

  steepestPressShare(scheme: Scheme): number {
    return (
      max(
        sweep().map(({ l }) => {
          const { from, by } = this.pressRise(scheme, l);

          return by / Math.max(1 - from, SAME_STEP);
        }),
      ) ?? Infinity
    );
  }

  faintestPress(scheme: Scheme): number {
    return (
      min(
        sweep().map((base) => {
          const { hover, pressed } = this.shownMove(scheme, base);

          return pressed * Math.sign(hover);
        }),
      ) ?? 0
    );
  }

  pressRise(scheme: Scheme, lightness: number): { readonly from: number; readonly by: number } {
    const hover = this.state(Tone.Primary, FillState.Hover, scheme, grey(lightness));
    const pressed = this.state(Tone.Primary, FillState.Pressed, scheme, grey(lightness));

    return { from: hover.l, by: pressed.l - hover.l };
  }

  pressedPastHover(scheme: Scheme): number {
    const away = scheme === Scheme.Dark ? 1 : -1;

    return (
      min(
        this.kitColours(scheme).map((base) => {
          const hover = this.state(Tone.Primary, FillState.Hover, scheme, base);
          const pressed = this.state(Tone.Primary, FillState.Pressed, scheme, base);

          return distance(pressed, hover) * Math.sign((pressed.l - hover.l) * away);
        }),
      ) ?? 0
    );
  }

  pressedOutsideSrgb(scheme: Scheme): number {
    return (
      max(
        this.kitColours(scheme).map((base) =>
          srgbExcess(this.state(Tone.Primary, FillState.Pressed, scheme, base)),
        ),
      ) ?? Infinity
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

  stepTenOutsideSrgb(scheme: Scheme): number {
    return (
      max(
        this.kitColours(scheme).map((base) =>
          srgbExcess(scaleOf(this.model, scheme, base)[SHIFTED_STEP]),
        ),
      ) ?? Infinity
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

  private shownMove(
    scheme: Scheme,
    base: Oklab,
  ): { readonly hover: number; readonly pressed: number } {
    const hover = shownLightness(this.state(Tone.Primary, FillState.Hover, scheme, base));
    const pressed = shownLightness(this.state(Tone.Primary, FillState.Pressed, scheme, base));

    return { hover: hover - shownLightness(base), pressed: pressed - hover };
  }

  private stateText(tone: Tone, state: FillState): string {
    const key = `--color-${tone}-${state}`;

    return this.sheet.states.find(({ name }) => name === key)?.value ?? '';
  }

  private state(tone: Tone, state: FillState, scheme: Scheme, base: Oklab): CssColour {
    return readColour(this.expanded(this.stateText(tone, state)), {
      lookup: () => ({ ...base, alpha: 1 }),
      dark: scheme === Scheme.Dark,
    });
  }

  private expanded(text: string): string {
    const known = this.expansions.get(text);

    if (known !== undefined) {
      return known;
    }

    const full = text.replace(SHARED_READ, (_, shared: string) =>
      this.expanded(this.shared.get(shared) ?? ''),
    );

    this.expansions.set(text, full);

    return full;
  }

  private kitColours(scheme: Scheme): Oklab[] {
    const accents = sourceOf('accents.css');
    const at = scheme === Scheme.Dark ? 3 : 0;

    const colours = Array.from(`${sourceOf('theme.css')}${accents}`.matchAll(KIT_COLOUR), (match) =>
      fromOklch(Number(match[at + 1]), Number(match[at + 2]), Number(match[at + 3])),
    );

    if (colours.length !== TONES.length + accentSelectors(accents).length) {
      throw new Error(`Read ${colours.length} kit colours from the theme and the accents`);
    }

    return colours;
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

      const colour = readColour(this.expanded(values.get(name) ?? ''), {
        lookup,
        dark: scheme === Scheme.Dark,
      });

      known.set(name, colour);

      return colour;
    };

    return lookup;
  }
}
