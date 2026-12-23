import { distance } from '../../packages/tokens/scale/oklab.ts';
import { expect, test } from './fixtures';
import { baseOfScale, gapToModel } from './helpers/scale';

const SAME_COLOUR = 0.0005;
const OTHER_COLOUR = 0.02;

test('the browser computes every step of the model in the light and the dark theme', async ({
  playground,
  scale,
}) => {
  await playground.open();
  await playground.setTheme('light');
  expect(gapToModel(await scale.read('page'), 'light')).toBeLessThan(SAME_COLOUR);

  await playground.setTheme('dark');
  expect(gapToModel(await scale.read('page'), 'dark')).toBeLessThan(SAME_COLOUR);
});

test('the system theme takes the scale of the scheme the system asks for', async ({
  playground,
  scale,
}) => {
  await playground.open();
  await playground.setTheme('system');
  await playground.emulate({ colorScheme: 'dark' });
  expect(gapToModel(await scale.read('page'), 'dark')).toBeLessThan(SAME_COLOUR);

  await playground.emulate({ colorScheme: 'light' });
  expect(gapToModel(await scale.read('page'), 'light')).toBeLessThan(SAME_COLOUR);
});

test('a nested scope computes the scale of its own scheme', async ({ playground, scale }) => {
  await playground.open();
  await playground.setTheme('light');
  expect(gapToModel(await scale.read('dark'), 'dark')).toBeLessThan(SAME_COLOUR);
  expect(gapToModel(await scale.read('light'), 'light')).toBeLessThan(SAME_COLOUR);

  await playground.setTheme('dark');
  expect(gapToModel(await scale.read('light'), 'light')).toBeLessThan(SAME_COLOUR);
  expect(gapToModel(await scale.read('dark'), 'dark')).toBeLessThan(SAME_COLOUR);
});

test('an accent recomputes the primary scale from its own colour', async ({
  playground,
  scale,
}) => {
  await playground.open();
  await playground.setTheme('light');
  await playground.setAccent('indigo');

  const page = await scale.read('page');
  const accent = await scale.read('accent');

  expect(distance(baseOfScale(page, 'primary'), baseOfScale(accent, 'primary'))).toBeGreaterThan(
    OTHER_COLOUR,
  );

  expect(gapToModel(accent, 'light')).toBeLessThan(SAME_COLOUR);

  await playground.setAccent('rose');
  expect(gapToModel(await scale.read('page'), 'light')).toBeLessThan(SAME_COLOUR);

  await playground.setTheme('dark');
  expect(gapToModel(await scale.read('accent'), 'dark')).toBeLessThan(SAME_COLOUR);
  expect(gapToModel(await scale.read('page'), 'dark')).toBeLessThan(SAME_COLOUR);
});
