import type { Page } from '@playwright/test';
import type { Probe } from './layers';

const LAYER_ROWS = '.nui-menu-item, .nui-list-item';

export const rowRadiusProbe = (page: Page): Promise<Probe<string[]>> =>
  page.evaluateHandle(
    (rows) =>
      (root: Element): string[] =>
        [...root.querySelectorAll<HTMLElement>(rows)].reduce<string[]>((found, row) => {
          if (!row.checkVisibility() || row.closest('[popover], dialog') !== root) {
            return found;
          }

          found.push(getComputedStyle(row).borderStartStartRadius);

          return found;
        }, []),
    LAYER_ROWS,
  );
