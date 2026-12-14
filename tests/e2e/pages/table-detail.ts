import type { Locator, Page } from '@playwright/test';
import {
  isNumber,
  listOf,
  nullable,
  parseAs,
  shapeOf,
  type Guarded,
} from '../../../packages/primitives/test/support/guards';
import { sectionScope } from '../helpers/axe';
import { boxOf } from '../helpers/geometry';
import { ARROWS, type ArrowDirection } from '../helpers/keyboard';

export type TableDetailOutput = Guarded<typeof isDetailOutput>;

export interface TableDetailTopRow {
  readonly text: string;
  readonly gap: number;
}

export interface TableFooterTotal {
  readonly label: string;
  readonly labelWhole: boolean;
  readonly countShown: boolean;
}

export interface TableDetailEdges {
  readonly top: number;
  readonly bottom: number;
}

const isDetailOutput = shapeOf({
  expanded: listOf(isNumber),
  opened: nullable(isNumber),
  lastClick: nullable(isNumber),
});

const HEAD_ROWS = 1;
const BODY_ROWS = ':scope > .nui-table__body > [role="row"]';

const HEAD_CELLS =
  ':scope > .nui-table__lane > .nui-table__grid > .nui-table__header [role="columnheader"]';

const LATE_LAYOUT_MS = 200;

export class TableDetailSection {
  readonly scope = sectionScope('table-detail');

  readonly root: Locator;
  readonly viewport: Locator;
  readonly grid: Locator;
  readonly windowSwitch: Locator;
  readonly fluidSwitch: Locator;
  readonly stripedSwitch: Locator;
  readonly openFirst: Locator;
  readonly closeAll: Locator;
  readonly output: Locator;

  constructor(private readonly page: Page) {
    this.root = page.getByTestId('table-detail');
    this.viewport = this.root.locator(':scope > .nui-table__frame > .nui-table__viewport');
    this.grid = this.viewport.locator(':scope > .nui-table__lane > .nui-table__grid');
    this.windowSwitch = page.getByTestId('table-detail-window');
    this.fluidSwitch = page.getByTestId('table-detail-fluid');
    this.stripedSwitch = page.getByTestId('table-detail-striped');
    this.openFirst = page.getByTestId('table-detail-open');
    this.closeAll = page.getByTestId('table-detail-close');
    this.output = page.getByTestId('table-detail-output');
  }

  row(position: number): Locator {
    return this.grid.locator(`${BODY_ROWS}[aria-rowindex="${position + HEAD_ROWS + 1}"]`);
  }

  cell(position: number, col: number): Locator {
    return this.row(position).locator(`:scope > [aria-colindex="${col + 1}"]`);
  }

  toggle(position: number): Locator {
    return this.cell(position, 0).locator('.nui-table__toggle--expandable');
  }

  panel(id: number): Locator {
    return this.page.getByTestId(`table-detail-${id}`);
  }

  nestedGrid(id: number): Locator {
    return this.panel(id).locator('.nui-table__grid');
  }

  nestedCell(id: number, position: number, col: number): Locator {
    return this.nestedGrid(id).locator(
      `${BODY_ROWS}[aria-rowindex="${position + HEAD_ROWS + 1}"] > [aria-colindex="${col + 1}"]`,
    );
  }

  nestedHeader(id: number, col: number): Locator {
    return this.panel(id).locator(`[role="columnheader"][aria-colindex="${col + 1}"]`);
  }

  async resizeNestedColumn(id: number, col: number, width: number): Promise<void> {
    const header = this.nestedHeader(id, col);

    await header.hover();

    const own = await boxOf(header);
    const resizer = await boxOf(header.locator('.nui-table__resizer'));
    const x = resizer.x + resizer.width / 2;
    const y = resizer.y + resizer.height / 2;

    await this.page.mouse.move(x, y);
    await this.page.mouse.down();
    await this.page.mouse.move(x + width - own.width, y, { steps: 8 });
    await this.page.mouse.up();
  }

  footerTotal(id: number): Promise<TableFooterTotal> {
    return this.panel(id)
      .locator('.nui-table__total')
      .evaluate((total) => {
        const frame = total.getBoundingClientRect();
        const label = total.querySelector('.nui-table__text');
        const count = total.querySelector('.nui-table__count');
        const box = count?.getBoundingClientRect();

        const countShown =
          box !== undefined &&
          box.width > 1 &&
          box.top >= frame.top - 0.5 &&
          box.bottom <= frame.bottom + 0.5 &&
          box.left >= frame.left - 0.5 &&
          box.right <= frame.right + 0.5;

        return {
          label: label?.textContent ?? '',
          labelWhole: label !== null && label.scrollWidth <= label.clientWidth,
          countShown,
        };
      });
  }

