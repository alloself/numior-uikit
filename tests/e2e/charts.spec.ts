import { expect, test } from './fixtures';
import type { ChartTextBox } from './pages/charts';

const overlaps = (boxes: readonly ChartTextBox[]): boolean =>
  boxes.some((box, index) => {
    const next = boxes[index + 1];

    return next !== undefined && Math.max(box.left, next.left) < Math.min(box.right, next.right);
  });

test.describe('charts', () => {
  test('draws a column per value, names the series and reveals the data table', async ({
    playground,
    charts,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await expect(charts.columns).toHaveRole('figure');
    await expect(charts.columns).toHaveAccessibleName('Выручка по кварталам, млн ₽');
    await expect(charts.marks(charts.columns)).toHaveCount(11);

    await expect(charts.legend(charts.columns).getByRole('listitem')).toHaveText([
      'Онлайн',
      'Магазины',
      'Партнёры',
    ]);

    expect(new Set(await charts.colours(charts.columns)).size).toBe(3);
    await expect(charts.table(charts.columns)).toHaveAccessibleName('Выручка по кварталам, млн ₽');
    expect(await charts.tableWidth(charts.columns)).toBeLessThanOrEqual(1);

    await charts.showTable();
    await expect(charts.table(charts.columns)).toBeVisible();
    await expect(charts.rows(charts.columns)).toHaveCount(4);
    await expect(charts.rows(charts.columns).nth(2)).toHaveText(/III кв\.\s*58\s*59\s*—/);
  });

  test('scrolls a table wider than the screen inside the chart', async ({ playground, charts }) => {
    await playground.resize({ width: 360, height: 740 });
    await playground.open();
    await charts.showTable();

    const { box, content } = await charts.tableEdges(charts.stock);

    expect(content).toBeGreaterThan(box);
    expect(await playground.hasHorizontalOverflow()).toBe(false);
  });

  test('breaks lines at missing days or bridges them on request and stacks areas under their lines', async ({
    playground,
    charts,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await charts.lines.scrollIntoViewIfNeeded();
    await expect(charts.strokes(charts.lines)).toHaveCount(3);
    await expect(charts.areaFills(charts.lines)).toHaveCount(0);
    await expect(charts.areaFills(charts.areas)).toHaveCount(3);
    await expect(charts.strokes(charts.areas)).toHaveCount(3);
    await expect(charts.bridges(charts.lines)).toHaveCount(0);
    await expect(charts.gapNote).toHaveText('Нет данных за 8–9 октября');

    await charts.connectGaps();

    await expect(charts.strokes(charts.lines)).toHaveCount(3);
    await expect(charts.bridges(charts.lines)).toHaveCount(1);
    expect(await charts.dashes(charts.lines)).toEqual(['3px, 5px']);

    await charts.connectGaps();

    await expect(charts.bridges(charts.lines)).toHaveCount(0);

    await charts.showTable();
    await expect(charts.rows(charts.lines)).toHaveCount(14);
    await expect(charts.rows(charts.lines).nth(3)).toHaveText(/51\s*—/);
  });

  test('draws a line with its own scale over stacked columns and reads both on hover', async ({
    playground,
    charts,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await charts.mixed.scrollIntoViewIfNeeded();

    await expect(charts.marks(charts.mixed)).toHaveCount(12);
    await expect(charts.strokes(charts.mixed)).toHaveCount(1);
    await expect(charts.valueTicks(charts.mixed, 'start').first()).toHaveText('0');
    await expect(charts.valueTicks(charts.mixed, 'end').last()).toHaveText('4');

    await charts.pointAt(charts.mixed, 'Май');

    await expect(charts.tooltip(charts.mixed)).toContainText('Конверсия, %');
    await expect(charts.tooltip(charts.mixed)).toContainText('2,1');
  });

  test('cuts pies and doughnut rings by category and lists the categories', async ({
    playground,
    charts,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await charts.pie.scrollIntoViewIfNeeded();
    await expect(charts.slices(charts.pie)).toHaveCount(4);

    await expect(charts.legend(charts.pie).getByRole('listitem')).toHaveText([
      'Онлайн',
      'Магазины',
      'Партнёры',
      'Опт',
    ]);

    await expect(charts.slices(charts.doughnut)).toHaveCount(5);
    await expect(charts.legend(charts.doughnut).getByRole('listitem')).toHaveCount(5);
  });

  test('places a marker per pair on a scatter chart and lists the pairs in the table', async ({
    playground,
    charts,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await charts.scatter.scrollIntoViewIfNeeded();
    await expect(charts.points(charts.scatter)).toHaveCount(20);
    await expect(charts.strokes(charts.scatter)).toHaveCount(0);

    await charts.showTable();
    await expect(charts.rows(charts.scatter).first()).toHaveText(/5\s*3\s*2/);
  });

  test('draws a bubble per pair and reads its size from the keyboard', async ({
    playground,
    charts,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await charts.bubbles.scrollIntoViewIfNeeded();

    await expect(charts.points(charts.bubbles)).toHaveCount(8);

    await charts.bubbles.focus();
    await charts.bubbles.press('ArrowRight');

    await expect(charts.announcement(charts.bubbles)).toHaveText(
      'Поиск: Цена клика, ₽ 12, Отклик, % 3,1, Бюджет, тыс. ₽ 120',
    );

    await charts.showTable();
    await expect(charts.rows(charts.bubbles).last()).toHaveText(/Соцсети\s*31\s*3,6\s*150/);
  });

  test('draws the prices of a day as a candle over the volume and reads all of them', async ({
    playground,
    charts,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await charts.stock.scrollIntoViewIfNeeded();

    await expect(charts.candles(charts.stock)).toHaveCount(6);
    await expect(charts.candles(charts.stock, 'falling')).toHaveCount(2);
    await expect(charts.marks(charts.stock)).toHaveCount(6);

    await charts.stock.focus();
    await charts.stock.press('ArrowRight');

    await expect(charts.announcement(charts.stock)).toHaveText(
      '14.09: Объём, тыс. 420, Открытие 312, Максимум 318, Минимум 309, Закрытие 316',
    );
  });

  test('reads a spoke of a radar chart on hover and from the keyboard', async ({
    playground,
    charts,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await charts.radar.scrollIntoViewIfNeeded();

    await expect(charts.points(charts.radar)).toHaveCount(12);
    await expect(charts.strokes(charts.radar)).toHaveCount(2);

    await charts.radar.focus();
    await charts.radar.press('ArrowRight');
    await charts.radar.press('ArrowRight');

    await expect(charts.tooltip(charts.radar)).toContainText('Код');
    await expect(charts.tooltip(charts.radar)).toContainText('Кандидат 2');
    await expect(charts.announcement(charts.radar)).toHaveText('Код: Кандидат 1 9, Кандидат 2 7');
  });

  test('shows the values under the pointer and selects a quarter by click', async ({
    playground,
    charts,
    isMobile,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await charts.columns.scrollIntoViewIfNeeded();

    if (!isMobile) {
      await charts.pointAt(charts.columns, 'II кв.');
      await expect(charts.tooltip(charts.columns)).toBeVisible();
      await expect(charts.tooltip(charts.columns)).toContainText('II кв.');
      await expect(charts.tooltip(charts.columns)).toContainText('Магазины');
    }

    await expect(charts.selectedNote).toHaveText('Щёлкните по кварталу, чтобы выбрать его');

    await charts.pick(charts.columns, 'III кв.');
    await expect(charts.selectedNote).toHaveText('Выбран квартал: III кв.');
  });

  test('walks quarters from the keyboard and announces their values', async ({
    playground,
    charts,
    isMobile,
  }) => {
    test.skip(isMobile, 'keyboard scenario');
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await charts.focusNextPoint(charts.columns);

    await expect(charts.announcement(charts.columns)).toHaveText(
      'I кв.: Онлайн 42, Магазины 65, Партнёры 18',
    );

    await charts.stepToLastPoint();
    await charts.toggleFocusedPoint();
    await expect(charts.selectedNote).toHaveText('Выбран квартал: IV кв.');

    await charts.toggleFocusedPoint();
    await expect(charts.selectedNote).toHaveText('Щёлкните по кварталу, чтобы выбрать его');
  });

  test('cuts a spike off at the edge of a value axis bounded by hand', async ({
    playground,
    charts,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await charts.bounded.scrollIntoViewIfNeeded();

    const ticks = await charts.ticks(charts.bounded, 'value-tick');

    expect(ticks.map((tick) => tick.text)).toEqual(['100', '200', '300', '400']);
    expect(await charts.inkAbovePlot(charts.bounded)).toBe(0);
    expect([0, 6]).toContain(await charts.points(charts.bounded).count());
  });

  test('places deals by their dates on the time axis of a scatter chart', async ({
    playground,
    charts,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await charts.deals.scrollIntoViewIfNeeded();
    await expect(charts.points(charts.deals)).toHaveCount(11);

    const ticks = await charts.ticks(charts.deals, 'category-tick');

    expect(ticks.length).toBeGreaterThan(1);
    expect(ticks.every((tick) => /(сент|окт|нояб)\./u.test(tick.text))).toBe(true);

    await charts.showTable();
    await expect(charts.rows(charts.deals).first()).toHaveText(/1 окт\. 2026 г\.\s*1,2/);
  });

  test('reads the hours of a day in the time zone of the chart', async ({ playground, charts }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await charts.hours.scrollIntoViewIfNeeded();

    const ticks = await charts.ticks(charts.hours, 'category-tick');

    expect(ticks[0]?.text).toBe('00:00');

    await charts.pointAt(charts.hours, '00:00');
    await expect(charts.tooltip(charts.hours)).toContainText('15 окт. 2026 г., 00:00');

    await charts.showTable();
    await expect(charts.rows(charts.hours)).toHaveCount(24);
    await expect(charts.rows(charts.hours).first()).toHaveText(/15 окт\. 2026 г\., 00:00\s*4/);
  });

  test('keeps value labels apart on a narrow screen', async ({ playground, charts }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.resize({ width: 360, height: 800 });
    await playground.open();
    await charts.bars.scrollIntoViewIfNeeded();
    const ticks = await charts.ticks(charts.bars, 'value-tick');
    expect(ticks.length).toBeGreaterThanOrEqual(2);
    expect(overlaps(ticks)).toBe(false);
    expect(await playground.hasHorizontalOverflow()).toBe(false);
  });

  test('mirrors the category axis in right-to-left layouts', async ({ playground, charts }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await playground.setDirection('rtl');

    await expect
      .poll(async () => {
        const ticks = await charts.ticks(charts.columns, 'category-tick');

        return (ticks[0]?.left ?? 0) > (ticks.at(-1)?.left ?? 0);
      })
      .toBe(true);
  });

  test('charts have no automatically detectable WCAG AA violations', async ({
    playground,
    charts,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await charts.showTable();
    await charts.focusNextPoint(charts.columns);

    for (const theme of ['light', 'dark'] as const) {
      await playground.setTheme(theme);

      expect(await playground.wcagViolations('section[aria-labelledby="charts-title"]')).toEqual(
        [],
      );
    }

    await playground.setDirection('rtl');
    expect(await playground.wcagViolations('section[aria-labelledby="charts-title"]')).toEqual([]);
  });
});
