import { expect, test } from './fixtures';
import {
  expectRgb,
  liesBetween,
  paintedRgb,
  rgbDelta,
  rgbOf,
  scrollbarOf,
  tokenRgbIn,
} from './helpers/color';
import { boxOf } from './helpers/geometry';
import { finishMotion, slowMotion } from './helpers/motion';
import type { Theme } from './pages/playground';

const FLUID_DEMO_PARTS = /^nui-card(__media)? > |^nui-splitter__pane text/;

const STATE_THEMES: readonly Theme[] = ['light', 'dark'];

const RADIUS_BASES = ['0rem', '0.25rem', '0.5rem', '0.75rem', '1rem'];

const LAYER_ROW_RADII = [['0px'], ['0px'], ['3px'], ['7px'], ['11px']];

const SCHEME_GAP = 30;

const GREY_KEYS = [
  { key: '--color-foreground', step: '--color-gray-12' },
  { key: '--color-muted-foreground', step: '--color-gray-11' },
  { key: '--color-border', step: '--color-gray-a6' },
  { key: '--color-border-field', step: '--color-gray-7' },
  { key: '--color-border-strong', step: '--color-gray-8' },
] as const;

const sizedByKit = (part: string): boolean => !FLUID_DEMO_PARTS.test(part);

test('standalone button activates by keyboard and loading blocks activation', async ({
  playground,
  buttons: { primary, loading, loadingToggle, link },
  isMobile,
}) => {
  await playground.open();

  if (isMobile) {
    await primary.tap();
  } else {
    await primary.focus();
    await expect(primary).toBeFocused();

    await playground.activateFocusedControl();
    await expect(primary).toHaveCSS('outline-style', 'solid');
  }

  await expect(playground.clickCount).toHaveText('Нажатий: 1');
  expect(await link.evaluate((element) => element.tagName)).toBe('A');
  await expect(link).toHaveAttribute('href', '#buttons-title');
  await expect(link).toHaveCSS('text-decoration-line', 'none');

  const [linkBox, primaryBox] = await Promise.all([boxOf(link), boxOf(primary)]);
  expect(linkBox.height).toBe(primaryBox.height);

  const idleBox = await boxOf(loading);

  if (isMobile) {
    await loading.tap();
  } else {
    await loading.focus();
    await playground.activateFocusedControl();
    await expect(loading).toBeFocused();
  }

  await expect(loading).toBeDisabled();
  await expect(loading).toHaveAttribute('aria-busy', 'true');

  const busyBox = await boxOf(loading);
  expect(busyBox.width).toBe(idleBox.width);

  await loadingToggle.uncheck();
  await expect(loading).toBeEnabled();
});

test('theme, scoped overrides, density and RTL work without Tailwind', async ({
  playground,
  buttons: { primary, nested, large },
}) => {
  await playground.emulate({ colorScheme: 'dark' });
  await playground.open();
  await expectRgb(playground.workspace, 'background-color', [24, 24, 27]);
  await expect(playground.resolvedScheme).toHaveText('dark');

  await playground.setTheme('light');
  await expectRgb(playground.workspace, 'background-color', [255, 255, 255]);
  await expect(playground.resolvedScheme).toHaveText('light');
  await expectRgb(nested, 'background-color', [165, 180, 252]);

  await playground.setAccent('emerald');
  await expectRgb(primary, 'background-color', [11, 118, 77]);
  await expectRgb(playground.tailwindSwatch, 'background-color', [11, 118, 77]);
  await expectRgb(nested, 'background-color', [94, 217, 158]);
  await expect(large).toHaveCSS('min-block-size', '48px');

  await playground.setDensity('compact');
  await expect(primary).toHaveCSS('min-block-size', '32px');
  await expect(large).toHaveCSS('min-block-size', '40px');

  await playground.setDirection('rtl');
  await expect(playground.workspace).toHaveCSS('direction', 'rtl');
  expect(await playground.hasHorizontalOverflow()).toBe(false);
});

test('a nested scheme keeps the accent and the density of the page', async ({
  playground,
  buttons: { primary, nested },
}) => {
  await playground.open();
  await playground.setTheme('light');
  await playground.setAccent('emerald');
  await playground.setDensity('compact');

  await expectRgb(primary, 'background-color', [11, 118, 77]);
  await expectRgb(nested, 'background-color', [94, 217, 158]);
  await expectRgb(playground.nestedLightButton, 'background-color', [11, 118, 77]);
  await expect(nested).toHaveCSS('min-block-size', '32px');
  await expect(playground.nestedLightButton).toHaveCSS('min-block-size', '32px');
  await expectRgb(playground.nestedScope, 'background-color', [24, 24, 27]);
  await expectRgb(playground.nestedLight, 'background-color', [255, 255, 255]);
});

