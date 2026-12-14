import type { Locator, Page } from '@playwright/test';
import {
  isBoolean,
  isNumber,
  isString,
  parseAs,
  shapeOf,
  type Guarded,
} from '../../../packages/primitives/test/support/guards';
import { type Box } from '../helpers/geometry';
import { tabTo } from '../helpers/keyboard';
import { sectionScope } from '../helpers/axe';

export type FeedbackOutput = Guarded<typeof isFeedbackOutput>;

export interface EdgeShape {
  readonly radius: string;
  readonly sides: readonly string[];
  readonly bottom: string;
  readonly bottomColor: string;
  readonly width: number;
  readonly containerWidth: number;
}

export interface Shimmer {
  readonly name: string;
  readonly state: string;
}

const isFeedbackOutput = shapeOf({
  placement: isString,
  toastCount: isNumber,
  bannerOpen: isBoolean,
  progress: isNumber,
});

const parseFeedbackOutput = (text: string): FeedbackOutput =>
  parseAs(text, isFeedbackOutput, 'feedback output');

const readBoxes = (elements: readonly Element[]): Box[] =>
  elements.map((element) => {
    const rect = element.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  });

export const bottomOf = (box: Box): number => box.y + box.height;

const HOVER_HOLD_MS = 2000;

export class FeedbackSection {
  readonly scope = sectionScope('feedback');

  readonly toaster: Locator;
  readonly stackItems: Locator;
  readonly toastShow: Locator;
  readonly toastQuick: Locator;
  readonly toastError: Locator;
  readonly toastDialogOpen: Locator;
  readonly toastDialog: Locator;
  readonly toastFromDialog: Locator;
  readonly placementSelect: Locator;
  readonly banner: Locator;
  readonly bannerReset: Locator;
  readonly edgeBanner: Locator;
  readonly progressInput: Locator;
  readonly progressDeterminate: Locator;
  readonly progressIndeterminate: Locator;
  readonly skeleton: Locator;
  readonly output: Locator;

  constructor(private readonly page: Page) {
    this.toaster = page.getByTestId('toaster');
    this.stackItems = this.toaster.locator('.nui-toaster__item');
    this.toastShow = page.getByTestId('toast-show');
    this.toastQuick = page.getByTestId('toast-quick');
    this.toastError = page.getByTestId('toast-error');
    this.toastDialogOpen = page.getByTestId('toast-dialog-open');
    this.toastDialog = page.getByTestId('toast-dialog');
    this.toastFromDialog = page.getByTestId('toast-from-dialog');
    this.placementSelect = page.getByTestId('toast-placement');
    this.banner = page.getByTestId('banner');
    this.bannerReset = page.getByTestId('banner-reset');
    this.edgeBanner = page.getByTestId('banner-edge');
    this.progressInput = page.getByTestId('progress-input');
    this.progressDeterminate = page.getByTestId('progress-determinate');
    this.progressIndeterminate = page.getByTestId('progress-indeterminate');
    this.skeleton = page.getByTestId('skeleton');
    this.output = page.getByTestId('feedback-output');
  }

  toastByText(text: string): Locator {
    return this.toaster.locator('.nui-toast:not(.nui-toast--leaving)', { hasText: text });
  }

  closeButtonOf(toast: Locator): Locator {
    return toast.locator('.nui-toast__close');
  }

  actionOf(toast: Locator): Locator {
    return toast.locator('.nui-toast__action');
  }

  async raiseErrorByKeyboard(): Promise<void> {
    await this.toastError.focus();
    await this.page.keyboard.press('Enter');
  }

  async dismissFromAction(toast: Locator): Promise<void> {
    await this.actionOf(toast).focus();
    await this.page.keyboard.press('Escape');
  }

  async closeDialogWithEscape(): Promise<void> {
    await this.page.keyboard.press('Escape');
  }

  async hoverPastTimeout(toast: Locator): Promise<void> {
    await toast.hover();
    await this.page.waitForTimeout(HOVER_HOLD_MS);
  }

  async movePointerAway(): Promise<void> {
    await this.page.mouse.move(0, 0);
  }

  async runActionByKeyboard(toast: Locator): Promise<void> {
    await tabTo(this.actionOf(toast));
    await this.page.keyboard.press('Enter');
  }

  get skeletonLine(): Locator {
    return this.skeleton.locator('.nui-skeleton__line').first();
  }

  async setPlacement(placement: string): Promise<void> {
    await this.placementSelect.selectOption(placement);
  }

  async setProgress(value: string): Promise<void> {
    await this.progressInput.fill(value);
  }

  async stackBox(index: number): Promise<Box> {
    const boxes = await this.stackItems.evaluateAll(readBoxes);
    const box = boxes[index];
    if (!box) {
      throw new Error(`No stack item at index ${index}`);
    }
    return box;
  }

  async painted(): Promise<void> {
    await this.toaster.evaluate(
      () =>
        new Promise((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(resolve);
          });
        }),
    );
  }

  async stackOpen(): Promise<boolean> {
    const [front, behind] = [await this.stackBox(0), await this.stackBox(1)];

    return behind.y >= bottomOf(front);
  }

  isSquare(target: Locator): Promise<boolean> {
    return target.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return Math.round(rect.width) === Math.round(rect.height);
    });
  }

  edgeShape(banner: Locator): Promise<EdgeShape> {
    return banner.evaluate((element) => {
      const style = getComputedStyle(element);
      const container = element.parentElement?.getBoundingClientRect().width ?? Number.NaN;

      return {
        radius: style.borderTopLeftRadius,
        sides: [style.borderTopWidth, style.borderLeftWidth, style.borderRightWidth],
        bottom: style.borderBottomWidth,
        bottomColor: style.borderBottomColor,
        width: Math.round(element.getBoundingClientRect().width),
        containerWidth: Math.round(container),
      };
    });
  }

  mirrorOf(bar: Locator): Promise<string> {
    return bar.evaluate((element) => getComputedStyle(element).scale);
  }

  shimmerOf(line: Locator): Promise<Shimmer> {
    return line.evaluate((element) => {
      const style = getComputedStyle(element, '::after');

      return { name: style.animationName, state: style.animationPlayState };
    });
  }

  async readOutput(): Promise<FeedbackOutput> {
    return parseFeedbackOutput(await this.output.innerText());
  }
}
