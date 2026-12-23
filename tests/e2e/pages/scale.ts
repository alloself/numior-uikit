import type { Page } from '@playwright/test';
import { sectionScope } from '../helpers/axe';
import { parseColour, type ScaleReading } from '../helpers/scale';

export type ScaleScope = 'page' | 'light' | 'dark' | 'accent';

const SCALES = ['primary', 'success', 'warning', 'error', 'info', 'gray'];

export class ScaleSection {
  readonly scope = sectionScope('scale');

  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  read(scope: ScaleScope): Promise<ScaleReading[]> {
    return Promise.all(SCALES.map((name) => this.readScale(scope, name)));
  }

  private async readScale(scope: ScaleScope, name: string): Promise<ScaleReading> {
    const fills = await this.page
      .getByTestId(`scale-${scope}-${name}`)
      .locator('span')
      .evaluateAll((swatches) =>
        swatches.map((swatch) => getComputedStyle(swatch).backgroundColor),
      );

    return { name, colours: fills.map(parseColour) };
  }
}
