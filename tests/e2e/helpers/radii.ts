import type { Page } from '@playwright/test';
import type { Probe } from './layers';

const LAYER_ROWS = '.nui-menu-item, .nui-list-item';

const RADIUS_KEY = '--radius-base';

export const rowRadiusProbe = (page: Page, bases: readonly string[]): Promise<Probe<string[][]>> =>
  page.evaluateHandle(
    ({ rows, key, values }) =>
      (root: Element): string[][] => {
        if (!(root instanceof HTMLElement)) {
          return [];
        }

        const shown = [...root.querySelectorAll<HTMLElement>(rows)].filter(
          (row) => row.checkVisibility() && row.closest('[popover], dialog') === root,
        );

        const found = values.map((value) => {
          root.style.setProperty(key, value);

          return shown.map((row) => getComputedStyle(row).borderStartStartRadius);
        });

        root.style.removeProperty(key);

        return found;
      },
    { rows: LAYER_ROWS, key: RADIUS_KEY, values: bases },
  );
