import { writeFileSync } from 'node:fs';
import { fitModel } from '../scale/fit.ts';
import { radixReference } from '../scale/reference.ts';

writeFileSync(
  new URL('../scale/model.json', import.meta.url),
  `${JSON.stringify(fitModel(radixReference()), null, 2)}\n`,
);