  openButton(id: number): Locator {
    return this.panel(id).getByRole('button', { name: 'Открыть поставку' });
  }

  async expandFocusedRow(): Promise<void> {
    await this.page.keyboard.press('Enter');
  }

  async moveFocus(direction: ArrowDirection): Promise<void> {
    await this.page.keyboard.press(ARROWS[direction]);
  }

  async tabIntoDetail(): Promise<void> {
    await this.page.keyboard.press('Tab');
  }

  async tabOutOfDetail(): Promise<void> {
    await this.page.keyboard.press('Shift+Tab');
  }

  async waitForLateLayout(): Promise<void> {
    await this.page.waitForTimeout(LATE_LAYOUT_MS);
  }

  async readOutput(): Promise<TableDetailOutput> {
    return parseAs(await this.output.innerText(), isDetailOutput, 'table detail output');
  }

  scrollHeight(): Promise<number> {
    return this.viewport.evaluate((element) => element.scrollHeight);
  }

  async scrollTo(top: number): Promise<void> {
    await this.viewport.evaluate((element, value) => {
      element.scrollTop = value;
    }, top);
  }

  async scrollAcross(): Promise<void> {
    await this.viewport.evaluate((element) => {
      const sign = getComputedStyle(element).direction === 'rtl' ? -1 : 1;

      element.scrollLeft = sign * element.scrollWidth;
    });
  }

  scrolledAcross(): Promise<boolean> {
    return this.viewport.evaluate(
      (element) =>
        Math.abs(element.scrollLeft) >= element.scrollWidth - element.clientWidth - 1 &&
        element.scrollWidth > element.clientWidth,
    );
  }

  async scrollToEnd(): Promise<void> {
    await this.viewport.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
  }

  scrollPastColumns(): Promise<number> {
    return this.viewport.evaluate(async (element, selector) => {
      const rtl = getComputedStyle(element).direction === 'rtl';

      element.scrollLeft = (rtl ? -1 : 1) * element.scrollWidth;

      await new Promise((settled) => {
        requestAnimationFrame(() => requestAnimationFrame(settled));
      });

      if (element.scrollWidth <= element.clientWidth) {
        return 0;
      }

      const box = element.getBoundingClientRect();
      const start = box.left + element.clientLeft;
      const end = start + element.clientWidth;

      const reach = [...element.querySelectorAll(selector)].reduce(
        (edge, cell) => {
          const rect = cell.getBoundingClientRect();
          return rtl ? Math.min(edge, rect.left) : Math.max(edge, rect.right);
        },
        rtl ? end : start,
      );

      return Math.round(rtl ? reach - start : end - reach) || 0;
    }, HEAD_CELLS);
  }

  largestRowGap(): Promise<number> {
    return this.grid.evaluate((grid, selector) => {
      const rects = [...grid.querySelectorAll(selector)].map((row) => row.getBoundingClientRect());

      return rects.reduce(
        (gap, rect, index) =>
          index === 0 ? gap : Math.max(gap, Math.abs(rect.top - (rects[index - 1]?.bottom ?? 0))),
        0,
      );
    }, BODY_ROWS);
  }

  bodyEdges(): Promise<TableDetailEdges> {
    return this.viewport.evaluate((viewport) => {
      const header = viewport.querySelector(
        ':scope > .nui-table__lane > .nui-table__grid > .nui-table__header [role="columnheader"]',
      );

      return {
        top: header?.getBoundingClientRect().bottom ?? 0,
        bottom: viewport.getBoundingClientRect().top + viewport.clientTop + viewport.clientHeight,
      };
    });
  }

  topRow(): Promise<TableDetailTopRow | null> {
    return this.grid.evaluate((grid, selector) => {
      const header = grid.querySelector(':scope > .nui-table__header [role="columnheader"]');
      const edge = header?.getBoundingClientRect().bottom ?? 0;

      const row = [...grid.querySelectorAll(selector)].find(
        (candidate) => candidate.getBoundingClientRect().bottom > edge + 1,
      );

      return row === undefined
        ? null
        : {
            text: row.firstElementChild?.textContent?.trim() ?? '',
            gap: row.getBoundingClientRect().top - edge,
          };
    }, BODY_ROWS);
  }
}
