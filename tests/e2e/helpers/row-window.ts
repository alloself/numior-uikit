import type { Locator } from '@playwright/test';

export interface StuckRows {
  readonly rows: number;
  readonly drift: number;
}

const WINDOW_GRID = ':scope > .nui-table__lane > .nui-table__grid';

const STICKY_SIDES = [
  ['block', 'inset-block-start', 'inset-block-end'],
  ['inline', 'inset-inline-start', 'inset-inline-end'],
] as const;

const STUCK = [
  ':scope > .nui-table__lane > .nui-table__grid > .nui-table__header > tr',
  ':scope > .nui-table__lane > .nui-table__grid > .nui-table__pinned > tr',
  ':scope > .nui-table__lane > .nui-table__grid > .nui-table__body > .nui-table__row--frozen',
].join(', ');

export const windowGridStickyAxes = (viewport: Locator): Promise<string[]> =>
  viewport.evaluate(
    (element, [selector, sides]) => {
      const grid = element.querySelector(selector);
      const style = grid === null ? undefined : getComputedStyle(grid);

      if (style?.position !== 'sticky') {
        return [];
      }

      return sides.reduce<string[]>((axes, [axis, start, end]) => {
        const free =
          style.getPropertyValue(start) === 'auto' && style.getPropertyValue(end) === 'auto';

        return free ? axes : [...axes, axis];
      }, []);
    },
    [WINDOW_GRID, STICKY_SIDES] as const,
  );

export const stuckRowsAfterJump = (viewport: Locator, offset: number): Promise<StuckRows> =>
  viewport.evaluate(
    (element, [target, stuck]) => {
      element.scrollTop = target;

      const rows = Array.from(element.querySelectorAll(stuck));
      const first = rows[0]?.querySelector('.nui-table__cell');

      const lap =
        first === null || first === undefined
          ? 0
          : Number.parseFloat(getComputedStyle(first).paddingTop);

      const top = element.getBoundingClientRect().top + element.clientTop - lap;

      const placed = rows.reduce(
        (sum, row) => {
          const cells = Array.from(row.children).reduce(
            (found, cell) => {
              const rect = cell.getBoundingClientRect();

              return {
                drift: Math.max(found.drift, Math.abs(rect.top - sum.edge)),
                height: Math.min(found.height, rect.height),
              };
            },
            { drift: 0, height: Number.POSITIVE_INFINITY },
          );

          return { edge: sum.edge + cells.height, drift: Math.max(sum.drift, cells.drift) };
        },
        { edge: top, drift: 0 },
      );

      return { rows: rows.length, drift: placed.drift };
    },
    [offset, STUCK] as const,
  );
