import { expect, type Locator } from '@playwright/test';
import { boxOf, type Point } from './geometry';

type RowUnderPointer = 'upper' | 'lower' | 'none';

interface RowGapTrail {
  readonly gap: number;
  readonly middle: Point;
  readonly hovered: readonly RowUnderPointer[];
  readonly owner: RowUnderPointer;
}

const STEP = 0.5;

const REACH = 2;

const isHovered = (row: Locator): Promise<boolean> =>
  row.evaluate((element) => element.matches(':hover'));

const hoveredOf = async (upper: Locator, lower: Locator): Promise<RowUnderPointer> => {
  if (await isHovered(lower)) {
    return 'lower';
  }
  return (await isHovered(upper)) ? 'upper' : 'none';
};

const pointerAcrossGap = async (upper: Locator, lower: Locator): Promise<RowGapTrail> => {
  await lower.scrollIntoViewIfNeeded();

  const [above, below] = await Promise.all([boxOf(upper), boxOf(lower)]);
  const edge = above.y + above.height;
  const x = below.x + below.width / 2;
  const hovered: RowUnderPointer[] = [];

  for (let y = edge - REACH; y <= below.y + REACH; y += STEP) {
    await lower.page().mouse.move(x, y);
    hovered.push(await hoveredOf(upper, lower));
  }

  const gap = below.y - edge;
  const middle = { x, y: Math.ceil(edge + (gap - 1) / 2) };

  await lower.page().mouse.move(middle.x, middle.y);

  return {
    gap: Math.round(gap * 100) / 100,
    middle,
    hovered,
    owner: await hoveredOf(upper, lower),
  };
};

export const expectOwnedGap = async (
  upper: Locator,
  lower: Locator,
  gap: number,
): Promise<Point> => {
  const trail = await pointerAcrossGap(upper, lower);

  expect(trail.gap).toBe(gap);
  expect(trail.hovered).not.toContain('none');
  expect([trail.hovered.at(0), trail.hovered.at(-1)]).toEqual(['upper', 'lower']);
  expect(trail.owner).toBe('lower');

  return trail.middle;
};
