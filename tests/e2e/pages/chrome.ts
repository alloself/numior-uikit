import type { Locator, Page } from '@playwright/test';
import { sectionScope } from '../helpers/axe';
import { copiedTexts, stubClipboard } from '../helpers/clipboard';
import { paintedRgbAt, rgbDelta } from '../helpers/color';
import { beforeBoxOf, boxOf, type PseudoBox } from '../helpers/geometry';

type EdgeSide = 'start' | 'end';

export interface JoinedCorners {
  readonly startRadius: string;
  readonly endRadius: string;
}

const TOC_SCROLL_MS = 300;
const PERIOD_PAGES = 6;

const afterFrames = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        resolve();
      });
    });
  });

export class ChromeSection {
  readonly scope = sectionScope('chrome');

  readonly root: Locator;
  readonly toolbar: Locator;
  readonly verticalSeparator: Locator;
  readonly decorativeSeparator: Locator;
  readonly horizontalSeparator: Locator;
  readonly labelledSeparator: Locator;
  readonly comboKbd: Locator;
  readonly listKbd: Locator;
  readonly plainKbd: Locator;
  readonly titledCode: Locator;
  readonly plainCode: Locator;
  readonly schemeToggle: Locator;
  readonly panelsToggle: Locator;
  readonly toggleOutput: Locator;
  readonly periodToggle: Locator;
  readonly periodTrack: Locator;
  readonly deliveryToggle: Locator;
  readonly buttonGroup: Locator;
  readonly buttonGroupOutput: Locator;
  readonly collapsible: Locator;
  readonly accordion: Locator;
  readonly commandOpen: Locator;
  readonly commandOutput: Locator;
  readonly commandDialog: Locator;
  readonly commandInput: Locator;
  readonly toc: Locator;
  readonly tocArticle: Locator;
  readonly tocMarkerSwitch: Locator;
  readonly splitter: Locator;
  readonly splitterDivider: Locator;
  readonly splitterStart: Locator;

  constructor(readonly page: Page) {
    this.root = page.locator('section[aria-labelledby="chrome-title"]');
    this.toolbar = page.getByTestId('chrome-toolbar');
    this.verticalSeparator = page.getByTestId('separator-vertical');
    this.decorativeSeparator = page.getByTestId('separator-decorative');
    this.horizontalSeparator = page.getByTestId('separator-horizontal');
    this.labelledSeparator = page.getByTestId('separator-labelled');
    this.comboKbd = page.getByTestId('kbd-combo');
    this.listKbd = page.getByTestId('kbd-list');
    this.plainKbd = page.getByTestId('kbd-plain');
    this.titledCode = page.getByTestId('code-titled');
    this.plainCode = page.getByTestId('code-plain');
    this.schemeToggle = page.getByTestId('toggle-scheme');
    this.panelsToggle = page.getByTestId('toggle-panels');
    this.toggleOutput = page.getByTestId('toggle-output');
    this.periodToggle = page.getByTestId('toggle-overflow');
    this.periodTrack = this.periodToggle.locator('.nui-toggle-group__track');
    this.deliveryToggle = page.getByTestId('toggle-delivery');
    this.buttonGroup = page.getByTestId('button-group');
    this.buttonGroupOutput = page.getByTestId('button-group-output');
    this.collapsible = page.getByTestId('collapsible');
    this.accordion = page.getByTestId('accordion');
    this.commandOpen = page.getByTestId('command-open');
    this.commandOutput = page.getByTestId('command-output');
    this.commandDialog = page.getByTestId('command-dialog');
    this.commandInput = this.commandDialog.locator('.nui-command__input');
    this.toc = page.getByTestId('toc');
    this.tocArticle = page.getByTestId('toc-article');
    this.tocMarkerSwitch = page.getByRole('switch', { name: 'Квадратный маркер' });
    this.splitter = page.getByTestId('splitter');
    this.splitterDivider = this.splitter.locator('.nui-splitter__divider');
    this.splitterStart = page.getByTestId('splitter-start');
  }

