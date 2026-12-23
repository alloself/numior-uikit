import type { Locator, Page } from '@playwright/test';
import {
  isString,
  listOf,
  nullable,
  parseAs,
  shapeOf,
  type Guarded,
} from '../../../packages/primitives/test/support/guards';
import { sectionScope } from '../helpers/axe';
import type { Point } from '../helpers/geometry';
import { ARROWS, type ArrowDirection } from '../helpers/keyboard';

export type TreeOutput = Guarded<typeof isTreeOutput>;

export interface TreeRowGaps {
  readonly top: number;
  readonly bottom: number;
}

const isTreeOutput = shapeOf({
  selected: nullable(isString),
  expanded: listOf(isString),
  checked: listOf(isString),
  loaded: listOf(isString),
  virtualSelected: nullable(isString),
});

const parseTreeOutput = (text: string): TreeOutput => parseAs(text, isTreeOutput, 'tree output');

export class TreeSection {
  readonly scope = sectionScope('tree');

  readonly tree: Locator;
  readonly checkTree: Locator;
  readonly virtualTree: Locator;
  readonly output: Locator;

  constructor(private readonly page: Page) {
    this.tree = page.getByTestId('data-tree');
    this.checkTree = page.getByTestId('data-tree-check');
    this.virtualTree = page.getByTestId('data-tree-virtual');
    this.output = page.getByTestId('tree-output');
  }

  item(tree: Locator, label: string): Locator {
    return tree.locator('[role="treeitem"]:not(.nui-tree__item--leaving)', {
      has: this.titled(label),
    });
  }

  foldingItem(tree: Locator, label: string): Locator {
    return tree.locator('.nui-tree__item--leaving', { has: this.titled(label) });
  }

  movingPartsOf(item: Locator): Promise<string[]> {
    return item.evaluate((row) =>
      row
        .getAnimations()
        .flatMap((running) =>
          running instanceof CSSTransition ? [running.transitionProperty] : [],
        ),
    );
  }

  private titled(label: string): Locator {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    return this.page.locator('.nui-row__title', { hasText: new RegExp(`^${escaped}$`) });
  }

  toggleOf(item: Locator): Locator {
    return item.locator('.nui-tree__toggle');
  }

  openFolderOf(item: Locator): Locator {
    return item.locator('.nui-tree__glyph--open');
  }

  checkboxOf(item: Locator): Locator {
    return item.locator('.nui-tree__checkbox');
  }

  labelOf(item: Locator): Locator {
    return item.locator('.nui-row__title');
  }

  activeRowGaps(tree: Locator): Promise<TreeRowGaps | null> {
    return tree.evaluate((element) => {
      const id = element.getAttribute('aria-activedescendant');
      const active = id === null ? null : document.getElementById(id);

      if (active === null) {
        return null;
      }
      const top = element.getBoundingClientRect().top + element.clientTop;
      const row = active.getBoundingClientRect();

      return { top: row.top - top, bottom: top + element.clientHeight - row.bottom };
    });
  }

  activeLabel(tree: Locator): Promise<string | null> {
    return tree.evaluate((element) => {
      const id = element.getAttribute('aria-activedescendant');
      const active = id === null ? null : document.getElementById(id);
      return active?.querySelector('.nui-row__title')?.textContent?.trim() ?? null;
    });
  }

  async moveFocus(direction: ArrowDirection): Promise<void> {
    await this.page.keyboard.press(ARROWS[direction]);
  }

  async expandSiblings(): Promise<void> {
    await this.page.keyboard.press('*');
  }

  async focusFirstItem(): Promise<void> {
    await this.page.keyboard.press('Home');
  }

  async focusLastItem(): Promise<void> {
    await this.page.keyboard.press('End');
  }

  async pageDown(): Promise<void> {
    await this.page.keyboard.press('PageDown');
  }

  async selectFocusedItem(): Promise<void> {
    await this.page.keyboard.press('Enter');
  }

  async typeIn(tree: Locator, key: string): Promise<void> {
    await tree.dispatchEvent('keydown', { key });
  }

  async clickBetweenRows(point: Point): Promise<void> {
    await this.page.mouse.click(point.x, point.y);
  }

  async scrollToEnd(tree: Locator): Promise<void> {
    await tree.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
  }

  spaceBelow(item: Locator): Promise<number> {
    return item.evaluate((row) => {
      const scroller = row.closest('.nui-tree');

      if (!(scroller instanceof HTMLElement)) {
        throw new Error('The row is outside a tree');
      }

      const padding = Number.parseFloat(getComputedStyle(scroller).paddingBlockEnd);
      const box = scroller.getBoundingClientRect();
      const end = box.top + scroller.clientTop + scroller.clientHeight - padding;

      return Math.round((end - row.getBoundingClientRect().bottom) * 100) / 100;
    });
  }

  renderedCount(tree: Locator): Promise<number> {
    return tree.locator('[role="treeitem"]:not(.nui-tree__item--leaving)').count();
  }

  rowsInViewAfterJump(tree: Locator, top: number): Promise<number> {
    return tree.evaluate((element, target) => {
      element.scrollTop = target;
      const box = element.getBoundingClientRect();

      return Array.from(element.querySelectorAll('[role="treeitem"]')).reduce((count, row) => {
        const rect = row.getBoundingClientRect();
        return count + Number(rect.bottom > box.top && rect.top < box.bottom);
      }, 0);
    }, top);
  }

  async readOutput(): Promise<TreeOutput> {
    return parseTreeOutput(await this.output.innerText());
  }
}