test('the dark variant follows the nearest scheme and the system one follows the device', async ({
  playground,
}) => {
  await playground.emulate({ colorScheme: 'dark' });
  await playground.open();

  const darkPrimary = await tokenRgbIn(playground.nestedScope, '--color-primary');
  const lightMuted = await tokenRgbIn(playground.nestedLight, '--color-surface-muted');

  await expectRgb(playground.variantSwatch, 'background-color', darkPrimary);
  await expectRgb(playground.nestedVariant, 'background-color', darkPrimary);
  await expectRgb(playground.nestedLightVariant, 'background-color', lightMuted);

  await playground.setTheme('light');
  await expectRgb(playground.variantSwatch, 'background-color', lightMuted);
  await expectRgb(playground.nestedVariant, 'background-color', darkPrimary);
  await expectRgb(playground.nestedLightVariant, 'background-color', lightMuted);

  await playground.setTheme('system');
  await playground.emulate({ colorScheme: 'light' });
  await expectRgb(playground.variantSwatch, 'background-color', lightMuted);
  await expectRgb(playground.nestedVariant, 'background-color', darkPrimary);
});

for (const theme of STATE_THEMES) {
  test(`text and borders take the gray steps of the nearest scheme in the ${theme} theme`, async ({
    playground,
  }) => {
    await playground.open();
    await playground.setTheme(theme);

    for (const scope of [playground.workspace, playground.nestedScope, playground.nestedLight]) {
      for (const { key, step } of GREY_KEYS) {
        expect(
          rgbDelta(await tokenRgbIn(scope, key), await tokenRgbIn(scope, step)),
          key,
        ).toBeLessThanOrEqual(1);
      }
    }
  });
}

test('a scrollbar takes the strong border colour of its own scheme over a clear track', async ({
  playground,
  table,
}) => {
  await playground.open();
  await playground.setTheme('light');

  const lightThumb = await tokenRgbIn(playground.nestedLight, '--color-border-strong');
  const darkThumb = await tokenRgbIn(playground.nestedScope, '--color-border-strong');

  expect(rgbDelta(lightThumb, darkThumb)).toBeGreaterThan(SCHEME_GAP);
  expect(await scrollbarOf(table.viewport)).toEqual({ thumb: lightThumb, clearTrack: true });

  expect(await scrollbarOf(playground.nestedScope)).toEqual({
    thumb: darkThumb,
    clearTrack: true,
  });

  expect(await scrollbarOf(playground.nestedLight)).toEqual({
    thumb: lightThumb,
    clearTrack: true,
  });

  await playground.setTheme('dark');
  expect(await scrollbarOf(table.viewport)).toEqual({ thumb: darkThumb, clearTrack: true });

  expect(await scrollbarOf(playground.nestedLight)).toEqual({
    thumb: lightThumb,
    clearTrack: true,
  });
});

