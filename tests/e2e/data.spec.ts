import { expect, test } from './fixtures';
import { rgbDelta, rgbOf, type Point } from './helpers/color';
import { motionOf, slowMotion } from './helpers/motion';
import { boxOf, rowFillInsets } from './helpers/geometry';
import { expectOwnedGap } from './helpers/row-gap';

const MARKED_GAPS: readonly Point[] = [[27, 33]];

const MARKED_FACES: readonly Point[] = [[20, 6]];

const CREW_GAPS: readonly Point[] = [
  [33, 28],
  [67, 28],
  [117, 28],
  [61, 41],
  [70, 41],
];

const CREW_FACES: readonly Point[] = [
  [54, 12],
  [119, 16],
];

const LINKED_GAPS: readonly Point[] = [
  [33, 20],
  [59, 20],
  [101, 20],
];

const LINKED_FACES: readonly Point[] = [
  [35, 9.5],
  [98, 20],
];

test.describe('data display', () => {
  test('badge caps its count, a status dot exposes its label and a floating badge sits on its host', async ({
    playground,
    data,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await expect(data.badgeCount).toHaveText('99+');
    await expect(data.badgeDot).toHaveRole('img');
    await expect(data.badgeDot).toHaveAccessibleName('В сети');
    await expect(data.badgeDot).toHaveText('');

    const host = await boxOf(data.badgeFloating.locator('..'));
    const badge = await boxOf(data.badgeFloating);

    expect(badge.y).toBeLessThan(host.y);
    expect(badge.x + badge.width).toBeGreaterThan(host.x + host.width);
  });

  test('avatar falls back to initials or an icon and a group overlaps with an overflow count', async ({
    playground,
    data,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await expect(data.avatarBroken.locator('.nui-avatar__initials')).toHaveText('АС');
    await expect(data.avatarBroken.locator('img')).toHaveCount(0);
    await expect(data.avatarIcon.locator('.nui-icon')).toBeVisible();
    await expect(data.avatarGroup).toHaveRole('group');

    const avatars = data.avatarGroup.locator('.nui-avatar');
    await expect(avatars).toHaveCount(4);
    await expect(avatars.last()).toHaveText('+2');

    const figures = data.avatarGroup.locator('.nui-avatar__figure');

    expect(await rgbOf(figures.last(), 'background-color')).toEqual(
      await rgbOf(figures.first(), 'background-color'),
    );

    const first = await boxOf(avatars.nth(0));
    const second = await boxOf(avatars.nth(1));
    expect(first.width).toBe(40);
    expect(second.x).toBeLessThan(first.x + first.width);
    expect(second.x).toBeGreaterThan(first.x);

    await playground.setDirection('rtl');
    const rtlFirst = await boxOf(avatars.nth(0));
    const rtlSecond = await boxOf(avatars.nth(1));
    expect(rtlSecond.x).toBeLessThan(rtlFirst.x);
  });

  for (const direction of ['ltr', 'rtl'] as const) {
    test(`the gap around a status dot and between round avatars shows the background in ${direction}`, async ({
      playground,
      data,
    }) => {
      await playground.emulate({ reducedMotion: 'reduce' });
      await playground.open();
      await playground.setDirection(direction);

      const background = await rgbOf(data.avatarStrip, 'background-color');

      const scenes = [
        { target: data.avatarMarked, gaps: MARKED_GAPS, faces: MARKED_FACES },
        { target: data.avatarCrew, gaps: CREW_GAPS, faces: CREW_FACES },
        { target: data.avatarLinked, gaps: LINKED_GAPS, faces: LINKED_FACES },
      ];

      for (const { target, gaps, faces } of scenes) {
        for (const gap of await data.pixelsOf(target, direction, gaps)) {
          expect(rgbDelta(gap, background)).toBeLessThanOrEqual(2);
        }

        for (const face of await data.pixelsOf(target, direction, faces)) {
          expect(rgbDelta(face, background)).toBeGreaterThan(20);
        }
      }
    });
  }

  test('square avatars of a group stand side by side with a gap', async ({ playground, data }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();

    const avatars = data.avatarSquares.locator('.nui-avatar');
    const first = await boxOf(avatars.nth(0));
    const second = await boxOf(avatars.nth(1));
    const last = await boxOf(avatars.nth(3));

    expect(second.x - (first.x + first.width)).toBe(2);
    expect([first.width, last.width]).toEqual([40, 40]);
  });

  test('a linked card is one link over its whole surface and a button card counts only its own clicks', async ({
    playground,
    data,
    page,
    isMobile,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    const link = data.cardLink.getByRole('link');
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAccessibleName('Тариф Team');

    await data.clickSurface(data.cardLink.locator('.nui-card__description'));
    await expect.poll(() => page.url()).toContain('#card');

    await data.cardNested.click();
    await expect.poll(async () => (await data.readOutput()).nestedClicks).toBe(1);
    expect((await data.readOutput()).cardClicks).toBe(0);

    await data.clickSurface(data.cardButton.locator('.nui-card__content'));
    await expect.poll(async () => (await data.readOutput()).cardClicks).toBe(1);

    if (isMobile) {
      return;
    }

    await data.cardLink.getByRole('link').focus();
    await data.tabToNextControl();
    await expect(data.cardButton.getByRole('button', { name: 'Проект Numior' })).toBeFocused();
    await expect.poll(() => data.focusRingOf(data.cardButton)).toBe('solid');

    await data.activateFocused();
    await expect.poll(async () => (await data.readOutput()).cardClicks).toBe(2);
  });

  test('a loading card is busy, keeps a skeleton in the line box of each text and gives its link back when loaded', async ({
    playground,
    data,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await data.cardLoading.scrollIntoViewIfNeeded();
    await expect(data.cardLoading).toHaveAttribute('aria-busy', 'true');
    await expect(data.cardLoading.getByRole('link')).toHaveCount(0);
    await expect(data.skeletonsOf(data.cardLoading)).toHaveCount(4);
    await expect(data.cardLoading).not.toContainText('Каталог 2026');

    const loading = await data.textBoxesOf(data.cardLoading);

    expect(await data.mediaCoverOf(data.cardLoading)).toBe(1);

    await data.cardLoadingToggle.click();
    await expect(data.cardLoading).not.toHaveAttribute('aria-busy');
    await expect(data.cardLoading.getByRole('link')).toHaveAccessibleName('Каталог 2026');
    await expect(data.skeletonsOf(data.cardLoading)).toHaveCount(0);
    expect(await data.textBoxesOf(data.cardLoading)).toEqual(loading);
    expect(await playground.wcagViolations(data.scope)).toEqual([]);
  });

  test('a switch in the footer of a linked card keeps its place and toggles without opening the link', async ({
    playground,
    data,
    page,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await data.cardLoading.scrollIntoViewIfNeeded();

    const loading = await boxOf(data.switchTrackOf(data.cardLoading));

    await data.cardLoadingToggle.click();
    await expect(data.cardLoading.getByRole('link')).toHaveCount(1);
    expect((await boxOf(data.switchTrackOf(data.cardLoading))).x).toBe(loading.x);

    await data.cardLoadingToggle.click();
    await expect(data.cardLoading).toHaveAttribute('aria-busy', 'true');
    expect(page.url()).not.toContain('#catalogue');
  });

  test('a card steps its padding and the gap between its parts down together', async ({
    playground,
    data,
  }) => {
    await playground.open();
    expect(await data.insetOf(data.cardSoft)).toEqual({ padding: 16, gap: 16 });
    expect(await data.insetOf(data.cardDense)).toEqual({ padding: 12, gap: 12 });
  });

  test('selectable list moves with arrows, toggles with Space and click and finds Cyrillic titles by typeahead', async ({
    playground,
    data,
    isMobile,
  }) => {
    test.skip(isMobile, 'keyboard scenario');
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    const list = data.selectList;
    await expect(list).toHaveRole('listbox');
    await expect(list).toHaveAttribute('aria-multiselectable', 'true');

    await data.option(list, 'Go').click();
    await expect(data.option(list, 'Go')).toHaveAttribute('aria-selected', 'true');
    await expect.poll(async () => (await data.readOutput()).picked).toEqual(['go']);

    await data.option(list, 'Go').focus();
    await data.focusNextOption();
    await expect(data.option(list, 'Rust')).toBeFocused();

    await data.focusNextOption();
    await expect(data.option(list, 'Котлин')).toBeFocused();

    await data.toggleFocusedOption();
    await expect.poll(async () => (await data.readOutput()).picked).toEqual(['go', 'kotlin']);

    await data.typeIn(list, 'к');
    await expect(data.option(list, 'Котлин')).toBeFocused();

    await data.focusFirstOption();
    await expect(data.option(list, 'Go')).toBeFocused();

    await data.tabToNextControl();
    await expect(data.option(list, 'Go')).toHaveAttribute('tabindex', '0');
    await expect(data.option(list, 'Котлин')).toHaveAttribute('tabindex', '-1');

    await data.option(data.singleList, 'Push').click();
    await expect.poll(async () => (await data.readOutput()).channel).toBe('push');
  });

  test('a list row fills from its divider down and centres its content in the fill', async ({
    playground,
    data,
  }) => {
    await playground.open();
    const option = data.option(data.singleList, 'Push');

    await option.click();
    await expect(option).toHaveAttribute('aria-selected', 'true');

    const insets = await rowFillInsets(option);

    expect(insets.top).toBeCloseTo(0, 1);
    expect(insets.bottom).toBeCloseTo(0, 1);
  });

  test('a list group starts right under the previous one, as the first starts under the top', async ({
    playground,
    data,
  }) => {
    await playground.open();
    await data.list.scrollIntoViewIfNeeded();

    const { lead, seam } = await data.groupSeamOf(data.list);

    expect(seam - lead).toBeGreaterThanOrEqual(0);
    expect(seam - lead).toBeLessThanOrEqual(1);
  });

  test('a selected option changes its label, icon and description at once', async ({
    playground,
    data,
  }) => {
    await playground.open();
    const option = data.option(data.singleList, 'Почта');
    await option.scrollIntoViewIfNeeded();
    await slowMotion(data.singleList);
    await option.click();

    expect(await motionOf(option, 'color')).toBeNull();
    expect(await motionOf(option, 'background-color')).toBeNull();
    expect(await motionOf(data.iconOf(option), 'color')).toBeNull();
    expect(await motionOf(data.descriptionOf(option), 'color')).toBeNull();
    expect(await motionOf(data.titleOf(option), 'color')).toBeNull();
  });

  test('a list row changes its hover background at once and leaves the text colour of a link to its row', async ({
    playground,
    data,
    isMobile,
  }) => {
    test.skip(isMobile, 'hover scenario');
    await playground.open();
    const link = data.action(data.list, 'Документация');
    await link.scrollIntoViewIfNeeded();
    await slowMotion(data.list);
    await link.hover();

    expect(await motionOf(link, 'background-color')).toBeNull();
    expect(await motionOf(link, 'color')).toBeNull();

    const option = data.option(data.singleList, 'Почта');

    await slowMotion(data.singleList);
    await option.hover();

    expect(await motionOf(option, 'background-color')).toBeNull();
  });

  test('a list takes its row gap from the prop, and the pointer in the gap or on a divider belongs to the row below', async ({
    playground,
    data,
    isMobile,
  }) => {
    test.skip(isMobile, 'hover scenario');
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();

    await expectOwnedGap(
      data.action(data.gapList, 'Импорт'),
      data.action(data.gapList, 'Экспорт'),
      6,
    );

    await expectOwnedGap(
      data.action(data.list, 'Документация'),
      data.action(data.list, 'Репозиторий'),
      1,
    );
  });

  test('list items render as links or buttons and an emptied list shows the empty state', async ({
    playground,
    data,
    pickers,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await expect(data.list.getByRole('link')).toHaveCount(2);

    await data.list.getByRole('button', { name: 'Запустить проверку' }).click();
    await expect.poll(async () => (await data.readOutput()).runs).toBe(1);
    await expect(data.tasksList.getByRole('listitem')).toHaveCount(2);

    await data.listToggle.click();
    await expect(data.tasksList.locator('.nui-empty')).toHaveText('Задач нет');
    await expect.poll(async () => (await data.readOutput()).listEmpty).toBe(true);

    await data.listToggle.click();
    await expect(data.tasksList.getByRole('listitem')).toHaveCount(2);
    await expect(data.empty.getByRole('button', { name: 'Создать проект' })).toBeVisible();

    await pickers.cityInput.fill('zzz');
    await expect(pickers.emptyState).toHaveText('Ничего не найдено');
  });

  test('data display has no automatically detectable WCAG AA violations', async ({
    playground,
    data,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await expect(data.cardLink).toBeVisible();
    expect(await playground.wcagViolations(data.scope)).toEqual([]);

    await playground.setTheme('dark');
    expect(await playground.wcagViolations(data.scope)).toEqual([]);
  });
});
