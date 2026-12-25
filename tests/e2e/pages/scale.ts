import type { Locator, Page } from '@playwright/test';
import { sectionScope } from '../helpers/axe';
import type { Oklab } from '../../../packages/tokens/scale/scale.types.ts';
import { ROUNDED_MIX_DIGITS } from '../../../packages/tokens/test/support/css-colour.ts';
import { parseAlpha, parseColour, type AlphaReading, type ScaleReading } from '../helpers/scale';

export type ScaleScope = 'page' | 'light' | 'dark' | 'accent' | 'own' | 'hand';

export type StateScope = ScaleScope | 'edge' | 'reverse';

export type IdleButton = 'disabled' | 'link' | 'loading';

export interface ButtonStates {
  readonly rest: Oklab;
  readonly label: Oklab;
  readonly hovered: Oklab;
  readonly pressed: Oklab;
}

export interface LabelledFill {
  readonly fill: Oklab;
  readonly label: Oklab;
}

export interface ButtonLines {
  readonly ink: Oklab;
  readonly border: Oklab;
}

export interface PaintStates {
  readonly rest: string;
  readonly hovered: string;
  readonly pressed: string;
}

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

  readAlphas(scope: ScaleScope): Promise<AlphaReading[]> {
    return Promise.all(SCALES.map((name) => this.readAlphaScale(scope, name)));
  }

  button(scope: StateScope, tone: string): Locator {
    return this.page.getByTestId(`scale-${scope}-button-${tone}`);
  }

  async labelOf(scope: StateScope, tone: string): Promise<LabelledFill> {
    const button = this.button(scope, tone);
    const [fill, label] = await Promise.all([this.paintOf(button), this.inkOf(button)]);

    return { fill: parseColour(fill), label: parseColour(label) };
  }

  async statesOf(scope: StateScope, tone: string): Promise<ButtonStates> {
    const button = this.button(scope, tone);
    const label = parseColour(await this.inkOf(button));
    const { rest, hovered, pressed } = await this.paintsOf(button);

    return {
      rest: parseColour(rest),
      label,
      hovered: parseColour(hovered),
      pressed: parseColour(pressed),
    };
  }

  paintsOfVariant(tone: string, variant: string): Promise<PaintStates> {
    return this.paintsOf(this.variantOf(tone, variant));
  }

  async linesOfVariant(tone: string, variant: string): Promise<ButtonLines> {
    const button = this.variantOf(tone, variant);

    const [ink, border] = await Promise.all([
      this.inkOf(button),
      button.evaluate((element) => getComputedStyle(element).borderTopColor),
    ]);

    return { ink: parseColour(ink), border: parseColour(border) };
  }

  paintsOfIdle(button: IdleButton): Promise<PaintStates> {
    return this.paintsOf(this.page.getByTestId(`scale-idle-${button}`));
  }

  private variantOf(tone: string, variant: string): Locator {
    return this.page.getByTestId(`scale-variant-${tone}-${variant}`);
  }

  private async paintsOf(button: Locator): Promise<PaintStates> {
    const rest = await this.paintOf(button);

    await button.hover();
    const hovered = await this.paintOf(button);

    await this.page.mouse.down();
    const pressed = await this.paintOf(button);

    await this.page.mouse.up();
    await this.page.mouse.move(0, 0);

    return { rest, hovered, pressed };
  }

  private paintOf(button: Locator): Promise<string> {
    return button.evaluate((element) => getComputedStyle(element).backgroundColor);
  }

  private inkOf(button: Locator): Promise<string> {
    return button.evaluate((element) => getComputedStyle(element).color);
  }

  private fillsOf(row: string): Promise<string[]> {
    return this.page
      .getByTestId(row)
      .locator('span')
      .evaluateAll((swatches) =>
        swatches.map((swatch) => getComputedStyle(swatch).backgroundColor),
      );
  }

  private async readScale(scope: ScaleScope, name: string): Promise<ScaleReading> {
    const fills = await this.fillsOf(`scale-${scope}-${name}`);

    return { name, colours: fills.map(parseColour), mixDigits: this.mixDigits() };
  }

  private mixDigits(): number | undefined {
    const engine = this.page.context().browser()?.browserType().name();

    return engine === 'firefox' ? ROUNDED_MIX_DIGITS : undefined;
  }

  private async readAlphaScale(scope: ScaleScope, name: string): Promise<AlphaReading> {
    const fills = await this.fillsOf(`scale-${scope}-${name}-alpha`);

    return { name, colours: fills.map(parseAlpha) };
  }
}
