import { readFileSync, writeFileSync } from 'node:fs';
import { accentSelectors, renderAccentScale, renderScale, scaleSheet } from '../scale/css.ts';
import { fitModel } from '../scale/fit.ts';
import { generatedReference } from '../scale/generator.ts';
import { radixGreyReference, radixReference } from '../scale/reference.ts';

const model = fitModel(radixReference(), generatedReference(), radixGreyReference());
const sheet = scaleSheet(model);

const accents = accentSelectors(
  readFileSync(new URL('../src/accents.css', import.meta.url), 'utf8'),
);

writeFileSync(
  new URL('../scale/model.json', import.meta.url),
  `${JSON.stringify(model, null, 2)}\n`,
);

writeFileSync(new URL('../src/generated/scale.css', import.meta.url), renderScale(sheet));

writeFileSync(
  new URL('../src/generated/accent-scale.css', import.meta.url),
  renderAccentScale(sheet, accents),
);
