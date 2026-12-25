import { expect, test } from '../fixtures';
import { stepGap } from '../helpers/scale';

const SAME_COLOUR = 0.0005;
const HOVER_STEP = 10;
const SITE_PRIMARY = '#ae3f10';
const ROSE_PRIMARY = 'oklch(0.52 0.2 10)';
const OWN_RED = '#e53935';
const OWN_BLUE = '#0ea5e9';
const OWN_RED_FILL = 'rgb(229, 57, 53)';
const OWN_BLUE_FILL = 'rgb(14, 165, 233)';

test('the builder restyles only its preview and hands over the CSS of the chosen theme', async ({
  docs,
}) => {
  await docs.stubClipboard();
  await docs.open('/theme/', 'light');
  const builder = docs.themeBuilder();
  const site = await builder.siteLook();
  await expect.poll(async () => (await builder.previewLook()).fill).toBe(site.fill);

  await builder.pick('Базовая');
  await builder.pickColor('Розовый');
  await builder.pick('12');
  await builder.pick('Тёмная');

  await expect.poll(async () => (await builder.previewLook()).radius).toBe('12px');
  await expect.poll(() => builder.previewScheme()).toBe('dark');
  expect((await builder.previewLook()).font).toContain('Inter Variable');
  expect((await builder.previewLook()).fill).not.toBe(site.fill);
  expect(await builder.siteLook()).toEqual(site);
  expect(await docs.scheme()).toBe('light');

  await builder.showCode();
  await builder.copyCss();

  await expect(builder.code).toContainText('--radius-base: 0.75rem;');
  await expect(builder.code).toContainText('pnpm add @fontsource-variable/inter');

  const css = (await docs.copiedTexts()).at(-1) ?? '';
  expect(css.startsWith("@import 'tailwindcss';")).toBe(true);
  expect(css).toContain('--color-primary: light-dark(oklch(0.52 0.2 10), oklch(0.79 0.12 5));');
  expect(css).not.toContain('--color-surface');
});

test('the preview computes the accent scale from the colour picked for it and the site keeps the scale of its own colour', async ({
  docs,
}) => {
  await docs.open('/theme/', 'light');
  const builder = docs.themeBuilder();

  expect(
    stepGap(await docs.accentStep(HOVER_STEP), SITE_PRIMARY, 'light', HOVER_STEP),
  ).toBeLessThan(SAME_COLOUR);

  await builder.pick('Базовая');
  await builder.pickColor('Розовый');

  await expect
    .poll(async () =>
      stepGap(await builder.previewStep(HOVER_STEP), ROSE_PRIMARY, 'light', HOVER_STEP),
    )
    .toBeLessThan(SAME_COLOUR);

  expect(
    stepGap(await docs.accentStep(HOVER_STEP), SITE_PRIMARY, 'light', HOVER_STEP),
  ).toBeLessThan(SAME_COLOUR);
});

test('the Numior preset exports the theme of this site with its own surfaces', async ({ docs }) => {
  await docs.stubClipboard();
  await docs.open('/theme/', 'light');
  const builder = docs.themeBuilder();

  await builder.showCode();
  await builder.copyCss();

  const css = (await docs.copiedTexts()).at(-1) ?? '';
  expect(css).toContain('--color-surface: light-dark(#f3f2ef, #030304);');
  expect(css).toContain("--caption-open: '[ ';");
  expect(css).toContain('--radius-base: 0.25rem;');
});

test('the preview follows a dark system scheme until a scheme is picked', async ({ docs }) => {
  await docs.emulate({ colorScheme: 'dark' });

  await docs.open('/theme/');
  const builder = docs.themeBuilder();

  await expect.poll(() => builder.previewTone()).toBe('dark');

  await builder.pick('Светлая');

  await expect.poll(() => builder.previewTone()).toBe('light');
});

test('an own colour restyles the preview in both schemes, shows the contrast of its label and goes into the CSS', async ({
  docs,
}) => {
  await docs.stubClipboard();
  await docs.open('/theme/', 'light');
  const builder = docs.themeBuilder();

  await builder.pick('Базовая');
  await builder.pickColor('Свой цвет');
  await builder.writeColor('E53935');

  await expect(builder.colorCode).toHaveValue(OWN_RED);

  await expect(builder.colorCode).toHaveAccessibleDescription(
    /Светлая: WCAG 4,2, APCA 7\d.*Тёмная: WCAG 3,0, APCA 6\d.*по WCAG нужно 4,5/,
  );

  await expect
    .poll(async () => stepGap(await builder.previewStep(HOVER_STEP), OWN_RED, 'light', HOVER_STEP))
    .toBeLessThan(SAME_COLOUR);

  await builder.pick('Тёмная');

  await expect
    .poll(async () => stepGap(await builder.previewStep(HOVER_STEP), OWN_RED, 'dark', HOVER_STEP))
    .toBeLessThan(SAME_COLOUR);

  await builder.showCode();
  await builder.copyCss();

  const css = (await docs.copiedTexts()).at(-1) ?? '';
  expect(css).toContain(`--color-primary: ${OWN_RED};`);
  expect(css).not.toContain('--color-primary-foreground');
});

test('a wrong code keeps the last colour and says what is expected, the window of the browser sets a colour too', async ({
  docs,
}) => {
  await docs.open('/theme/', 'light');
  const builder = docs.themeBuilder();

  await builder.pickColor('Свой цвет');
  await builder.writeColor(OWN_RED);

  await expect.poll(async () => (await builder.previewLook()).fill).toBe(OWN_RED_FILL);

  await builder.writeColor('E53935');

  await expect(builder.colorCode).toHaveValue(OWN_RED);

  await builder.writeColor('красный');

  await expect(builder.colorCode).toHaveAttribute('aria-invalid', 'true');
  await expect(builder.colorCode).toHaveAccessibleDescription('Нужен код вида #6d28d9');
  expect((await builder.previewLook()).fill).toBe(OWN_RED_FILL);

  await builder.pickColor('Розовый');
  await builder.pickColor('Свой цвет');

  await expect(builder.colorCode).toHaveValue(OWN_RED);
  await expect(builder.colorCode).not.toHaveAttribute('aria-invalid', 'true');

  await builder.pickInWindow(OWN_BLUE);

  await expect(builder.colorCode).toHaveValue(OWN_BLUE);
  await expect(builder.colorCode).not.toHaveAttribute('aria-invalid', 'true');
  await expect.poll(async () => (await builder.previewLook()).fill).toBe(OWN_BLUE_FILL);
});

test('the starting own colour passes WCAG in both themes and its fields pass the accessibility scan', async ({
  docs,
}) => {
  await docs.emulate({ reducedMotion: 'reduce' });
  await docs.open('/theme/', 'light');
  const builder = docs.themeBuilder();

  await builder.pickColor('Свой цвет');

  await expect(builder.colorCode).toHaveAccessibleDescription(/Светлая: WCAG .*Тёмная: WCAG /);
  await expect(builder.colorCode).not.toHaveAccessibleDescription(/по WCAG нужно 4,5/);
  expect(await docs.wcagViolations()).toEqual([]);
});
