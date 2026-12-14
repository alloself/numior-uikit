import type { Locator, Page } from '@playwright/test';
import { boxOf, gapBetween } from '../helpers/geometry';
import {
  isBoolean,
  isString,
  parseAs,
  shapeOf,
  type Guarded,
} from '../../../packages/primitives/test/support/guards';
import { sectionScope } from '../helpers/axe';

export type OverlaysOutput = Guarded<typeof isOverlaysOutput>;

export type DrawerSide = 'start' | 'end' | 'top' | 'bottom';

const isOverlaysOutput = shapeOf({
  dialogOpen: isBoolean,
  dialogResult: isString,
  persistentOpen: isBoolean,
  stackedOpen: isBoolean,
  drawerOpen: isBoolean,
  side: isString,
  popoverOpen: isBoolean,
  tooltipOpen: isBoolean,
});

const parseOverlaysOutput = (text: string): OverlaysOutput =>
  parseAs(text, isOverlaysOutput, 'overlays output');

const TOOLTIP_DELAY_MS = 500;

export class OverlaysSection {
  readonly scope = sectionScope('overlays');

  readonly dialogOpen: Locator;
  readonly dialog: Locator;
  readonly dialogConfirm: Locator;
  readonly persistentOpen: Locator;
  readonly persistentDialog: Locator;
  readonly persistentClose: Locator;
  readonly stackedOpen: Locator;
  readonly stackedDialog: Locator;
  readonly stackedClose: Locator;
  readonly longDialogOpen: Locator;
  readonly longDialog: Locator;
  readonly longDialogAccept: Locator;
  readonly drawerOpen: Locator;
  readonly drawer: Locator;
  readonly drawerInput: Locator;
  readonly drawerSide: Locator;
  readonly nestedDrawerOpen: Locator;
  readonly nestedDrawer: Locator;
  readonly nestedDialogOpen: Locator;
  readonly nestedDialog: Locator;
  readonly popoverTrigger: Locator;
  readonly popover: Locator;
  readonly popoverInput: Locator;
  readonly popoverArrow: Locator;
  readonly tooltipTrigger: Locator;
  readonly tooltip: Locator;
  readonly keysTooltipTrigger: Locator;
  readonly keysTooltip: Locator;
  readonly directiveTrigger: Locator;
  readonly directiveTooltip: Locator;
  readonly output: Locator;

  constructor(private readonly page: Page) {
    this.dialogOpen = page.getByTestId('dialog-open');
    this.dialog = page.getByTestId('dialog');
    this.dialogConfirm = page.getByTestId('dialog-confirm');
    this.persistentOpen = page.getByTestId('persistent-open');
    this.persistentDialog = page.getByTestId('persistent-dialog');
    this.persistentClose = page.getByTestId('persistent-close');
    this.stackedOpen = page.getByTestId('stacked-open');
    this.stackedDialog = page.getByTestId('stacked-dialog');
    this.stackedClose = page.getByTestId('stacked-close');
    this.longDialogOpen = page.getByTestId('long-dialog-open');
    this.longDialog = page.getByTestId('long-dialog');
    this.longDialogAccept = page.getByTestId('long-dialog-accept');
    this.drawerOpen = page.getByTestId('drawer-open');
    this.drawer = page.getByTestId('drawer');
    this.drawerInput = page.getByTestId('drawer-input');
    this.drawerSide = page.getByTestId('drawer-side');
    this.nestedDrawerOpen = page.getByTestId('drawer-nested-open');
    this.nestedDrawer = page.getByTestId('drawer-nested');
    this.nestedDialogOpen = page.getByTestId('nested-dialog-open');
    this.nestedDialog = page.getByTestId('nested-dialog');
    this.popoverTrigger = page.getByTestId('popover-trigger');
    this.popover = page.getByTestId('popover');
    this.popoverInput = page.getByTestId('popover-input');
    this.popoverArrow = page.getByTestId('popover-arrow');
    this.tooltipTrigger = page.getByTestId('tooltip-trigger');
    this.tooltip = page.getByTestId('tooltip');
    this.keysTooltipTrigger = page.getByTestId('tooltip-keys-trigger');
    this.keysTooltip = page.getByTestId('tooltip-keys');
    this.directiveTrigger = page.getByTestId('tooltip-directive-trigger');

    this.directiveTooltip = this.directiveTrigger.locator(
      'xpath=following-sibling::*[contains(@class, "nui-tooltip-host")][1]//*[@role="tooltip"]',
    );

    this.output = page.getByTestId('overlays-output');
  }

  async setDrawerSide(side: DrawerSide): Promise<void> {
    await this.drawerSide.selectOption(side);
  }

  async popoverGap(): Promise<number> {
    await this.popoverTrigger.click();
    await this.popover.waitFor({ state: 'visible' });

    const gap = await gapBetween(this.popoverTrigger, this.popover);

    await this.pressEscape();
    await this.popover.waitFor({ state: 'hidden' });

    return gap;
  }

