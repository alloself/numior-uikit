import { max } from 'lodash-es';
import { dataValue, stepValues } from '../../scale/css.ts';
import { distance } from '../../scale/oklab.ts';
import { scaleOf } from '../../scale/predict.ts';
import { FORMULA_STEPS, MIXED_STEPS } from '../../scale/scale.types.ts';
import type { FittedStep, Oklab, ScaleModel, Scheme } from '../../scale/scale.types.ts';
import { readColour } from '../support/css-colour.ts';
import type { CssColour } from '../support/css-colour.ts';
import { sampleBases } from '../support/gamut.ts';

const BASE = '--base';
const DATA = '--data';
const STEPS: readonly FittedStep[] = [...MIXED_STEPS, ...FORMULA_STEPS];
const SAMPLE_EVERY = 7;

const stepName = (step: FittedStep): string => `--step-${step}`;

export class ScaleSheet {
  private readonly model: ScaleModel;

  constructor(model: ScaleModel) {
    this.model = model;
  }

  get text(): string {
    return [...this.declarations('light').values(), ...this.declarations('dark').values()].join(
      '\n',
    );
  }

  valueOf(scheme: Scheme, step: FittedStep): string {
    return this.declarations(scheme).get(stepName(step)) ?? '';
  }

  gapToModel(scheme: Scheme): number {
    return max(sampleBases(SAMPLE_EVERY).map((base) => this.gapFor(scheme, base))) ?? 0;
  }

  private gapFor(scheme: Scheme, base: Oklab): number {
    const declarations = this.declarations(scheme);
    const computed = new Map<string, CssColour>([[BASE, { ...base, alpha: 1 }]]);

    const resolve = (name: string): CssColour => {
      const known = computed.get(name);

      if (known !== undefined) {
        return known;
      }

      const colour = readColour(declarations.get(name) ?? '', resolve);

      computed.set(name, colour);

      return colour;
    };

    const expected = scaleOf(this.model, scheme, base);

    return max(STEPS.map((step) => distance(resolve(stepName(step)), expected[step]))) ?? 0;
  }

  private declarations(scheme: Scheme): Map<string, string> {
    const values = stepValues(this.model, scheme, { data: DATA, step: stepName });

    return new Map([
      [DATA, dataValue(this.model.base, `var(${BASE})`)],
      ...STEPS.map((step): [string, string] => [stepName(step), values[step]]),
    ]);
  }
}