  async dragDividerBy(offset: number): Promise<void> {
    const box = await boxOf(this.splitterDivider);

    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;

    await this.page.mouse.move(x, y);
    await this.page.mouse.down();
    await this.page.mouse.move(x + offset / 2, y);
    await this.page.mouse.move(x + offset, y);
    await this.page.mouse.up();
  }

  async moveSplitterToMin(): Promise<void> {
    await this.page.keyboard.press('Home');
  }

  async moveSplitterToMax(): Promise<void> {
    await this.page.keyboard.press('End');
  }

  async nudgeSplitterForward(): Promise<void> {
    await this.page.keyboard.press('ArrowRight');
  }

  async focusNextToggleItem(): Promise<void> {
    await this.page.keyboard.press('ArrowRight');
  }

  async pressFocusedToggleItem(): Promise<void> {
    await this.page.keyboard.press('Space');
  }

  async focusNextTrigger(): Promise<void> {
    await this.page.keyboard.press('ArrowDown');
  }

  async focusFirstTrigger(): Promise<void> {
    await this.page.keyboard.press('Home');
  }

  async highlightNextCommand(): Promise<void> {
    await this.page.keyboard.press('ArrowDown');
  }

  async runHighlightedCommand(): Promise<void> {
    await this.page.keyboard.press('Enter');
  }

  async closeCommandPalette(): Promise<void> {
    await this.page.keyboard.press('Escape');
  }

  async openCommandPaletteWithShortcut(): Promise<void> {
    await this.page.keyboard.press('Control+k');
  }

  async outwaitTocScroll(): Promise<void> {
    await this.page.waitForTimeout(TOC_SCROLL_MS);
  }

  splitterValue(): Promise<number> {
    return this.splitterDivider.evaluate((element) =>
      Number(element.getAttribute('aria-valuenow')),
    );
  }

  tocLinks(): Locator {
    return this.toc.locator('.nui-toc__link');
  }

  currentTocLink(): Locator {
    return this.toc.locator('[aria-current="location"]');
  }

  currentTocMarker(): Promise<PseudoBox> {
    return beforeBoxOf(this.currentTocLink());
  }

  scrollArticleTo(id: string): Promise<void> {
    return this.tocArticle.evaluate((element, target) => {
      const heading = element.querySelector(`#${target}`);

      if (!(heading instanceof HTMLElement) || !(element instanceof HTMLElement)) {
        return;
      }

      element.scrollTop = heading.offsetTop - element.offsetTop;
    }, id);
  }

  scrollArticleToEnd(): Promise<void> {
    return this.tocArticle.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
  }

  commandOptions(): Locator {
    return this.commandDialog.getByRole('option');
  }

  activeCommand(): Locator {
    return this.commandDialog.locator('.nui-list-item--active .nui-row__title');
  }

  triggerOf(block: Locator, label?: string): Locator {
    const triggers = block.locator('.nui-collapsible__trigger');

    return label === undefined ? triggers.first() : triggers.filter({ hasText: label });
  }

  contentOf(block: Locator, label?: string): Locator {
    if (label === undefined) {
      return block.locator('.nui-collapsible__content').first();
    }
    return block
      .locator('.nui-collapsible', { hasText: label })
      .locator('.nui-collapsible__content');
  }

  panelHeightOf(block: Locator, label?: string): Promise<number> {
    return this.contentOf(block, label).evaluate((element) => element.clientHeight);
  }

  toggleItem(group: Locator, label: string): Locator {
    return group
      .locator('.nui-toggle-group__item', { hasText: label })
      .or(group.locator(`.nui-toggle-group__item[aria-label="${label}"]`));
  }

  transitionedOf(item: Locator): Promise<string[]> {
    return item.evaluate((element) =>
      getComputedStyle(element)
        .transitionProperty.split(',')
        .map((name) => name.trim()),
    );
  }