  tooltipKeys(): Promise<string[]> {
    return this.keysTooltip.locator('.nui-kbd__key').allInnerTexts();
  }

  async tooltipKeysSkew(): Promise<number> {
    const [text, key] = await Promise.all([
      this.keysTooltip.evaluate((element) => {
        const label = [...element.childNodes].find(
          (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim() !== '',
        );

        const range = document.createRange();

        range.selectNodeContents(label ?? element);

        const { x, y, width, height } = range.getBoundingClientRect();

        return { x, y, width, height };
      }),
      boxOf(this.keysTooltip.locator('.nui-kbd__key').first()),
    ]);

    return Math.abs(text.y + text.height / 2 - (key.y + key.height / 2));
  }

  async clickBackdrop(): Promise<void> {
    await this.page.mouse.click(4, 4);
  }

  async pressEscape(): Promise<void> {
    await this.page.keyboard.press('Escape');
  }

  async openPopoverFromKeyboard(): Promise<void> {
    await this.popoverTrigger.focus();
    await this.page.keyboard.press('Enter');
  }

  async tabForward(): Promise<void> {
    await this.page.keyboard.press('Tab');
  }

  async outwaitTooltipDelay(): Promise<void> {
    await this.page.waitForTimeout(TOOLTIP_DELAY_MS);
  }

  async movePointerAway(): Promise<void> {
    await this.page.mouse.move(0, 0);
  }

  focusIsInside(surface: Locator): Promise<boolean> {
    return surface.evaluate((element) => element.contains(document.activeElement));
  }

  async watchLeave(dialog: Locator): Promise<void> {
    await dialog.evaluate((element) => {
      let frames = 0;

      const sample = (): void => {
        if (getComputedStyle(element).display === 'none') {
          element.dataset.leaveFrames = String(frames);
          element.dataset.leave = element.dataset.leave ?? 'locked';
          return;
        }
        frames += 1;
        if (getComputedStyle(document.documentElement).overflow !== 'hidden') {
          element.dataset.leave = 'unlocked';
        }
        requestAnimationFrame(sample);
      };

      element.addEventListener('close', sample, { once: true });
    });
  }

  leaveState(dialog: Locator): Promise<string | null> {
    return dialog.getAttribute('data-leave');
  }

  async leaveFrames(dialog: Locator): Promise<number> {
    return Number(await dialog.getAttribute('data-leave-frames'));
  }

  scaleOf(surface: Locator): Promise<string> {
    return surface.evaluate((element) => getComputedStyle(element).scale);
  }

  documentOverflow(): Promise<string> {
    return this.page.evaluate(() => getComputedStyle(document.documentElement).overflow);
  }

  fixedViewportWidth(): Promise<number> {
    return this.page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.cssText = 'position:fixed;inset:0;pointer-events:none;visibility:hidden';
      document.body.append(probe);
      const width = probe.getBoundingClientRect().width;
      probe.remove();
      return Math.round(width);
    });
  }

  isInsideViewport(surface: Locator): Promise<boolean> {
    return surface.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return (
        rect.left >= 0 &&
        rect.top >= 0 &&
        rect.right <= window.innerWidth &&
        rect.bottom <= window.innerHeight
      );
    });
  }

  async edges(surface: Locator): Promise<{ readonly right: number; readonly top: number }> {
    const box = await boxOf(surface);
    return { right: Math.round(box.x + box.width), top: Math.round(box.y) };
  }

  async leftEdge(surface: Locator): Promise<number> {
    return Math.round((await boxOf(surface)).x);
  }

  footerLift(surface: Locator): Promise<number> {
    return surface.evaluate((element) => {
      const footer = element.querySelector('.nui-dialog__footer');

      if (footer === null) {
        return Number.NaN;
      }
      const inner = element.getBoundingClientRect().top + element.clientTop + element.clientHeight;

      return Math.round(inner - footer.getBoundingClientRect().bottom);
    });
  }

  scrollers(dialog: Locator): Promise<{ readonly frame: boolean; readonly body: boolean }> {
    return dialog.evaluate((element) => {
      const body = element.querySelector('.nui-dialog__body');

      return {
        frame: element.scrollHeight > element.clientHeight + 1,
        body: body !== null && body.scrollHeight > body.clientHeight + 1,
      };
    });
  }

  async scrollBodyToEnd(dialog: Locator): Promise<void> {
    await dialog.locator('.nui-dialog__body').evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
  }

  backdropColor(dialog: Locator): Promise<string> {
    return dialog.evaluate((element) => getComputedStyle(element, '::backdrop').backgroundColor);
  }

  async readOutput(): Promise<OverlaysOutput> {
    return parseOverlaysOutput(await this.output.innerText());
  }
}