test('soft fills inside an overlay mix with the overlay surface, not the page', async ({
  playground,
  navigation,
}) => {
  await playground.emulate({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await playground.open();
  await navigation.menuTrigger.click();

  await expect(navigation.menu).toBeVisible();

  const onPage = await tokenRgbIn(playground.workspace, '--color-neutral-soft');
  const inMenu = await tokenRgbIn(navigation.menu, '--color-neutral-soft');
  const menuSurface = await rgbOf(navigation.menu, 'background-color');

  expect(inMenu[0]).toBeGreaterThan(onPage[0]);
  expect(inMenu[0]).toBeGreaterThan(menuSurface[0] + 8);
});

for (const theme of STATE_THEMES) {
  test(`a neutral solid button paints its fill nearer to its label under the pointer and nearer still when pressed in the ${theme} theme`, async ({
    playground,
    scale,
    isMobile,
  }) => {
    test.skip(isMobile, 'a touch screen has no hover');
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await playground.setTheme(theme);

    const neutral = scale.button('page', 'neutral');
    const label = await rgbOf(neutral, 'color');
    const rest = await paintedRgb(neutral);

    await neutral.hover();
    const hovered = await paintedRgb(neutral);

    await playground.holdPointer();
    const pressed = await paintedRgb(neutral);
    await playground.releasePointer();

    expect(rgbDelta(hovered, rest)).toBeGreaterThan(3);
    expect(liesBetween(hovered, rest, label)).toBe(true);
    expect(rgbDelta(pressed, hovered)).toBeGreaterThan(3);
    expect(liesBetween(pressed, hovered, label)).toBe(true);
  });
}

test('Tailwind utilities consume the same runtime tokens as native CSS', async ({
  playground,
  buttons,
}) => {
  await playground.open();
  await playground.setTheme('light');
  await playground.setAccent('rose');

  for (const target of [buttons.primary, playground.tailwindSwatch]) {
    await expectRgb(target, 'background-color', [191, 18, 78]);
    await expectRgb(target, 'color', [255, 255, 255]);
  }
});

test('every enabled control that reacts to a click shows the pointer cursor', async ({
  playground,
}) => {
  await playground.open();
  expect(await playground.controlsWithoutPointer()).toEqual([]);
});

test('kit boxes, icons and text lines sit on whole pixels in both densities', async ({
  playground,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'text metrics are rounded per engine');
  test.slow();

  await playground.open();

  const comfortable = await playground.offPixelParts();

  await playground.setDensity('compact');

  const compact = await playground.offPixelParts();

  expect(comfortable.filter(sizedByKit)).toEqual([]);
  expect(compact.filter(sizedByKit)).toEqual([]);
});

test('the leading icon of a round button is as far from the side as from the top', async ({
  playground,
}) => {
  await playground.open();

  const comfortable = await playground.roundIconInsets();

  await playground.setDensity('compact');
  await playground.setDirection('rtl');

  const compact = await playground.roundIconInsets();

  expect(comfortable.map(({ start }) => start)).toEqual([7, 8, 12, 15]);
  expect(comfortable.map(({ top }) => top)).toEqual([7, 8, 12, 15]);
  expect(compact.map(({ start }) => start)).toEqual(compact.map(({ top }) => top));
});

test('kit buttons keep a 4 px step and icon buttons stay square in both densities', async ({
  playground,
}) => {
  test.slow();

  await playground.open();

  const comfortable = await playground.offGridButtons();

  await playground.setDensity('compact');

  const compact = await playground.offGridButtons();

  expect(comfortable).toEqual([]);
  expect(compact).toEqual([]);
});

test('list rows keep one inset from the edge of panels and another in layers', async ({
  playground,
}) => {
  test.slow();

  await playground.open();

  expect(await playground.rowInsetFaults()).toEqual([]);
});

test('rows of a layer are rounded by the inner corner of that layer at any radius of the theme', async ({
  playground,
}) => {
  test.slow();

  await playground.open();

  expect(await playground.layerRowRadii(RADIUS_BASES)).toEqual(LAYER_ROW_RADII);
});

test('list rows keep their text colour under the pointer and move fill and text together', async ({
  playground,
}) => {
  test.slow();

  await playground.open();

  expect(await playground.rowTransitionFaults()).toEqual([]);
  expect(await playground.rowsRecolouredUnderPointer()).toEqual([]);
});

test('the old icon of a button blurs out while the new one grows in its place', async ({
  playground,
  buttons,
}) => {
  await playground.open();

  const { swap } = buttons;
  const glyphs = swap.locator('.nui-icon__glyph');
  const width = (await boxOf(swap)).width;

  await swap.click();
  await expect(glyphs.last()).toHaveClass(/lucide-check/);
  await expect(glyphs).toHaveCount(1);

  await slowMotion(swap, '--transition-duration-normal');
  await swap.click();

  await expect(glyphs).toHaveCount(2);
  await expect(glyphs.first()).toHaveClass(/lucide-check/);
  await expect(glyphs.first()).toHaveCSS('filter', /^blur\(/);
  await expect(glyphs.last()).toHaveClass(/lucide-plus/);
  await expect(glyphs.last()).toHaveCSS('filter', 'none');
  expect((await boxOf(swap)).width).toBe(width);

  await finishMotion(swap);

  await expect(glyphs).toHaveCount(1);
  await expect(glyphs).toHaveClass(/lucide-plus/);
});

test('the spinner of a button leaves while its text comes back', async ({
  playground,
  buttons,
}) => {
  await playground.open();
  await buttons.loadingToggle.check();

  const { loading } = buttons;
  const spinner = loading.locator('.nui-button__loader');

  await expect(spinner).toBeVisible();

  await slowMotion(loading);
  await buttons.loadingToggle.uncheck();

  await expect(spinner).toHaveCSS('filter', /^blur\(/);
  await expect(loading).not.toHaveAttribute('aria-busy');

  await finishMotion(loading);

  await expect(spinner).toHaveCount(0);
});

for (const theme of STATE_THEMES) {
  test(`the whole ${theme} playground has no automatically detectable WCAG AA violations`, async ({
    playground,
  }) => {
    test.slow();
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await playground.setTheme(theme);

    expect(await playground.wcagViolations()).toEqual([]);
  });
}