  fillOf(item: Locator): Promise<string> {
    return item.evaluate((element) => getComputedStyle(element).backgroundColor);
  }

  groupButton(label: string): Locator {
    return this.buttonGroup.getByRole('button', { name: label });
  }

  cornersOf(button: Locator): Promise<JoinedCorners> {
    return button.evaluate((element) => {
      const style = getComputedStyle(element);

      return { startRadius: style.borderStartStartRadius, endRadius: style.borderStartEndRadius };
    });
  }

  async focusNextGroupButton(): Promise<void> {
    await this.page.keyboard.press('ArrowRight');
  }

  async activateFocusedButton(): Promise<void> {
    await this.page.keyboard.press('Enter');
  }

  async tabOut(): Promise<void> {
    await this.page.keyboard.press('Tab');
  }

  periodEdge(side: EdgeSide): Locator {
    return this.periodToggle.locator(`.nui-toggle-group__edge--${side} button`);
  }

  periodScroll(): Promise<number> {
    return this.periodTrack.evaluate((track) => Math.round(Math.abs(track.scrollLeft)));
  }

  async periodItemHiddenPart(label: string): Promise<number> {
    const [track, item] = await Promise.all([
      boxOf(this.periodTrack),
      boxOf(this.toggleItem(this.periodToggle, label)),
    ]);

    return Math.max(0, track.x - item.x, item.x + item.width - (track.x + track.width));
  }

  async pagePeriodTo(side: EdgeSide): Promise<void> {
    const edge = this.periodEdge(side);

    for (let step = 0; step < PERIOD_PAGES; step += 1) {
      if (!(await edge.isVisible())) {
        return;
      }

      await edge.click();
      await this.periodTrack.evaluate(afterFrames);
    }
  }

  async wheelOverPeriod(deltaY: number): Promise<void> {
    await this.periodTrack.hover();
    await this.page.mouse.wheel(0, deltaY);
  }

  pageScrollY(): Promise<number> {
    return this.page.evaluate(() => window.scrollY);
  }

  stubClipboard(): Promise<void> {
    return stubClipboard(this.page);
  }

  copiedTexts(): Promise<string[]> {
    return copiedTexts(this.page);
  }

  copyButtonOf(code: Locator): Locator {
    return code.locator('.nui-code__copy');
  }

  expandButtonOf(code: Locator): Locator {
    return code.locator('.nui-code__expand');
  }

  lineOf(code: Locator, line: number): Locator {
    return code.locator('.nui-code__line').nth(line - 1);
  }

  linePaddingOf(code: Locator): Promise<number> {
    return this.lineOf(code, 1).evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).paddingInlineStart),
    );
  }

  async dialogCornerClipped(): Promise<boolean> {
    const [corner, inside] = await paintedRgbAt(this.commandDialog, [
      [1, 1],
      [24, 6],
    ]);

    return corner !== undefined && inside !== undefined && rgbDelta(corner, inside) > 8;
  }

  hasLineNumber(code: Locator, line: number): Promise<boolean> {
    return this.lineOf(code, line).evaluate((element) => {
      const style = getComputedStyle(element, '::before');

      return style.content === 'counter(line)' && Number.parseFloat(style.width) > 0;
    });
  }

  bodyHeightOf(code: Locator): Promise<number> {
    return code.locator('.nui-code__body').evaluate((element) => element.clientHeight);
  }

  keysOf(kbd: Locator): Promise<string[]> {
    return kbd.locator('.nui-kbd__key').allInnerTexts();
  }

  firstKeyOf(kbd: Locator): Locator {
    return kbd.locator('.nui-kbd__key').first();
  }

  isApplePlatform(): Promise<boolean> {
    return this.page.evaluate(() => /mac|iphone|ipad|ipod/i.test(navigator.platform));
  }

  labelLineWidth(): Promise<number> {
    return this.labelledSeparator.evaluate((element) =>
      Number.parseFloat(getComputedStyle(element, '::before').width),
    );
  }
}
