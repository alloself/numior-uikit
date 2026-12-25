import { expect, test } from './fixtures';
import { boxOf } from './helpers/geometry';
import type { Theme } from './pages/playground';

const CHART_ROWS = 16;

const near = (actual: number, expected: number): boolean => Math.abs(actual - expected) < 1.5;

const PRICES = [
  ['Дата', 'Открытие', 'Максимум', 'Минимум', 'Закрытие', 'Объём'],
  ['01.10.2026', '310', '316', '307', '314', '900'],
  ['02.10.2026', '314', '321', '312', '318', '700'],
  ['05.10.2026', '318', '320', '309', '311', '1200'],
  ['06.10.2026', '311', '315', '304', '306', '1500'],
  ['07.10.2026', '306', '313', '305', '312', '800'],
  ['08.10.2026', '312', '319', '311', '317', '1000'],
  ['09.10.2026', '317', '324', '316', '323', '1100'],
] as const;

test.describe('book drawings', () => {
  test('anchors the budget chart to its cells and draws it from the cell values', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();
    await book.scrollBody(160);

    await expect(book.charts).toHaveCount(1);
    await expect(book.chartTitle).toHaveText('Выручка и прибыль по месяцам');
    await expect(book.chartLegend).toHaveText(['Выручка', 'Прибыль']);

    const [chart, first, second] = await Promise.all([
      boxOf(book.charts),
      boxOf(book.cell('18', 0)),
      boxOf(book.cell('18', 1)),
    ]);

    expect([
      near(chart.x, first.x),
      near(chart.y, first.y),
      near(chart.width, first.width + second.width * 6),
      near(chart.height, first.height * CHART_ROWS),
    ]).toEqual([true, true, true, true]);
  });

  test('keeps the chart on its cells frame by frame while the sheet scrolls', async ({
    playground,
    book,
  }) => {
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();

    await expect(book.charts).toHaveCount(1);

    const gaps = await book.chartRowGaps('20', 24, 5);

    expect(gaps.length).toBeGreaterThan(12);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(1);
  });

  test('redraws the bars after an edit and after undo', async ({ playground, book }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();

    await expect(book.bars(1)).toHaveCount(6);

    const [january = 0, june = 0] = await book.barHeights(1).then((bars) => [bars[0], bars[5]]);

    expect(january).toBeLessThan(june);

    await book.enter('3', 1, '5000');

    await expect
      .poll(async () => {
        const bars = await book.barHeights(1);

        return (bars[0] ?? 0) > (bars[5] ?? 0);
      })
      .toBe(true);

    await book.undo();

    await expect.poll(async () => (await book.barHeights(1))[0]).toBeCloseTo(january, 1);
  });

  test('moves the chart with rows inserted above it and back on undo', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();

    const [before, row] = await Promise.all([boxOf(book.charts), boxOf(book.cell('5', 0))]);

    await book.cellMenu('5', 0, 'Вставить 1 строку выше');

    await expect
      .poll(async () => (await boxOf(book.charts)).y)
      .toBeCloseTo(before.y + row.height, 0);

    await book.undo();

    await expect.poll(async () => (await boxOf(book.charts)).y).toBeCloseTo(before.y, 0);
  });

  test('shows a picture from the book and a placeholder for an unsupported object', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();
    await book.chooseSheet('Заметки');

    await expect(book.picture('Логотип Numior')).toBeVisible();
    await expect.poll(() => book.pictureLoaded('Логотип Numior')).toBe(true);

    const [picture, cell] = await Promise.all([
      boxOf(book.picture('Логотип Numior')),
      book.cellCorner('3', 1),
    ]);

    expect([
      near(picture.x, cell.x + 8),
      near(picture.y, cell.y + 4),
      near(picture.width, 120),
      near(picture.height, 60),
    ]).toEqual([true, true, true, true]);

    await expect(book.placeholders).toHaveText(
      'Этот объект пока не поддерживается: Схема (smartArt)',
    );
  });

  test('drags the picture, keeps the sheet where it was and returns it on undo', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();
    await book.chooseSheet('Заметки');

    const picture = book.picture('Логотип Numior');

    await expect(picture).toBeVisible();

    const before = await boxOf(picture);

    await book.dragBy(picture, 40, 24);

    await expect(book.selectionFrame).toBeVisible();

    const moved = await boxOf(picture);

    expect([near(moved.x, before.x + 40), near(moved.y, before.y + 24)]).toEqual([true, true]);

    await book.undo();

    await expect.poll(async () => (await boxOf(picture)).x).toBeCloseTo(before.x, 0);
  });

  test('resizes the picture by a corner and keeps its ratio with Shift', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();
    await book.chooseSheet('Заметки');

    const picture = book.picture('Логотип Numior');

    await expect(picture).toBeVisible();

    await picture.click();

    await expect(book.handle('bottom-end')).toBeVisible();

    const before = await boxOf(picture);

    await book.dragBy(book.handle('bottom-end'), -30, -20);

    await expect.poll(async () => (await boxOf(picture)).width).toBeCloseTo(before.width - 30, 0);

    const resized = await boxOf(picture);

    expect(near(resized.height, before.height - 20)).toBe(true);

    await book.dragByKeepingRatio(book.handle('bottom-end'), 20, 0);

    await expect
      .poll(async () => {
        const box = await boxOf(picture);

        return box.width / box.height;
      })
      .toBeCloseTo(resized.width / resized.height, 1);
  });

  test('nudges, deletes and restores a drawing from the keyboard', async ({ playground, book }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();
    await book.chooseSheet('Заметки');

    const picture = book.picture('Логотип Numior');

    await expect(picture).toBeVisible();

    const before = await boxOf(picture);

    await book.cell('1', 0).click();
    await book.selectDrawingsFromKeyboard();

    await expect(book.selectionFrame).toBeVisible();

    await book.nudgeSelectedDrawing('right');

    await expect.poll(async () => (await boxOf(picture)).x).toBeCloseTo(before.x + 1, 0);

    await book.deleteSelectedDrawing();

    await expect(picture).toHaveCount(0);

    await book.undo();

    await expect(picture).toBeVisible();
  });

  test('inserts a chart from the region of a cell, selected, and takes it back on undo', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();

    await expect(book.charts).toHaveCount(1);

    await book.insertChart('3', 1, 'График');

    await expect(book.charts).toHaveCount(2);
    await expect(book.selectionFrame).toBeVisible();

    expect(await book.frameClearsRowHeaders()).toBe(true);

    await book.undo();

    await expect(book.charts).toHaveCount(1);
  });

  test('builds candles from a table of prices and changes the column of the volume', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();
    await book.pasteOnNewSheet(PRICES);
    await book.insertChart('2', 1, 'Биржевая');

    await expect(book.charts.locator('.nui-chart__candle')).toHaveCount(PRICES.length - 1);
    await expect(book.charts.locator('.nui-chart__bar')).toHaveCount(PRICES.length - 1);

    await book.openInsertedChartSettings();
    await expect(book.chartData('Цена открытия')).toHaveText('Открытие');
    await expect(book.chartData('Цена закрытия')).toHaveText('Закрытие');
    await expect(book.chartData('Объём')).toHaveText('Объём');

    await book.chooseChartData('Объём', 'Нет');

    await expect(book.charts.locator('.nui-chart__bar')).toHaveCount(0);
    await expect(book.charts.locator('.nui-chart__candle')).toHaveCount(PRICES.length - 1);
  });

  test('builds bubbles with dates across and turns them into columns with a line', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();
    await book.pasteOnNewSheet(PRICES);
    await book.insertChart('2', 1, 'Пузырьковая');

    await expect(book.charts.locator('.nui-chart__point--bubble')).toHaveCount(PRICES.length - 1);
    await expect(book.charts.getByText(/^\d+ окт\.$/u).first()).toBeVisible();

    await book.openInsertedChartSettings();
    await book.chooseChartData('Размер пузырька', 'Объём');
    await expect(book.chartData('Размер пузырька')).toHaveText('Объём');

    await book.chooseChartKind('Гистограмма с линией');
    await book.chooseChartData('Открытие', 'Линия, вторая шкала');

    await expect(book.chartData('Открытие')).toHaveText('Линия, вторая шкала');
    await expect(book.charts.locator('.nui-chart__bar').first()).toBeVisible();
  });

  test('shows every handle of a picture in the first cell of the sheet whole', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();

    await book.openPicture({ row: 0, col: 0, size: { width: 160, height: 90 } });

    expect(await book.coveredHandles()).toEqual([]);
  });

  test('shows every handle of a picture in the first cell of a right-to-left sheet whole', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();

    await book.openPicture({ row: 0, col: 0, size: { width: 160, height: 90 }, rtl: true });

    expect(await book.coveredHandles()).toEqual([]);
  });

  test('shows every handle of a picture right after the frozen rows and columns whole', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();

    await book.openPicture({
      row: 1,
      col: 1,
      size: { width: 120, height: 90 },
      frozen: { rows: 1, cols: 1 },
    });

    expect(await book.coveredHandles()).toEqual([]);
  });

  test('shows every handle of a picture that ends with the frozen rows and columns whole', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();

    await book.openPicture({
      row: 1,
      col: 1,
      size: { width: 128, height: 60 },
      frozen: { rows: 4, cols: 3 },
    });

    expect(await book.coveredHandles()).toEqual([]);
  });

  test('leaves only the corner handles of a picture lower and narrower than three handles', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();

    await book.openPicture({ row: 0, col: 0, size: { width: 20, height: 20 } });

    const handles = await book.shownHandles();

    expect(handles.map(({ grip }) => grip).toSorted()).toEqual([
      'bottom-end',
      'bottom-start',
      'top-end',
      'top-start',
    ]);
  });

  test('moves a picture smaller than its handles with the mouse', async ({
    playground,
    book,
    isMobile,
  }) => {
    test.skip(isMobile, 'a finger takes the corner of such a picture');
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();
    await book.openPicture({ row: 0, col: 0, size: { width: 20, height: 20 } });

    const picture = await boxOf(book.pictures.first());

    await book.dragBy(book.pictures.first(), 40, 30);

    const moved = await boxOf(book.pictures.first());

    expect([near(moved.x - picture.x, 40), near(moved.y - picture.y, 30)]).toEqual([true, true]);

    expect([near(moved.width, picture.width), near(moved.height, picture.height)]).toEqual([
      true,
      true,
    ]);
  });

  test('leaves the keys of the chart menu to the menu and the focus in the sheet', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();
    await book.insertChart('3', 1, 'График');
    await expect(book.selectedDrawing).toHaveCount(1);

    const placed = await boxOf(book.selectedDrawing);

    await book.openContextMenuFromKeyboard();
    await book.focusNextMenuItem();
    await expect(book.drawingMenu.getByRole('menuitem', { name: 'Вырезать' })).toBeFocused();

    await book.pressEscape();
    await expect(book.drawingMenu).toBeHidden();
    await expect(book.selectedDrawing).toHaveCount(1);
    await expect(book.focusedCell).toHaveCount(1);

    expect(await boxOf(book.selectedDrawing)).toEqual(placed);

    await book.editActiveCell();
    await book.deleteBackward();
    await expect(book.charts).toHaveCount(2);
    await expect(book.selectedDrawing).toHaveCount(0);
  });

  test('inserts a picture from a file and from the clipboard, undo takes them back', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();

    const before = await book.pictures.count();
    const png = await book.pngOf(120, 80);

    await book.insertPicture('3', 1, png);

    await expect(book.pictures).toHaveCount(before + 1);
    await expect(book.selectionFrame).toBeVisible();

    await expect.poll(async () => near((await boxOf(book.selectionFrame)).width, 120)).toBe(true);

    await book.cell('12', 0).click();
    await book.pasteImage(png);

    await expect(book.pictures).toHaveCount(before + 2);

    await book.undo();
    await book.undo();

    await expect(book.pictures).toHaveCount(before);
  });

  test('changes a chart through its settings and undo brings it back', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();

    await book.openChartSettings();

    await expect(book.chartSettings).toBeVisible();

    await book.setChartTitle('Итоги квартала');

    await expect(book.chartTitle).toHaveText('Итоги квартала');

    await book.turnChartLegendOff();

    await expect(book.chartLegend).toHaveCount(0);

    await book.chooseChartKind('Круговая');

    await expect(book.charts.first().locator('.nui-chart__bar')).toHaveCount(0);
    await expect(book.chartKind).toBeFocused();

    await book.pressEscape();

    await expect(book.chartSettings).toBeHidden();

    await book.undo();
    await book.undo();
    await book.undo();

    await expect(book.chartLegend.first()).toBeVisible();
    await expect(book.chartTitle).not.toHaveText('Итоги квартала');
  });

  test('removes a chart from its own menu at the pointer and undo brings it back', async ({
    playground,
    book,
    isMobile,
  }) => {
    test.skip(isMobile, 'a right click');

    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();
    await book.scrollBody(160);

    const pressed = await book.openDrawingMenuAt(book.charts);
    const menu = await boxOf(book.drawingMenu);

    await expect(book.selectionFrame).toBeVisible();

    await expect(book.drawingMenu.getByRole('menuitem')).toHaveText([
      'Настройки диаграммы',
      'Вырезать',
      'Копировать',
      'На передний план',
      'На задний план',
      'Удалить',
    ]);

    expect([near(menu.x, pressed.x), Math.abs(menu.y - pressed.y) <= 8]).toEqual([true, true]);

    await book.chooseDrawingMenuItem('Удалить');

    await expect(book.charts).toHaveCount(0);
    await expect(book.focusedCell).toBeFocused();

    await book.undo();

    await expect(book.charts).toHaveCount(1);
  });

  test('pastes a copied picture next to it, sends the copy to the back and moves the cut one', async ({
    playground,
    book,
    isMobile,
  }) => {
    test.skip(isMobile, 'a right click');

    await playground.emulate({ reducedMotion: 'reduce' });
    await book.stubClipboard();
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();
    await book.chooseSheet('Заметки');

    const picture = book.pictures.first();
    const before = await boxOf(picture);

    await book.openDrawingMenuAt(picture);
    await book.chooseDrawingMenuItem('Копировать');
    await expect.poll(() => book.lastCopy()).toBe('Логотип');

    await book.paste('Логотип');

    await expect(book.pictures).toHaveCount(2);
    await expect(book.selectedDrawing).toHaveCount(1);

    const copy = await boxOf(book.selectedDrawing);

    expect([
      near(copy.x, before.x + 20),
      near(copy.y, before.y + 20),
      near(copy.width, before.width),
      near(copy.height, before.height),
    ]).toEqual([true, true, true, true]);

    await expect.poll(() => book.selectedOnTopAt(copy.x + 30, copy.y + 20)).toBe(true);

    await book.openDrawingMenuAt(book.selectedDrawing);
    await book.chooseDrawingMenuItem('На задний план');

    await expect.poll(() => book.selectedOnTopAt(copy.x + 30, copy.y + 20)).toBe(false);

    await book.openContextMenuFromKeyboard();
    await book.chooseDrawingMenuItem('Вырезать');

    await expect(book.cutDrawing).toHaveCount(1);

    const target = await book.cellCorner('8', 0);

    await book.cell('8', 0).click();
    await book.paste('Логотип');

    await expect(book.cutDrawing).toHaveCount(0);
    await expect(book.pictures).toHaveCount(2);
    await expect.poll(async () => near((await boxOf(book.selectedDrawing)).y, target.y)).toBe(true);
  });

  test('opens the menu of a selected chart from the keyboard and its settings from the menu', async ({
    playground,
    book,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();
    await book.scrollBody(160);
    await book.charts.click();
    await book.openContextMenuFromKeyboard();

    await expect(book.drawingMenu.getByRole('menuitem').first()).toBeFocused();
    await expect(book.shownMenus).toHaveCount(1);

    await book.chooseFocusedMenuItem();

    await expect(book.chartSettings).toBeVisible();
  });

  test('opens the menu of a picture held by a finger and removes it', async ({
    playground,
    book,
    isMobile,
  }) => {
    test.skip(!isMobile, 'touch only');

    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();
    await book.chooseSheet('Заметки');

    const picture = book.picture('Логотип Numior');

    await expect(picture).toBeVisible();

    await book.holdDrawing(book.pictures);

    await expect(book.drawingMenu.getByRole('menuitem')).toHaveText([
      'Вырезать',
      'Копировать',
      'На передний план',
      'На задний план',
      'Удалить',
    ]);

    await book.drawingMenu.getByRole('menuitem', { name: 'Удалить', exact: true }).tap();

    await expect(picture).toHaveCount(0);
  });

  test('drops the selection when a cell is clicked', async ({ playground, book }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();
    await book.chooseSheet('Заметки');

    const picture = book.picture('Логотип Numior');

    await expect(picture).toBeVisible();

    await picture.click();

    await expect(book.selectionFrame).toBeVisible();

    await book.cell('1', 0).click();

    await expect(book.selectionFrame).toHaveCount(0);
  });

  test('selects a picture with a tap and leaves the scroll to the finger', async ({
    playground,
    book,
    isMobile,
  }) => {
    test.skip(!isMobile, 'touch only');

    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await book.sheet.scrollIntoViewIfNeeded();
    await book.chooseSheet('Заметки');

    const picture = book.picture('Логотип Numior');

    await expect(picture).toBeVisible();

    await picture.tap();

    await expect(book.selectionFrame).toBeVisible();
  });

  for (const theme of ['light', 'dark'] satisfies readonly Theme[]) {
    test(`passes axe with the chart on the sheet in the ${theme} theme`, async ({
      playground,
      book,
    }) => {
      await playground.open();
      await playground.setTheme(theme);
      await book.sheet.scrollIntoViewIfNeeded();
      await book.scrollBody(160);

      await expect(book.charts).toBeVisible();
      expect(await playground.wcagViolations('section[aria-labelledby="book-title"]')).toEqual([]);
    });

    test(`passes axe with the picture and its menu in the ${theme} theme`, async ({
      playground,
      book,
    }) => {
      await playground.open();
      await playground.setTheme(theme);
      await book.sheet.scrollIntoViewIfNeeded();
      await book.chooseSheet('Заметки');

      await expect(book.picture('Логотип Numior')).toBeVisible();
      expect(await playground.wcagViolations('section[aria-labelledby="book-title"]')).toEqual([]);

      await book.openDrawingMenuAt(book.pictures);

      expect(await playground.wcagViolations('section[aria-labelledby="book-title"]')).toEqual([]);
    });
  }
});
