import { expect, test } from './fixtures';
import { boxOf, settledBoxOf } from './helpers/geometry';
import type { TableSection } from './pages/table';

const TREE_HEAD_ROWS = 1;
const PIXEL_RATIOS = [0.9, 1.1, 1.25, 1.33, 1.5, 1.75];

const COVERED = 0.9;

const FAR_RIGHT = 1_000_000;

const SEAM_SCROLLS = [{ top: 3340 }, { top: 20_007 }, { top: 3340, left: 120 }];
const SEAM_SCROLLS_RTL = [{ top: 3340 }, { top: 20_007 }, { top: 3340, left: -120 }];

const menuEndGap = async (table: TableSection, col: number): Promise<number> => {
  const menu = await boxOf(table.menu);
  const header = await boxOf(table.header(col));

  return Math.abs(menu.x + menu.width - header.x - header.width);
};

test.describe('table', () => {
  test('windowed table keeps its rows on screen before the scroll event catches up', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'scrollbar scenario');
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await expect(table.cell(0, 1)).toBeVisible();

    const ahead = await table.jumpBeforeRender(200_000);

    expect(ahead.rows).toBeGreaterThan(5);
    expect(ahead.headerGap).toBeLessThan(1);
    await expect(table.cell(5000, 1)).toBeVisible();

    const back = await table.jumpBeforeRender(0);

    expect(back.rows).toBeGreaterThan(5);
    expect(back.headerGap).toBeLessThan(1);
    await expect(table.cell(0, 1)).toBeVisible();
  });

  test('windowed table keeps its header and pinned rows in place before the scroll event catches up', async ({
    playground,
    table,
  }) => {
    await playground.open();
    await table.pinnedToggle.click();
    await table.root.scrollIntoViewIfNeeded();
    await expect(table.cell(0, 1)).toBeVisible();
    expect(await table.windowStickyAxes()).toEqual(['block', 'inline']);

    const ahead = await table.stuckAfterJump(200_000);

    expect(ahead.rows).toBe(4);
    expect(ahead.drift).toBeLessThan(1);

    const back = await table.stuckAfterJump(0);

    expect(back.drift).toBeLessThan(1);
  });

  test('windowed table keeps its columns on screen before the scroll event catches up', async ({
    playground,
    table,
  }) => {
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await expect(table.cell(0, 1)).toBeVisible();

    const ahead = await table.coverAfterJump(FAR_RIGHT);

    expect(ahead.head).toBeGreaterThan(COVERED);
    expect(ahead.body).toBeGreaterThan(COVERED);

    const back = await table.coverAfterJump(0);

    expect(back.head).toBeGreaterThan(COVERED);
    expect(back.body).toBeGreaterThan(COVERED);
    await expect(table.cell(0, 1)).toBeVisible();
  });

  test('scrolls its rows off the main thread and changes the row under the pointer at once', async ({
    playground,
    table,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Layers are read through the Chromium protocol');
    await playground.emulate({ reducedMotion: 'no-preference' });
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await expect(table.cell(0, 1)).toBeVisible();

    expect(await table.repaintsOnScroll()).toBe(false);
    expect(await table.fadesBackgroundUnder(2, 2)).toBe(false);
    expect(await table.fadesBackgroundUnder(3, 2)).toBe(false);
  });

  test('windows ten thousand rows and keeps the pinned columns in place while scrolling', async ({
    playground,
    table,
  }) => {
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await expect(table.grid).toHaveAttribute('aria-rowcount', '10003');
    await expect(table.header(0)).toHaveText('№');
    await expect(table.band('Покупатель')).toHaveAttribute('aria-colspan', '2');
    await expect(table.cell(0, 1)).toContainText('Новый');
    await expect(table.header(10)).toHaveText('VIP');
    expect(await table.renderedRowCount()).toBeLessThan(60);

    const pinnedBefore = await table.cellBox(0, 0);
    const endBefore = await table.cellBox(0, 10);
    const centreBefore = await table.cellBox(0, 1);
    await table.scrollTo({ left: 400 });
    await expect.poll(async () => (await table.cellBox(0, 1)).x).toBeLessThan(centreBefore.x - 300);
    await expect(table.band('Адрес')).toHaveAttribute('aria-colindex', '5');
    expect((await table.cellBox(0, 0)).x).toBeCloseTo(pinnedBefore.x, 0);
    expect((await table.cellBox(0, 10)).x).toBeCloseTo(endBefore.x, 0);

    expect((await table.cellBox(0, 10)).x + endBefore.width).toBeCloseTo(
      await table.clientRight(),
      0,
    );

    await table.scrollToBottom();
    await expect(table.cell(9999, 0)).toHaveText('10000');
    await expect(table.cell(9999, 0)).toBeInViewport();
    expect(await table.renderedRowCount()).toBeLessThan(60);
  });

  test('resizes a column from its handle and the keyboard and resets it from the menu', async ({
    playground,
    table,
    isMobile,
  }) => {
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    const before = await table.cellBox(0, 0);
    const width = Math.round(before.width);
    await table.dragResizer(0, 60);
    await expect(table.output).toContainText(`"widths":{"id":${width + 60}}`);
    await expect(table.output).toContainText('"sort":[]');
    expect((await table.cellBox(0, 0)).width).toBeCloseTo(before.width + 60, 0);
    expect((await table.cellBox(0, 1)).x).toBeCloseTo(before.x + before.width + 60, 0);

    await table.cell(0, 0).click();
    await table.moveActive('up');
    await table.widenFocusedColumn();
    await expect(table.output).toContainText(`"widths":{"id":${width + 70}}`);

    await table.narrowFocusedColumn();
    await expect(table.output).toContainText(`"widths":{"id":${width + 60}}`);
    expect(await table.focusedCell()).toEqual({ row: -1, col: 0 });

    await table.openMenu(0);
    await table.menuItem('Сбросить ширину').click();
    await expect(table.output).toContainText('"widths":{}');
    expect((await table.cellBox(0, 0)).width).toBeCloseTo(before.width, 0);

    if (isMobile) {
      return;
    }

    const band = await boxOf(table.bandCell('Покупатель'));
    await table.dragBandResizer('Покупатель', 40);
    await expect(table.output).toContainText('"widths":{"email":280}');
    expect((await boxOf(table.bandCell('Покупатель'))).width).toBeCloseTo(band.width + 40, 0);

    await table.resetColumns.click();
    await expect(table.output).toContainText('"widths":{}');
  });

  test('moves a column by its grip and from the keyboard and resets the order', async ({
    playground,
    table,
    isMobile,
  }) => {
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await expect(table.header(2)).toHaveText('Клиент');

    if (!isMobile) {
      await table.dragHeader(2, 3);
      await expect(table.header(2)).toHaveText('Почта');
      await expect(table.header(3)).toHaveText('Клиент');
      await expect(table.output).toContainText('"columnOrder":["id","status","email","customer"');
      await expect(table.output).toContainText('"sort":[]');

      await table.cell(0, 3).click();
      await table.moveActive('up');
      await table.reorderFocused('left');
      await expect(table.output).toContainText('"columnOrder":["id","status","customer","email"');
      expect(await table.focusedCell()).toEqual({ row: -1, col: 2 });
    } else {
      await table.cell(0, 2).click();
      await table.moveActive('up');
      await table.reorderFocused('right');
      await expect(table.output).toContainText('"columnOrder":["id","status","email","customer"');
      expect(await table.focusedCell()).toEqual({ row: -1, col: 3 });
    }

    await table.resetColumns.click();
    await expect(table.output).toContainText('"columnOrder":[]');
    await expect(table.header(2)).toHaveText('Клиент');
  });

  test('a column header keeps its grip, sort mark and menu one gap apart and from its edges and lifts a ghost that repeats it', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'mouse scenario');
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();

    const header = await table.headerHandles(2);
    const spacing = await table.headerSpacing(2);

    expect([spacing.edge, spacing.toResize]).toEqual([spacing.gap, spacing.gap]);
    expect(await table.sortMenuGap(0)).toBe(spacing.gap);

    await table.liftHeader(2);

    expect(await table.ghostHandles()).toEqual(header);

    await table.release();
  });

  test('a carried column header shows only its own grip, not the grip of the column under it', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'mouse scenario');
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();

    await table.liftHeader(2);
    await table.carryOver(3);

    expect(await table.gripLook(3)).toEqual({ width: 0, opacity: 0 });
    expect((await table.gripLook(2)).opacity).toBe(1);

    await table.release();
  });

  test('a carried tree row shows only its own grip, not the grip of the row under it', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'mouse scenario');
    await playground.open();
    await table.tree.scrollIntoViewIfNeeded();

    await table.liftTreeRow(1);
    await table.carryTreeRowOver(0);

    expect(await table.treeGripLook(0)).toEqual({ width: 0, opacity: 0 });
    expect((await table.treeGripLook(1)).opacity).toBe(1);

    await table.release();
  });

  test('a lifted tree row keeps its grip where it was picked up', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'mouse scenario');
    await playground.open();
    await table.tree.scrollIntoViewIfNeeded();

    const grip = await table.liftTreeRow(1);
    const lifted = await boxOf(table.treeGhostGrip);

    expect(Math.round(lifted.x)).toBe(Math.round(grip.x));
    expect(Math.round(lifted.width)).toBe(Math.round(grip.width));

    await table.release();
  });

  test('the drop line of a carried column stays on a column edge while the table scrolls under a still pointer', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'mouse scenario');
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await expect(table.header(2)).toHaveText('Клиент');

    await table.carryHeaderToEdge(2);

    const drift = await table.dropLineDrift(20);

    await table.releasePointer();

    expect(drift.scrolled).toBeGreaterThan(40);
    expect(drift.farthest).toBeLessThanOrEqual(2);
  });

  test('a tree row carried away and back to its own place stays there', async ({
    playground,
    table,
  }) => {
    await playground.open();
    await table.tree.scrollIntoViewIfNeeded();
    await expect(table.treeRow(0)).toContainText('Продажи');

    await table.dragTreeRowAndReturn(0, 1);

    await expect(table.treeRow(0)).toContainText('Продажи');
    await expect(table.treeRow(1)).toContainText('Разработка');
    await expect(table.output).toContainText('"lastReorder":null');
  });

  test('drags a tree row among its siblings and moves it from the keyboard', async ({
    playground,
    table,
  }) => {
    await playground.open();
    await table.tree.scrollIntoViewIfNeeded();
    await expect(table.treeRow(0)).toContainText('Продажи');
    await expect(table.treeRow(1)).toContainText('Разработка');

    await table.dragTreeRow(1, 0, 'before');
    await expect(table.output).toContainText('"lastReorder":"rnd:1>0:root>root"');
    await expect(table.treeRow(0)).toContainText('Разработка');
    await expect(table.treeRow(1)).toContainText('Продажи');

    await table.treeCell(0, 0).click();
    await table.reorderFocused('down');
    await expect(table.output).toContainText('"lastReorder":"rnd:0>1:root>root"');
    await expect(table.treeRow(1)).toContainText('Разработка');
    expect(await table.focusedCell(TREE_HEAD_ROWS)).toEqual({ row: 1, col: 0 });

    await table.dragTreeRow(1, 0, 'inside');
    await expect(table.output).toContainText('"lastReorder":"rnd:1>2:root>sales"');
    await expect(table.treeRow(3)).toContainText('Разработка');
    await expect(table.treeRow(3)).toHaveAttribute('aria-level', '2');

    await table.reorderFocused('left');
    await expect(table.output).toContainText('"lastReorder":"rnd:2>1:sales>root"');
    await expect(table.treeRow(3)).toContainText('Разработка');
    await expect(table.treeRow(3)).toHaveAttribute('aria-level', '1');
  });

  test('a double-clicked cell lets the mouse select its text and a drag from another cell picks cells again', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'pointer ranges on desktop');
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();

    await table.dragRange({ row: 2, col: 0 }, { row: 3, col: 0 });

    await expect(table.selectedCells()).toHaveCount(2);
    expect(await table.textSelection()).toBe('');

    await table.cell(2, 0).dblclick();
    await table.cell(2, 0).click();

    expect(await table.textSelection()).toBe('');

    await table.selectCellText(2, 0);

    await expect(table.selectedCells()).toHaveCount(0);

    expect((await table.textSelection()).trim()).toBe(
      (await table.cellTexts([{ row: 2, col: 0 }]))[0],
    );

    await expect(table.cell(2, 0)).toHaveCSS('cursor', 'text');

    await table.pressEscape();
    await table.dragRange({ row: 2, col: 0 }, { row: 4, col: 0 });

    await expect(table.selectedCells()).toHaveCount(3);
    expect(await table.textSelection()).toBe('');
  });

  test('selects cell ranges with the mouse and the keyboard, copies them and opens the cell menu', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'pointer ranges on desktop');
    await table.stubClipboard();
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();

    await table.cell(4, 2).click();

    await expect(table.cell(4, 2)).not.toHaveCSS(
      'background-color',
      await table.cellBackground(4, 3),
    );

    await table.cell(3, 2).click({ modifiers: ['Shift'] });
    await table.cell(2, 2).click({ modifiers: ['Shift'] });
    await table.cell(4, 2).click({ modifiers: ['Shift'] });
    await table.cell(5, 2).click({ modifiers: ['Shift'] });

    await expect(table.output).toContainText(
      '"ranges":[{"from":{"row":2,"col":2},"to":{"row":5,"col":2}}]',
    );

    await table.cell(3, 2).click({ modifiers: ['Shift'] });
    await expect(table.cell(3, 2)).not.toHaveAttribute('aria-selected');
    await expect(table.cell(4, 2)).toHaveAttribute('aria-selected', 'true');

    await table.pressEscape();
    await table.dragRange({ row: 1, col: 2 }, { row: 3, col: 3 });

    await expect(table.output).toContainText(
      '"ranges":[{"from":{"row":1,"col":2},"to":{"row":3,"col":3}}]',
    );

    await expect(table.cell(2, 3)).toHaveAttribute('aria-selected', 'true');

    await table.cell(4, 4).click({ modifiers: ['Shift'] });

    await expect(table.output).toContainText(
      '"ranges":[{"from":{"row":1,"col":2},"to":{"row":4,"col":4}}]',
    );

    await expect(table.cell(4, 4)).toBeFocused();
    expect(await table.textSelection()).toBe('');

    await table.selectAll();

    await expect(table.output).toContainText(
      '"ranges":[{"from":{"row":0,"col":0},"to":{"row":9999,"col":10}}]',
    );

    await expect(table.cell(4, 4)).toHaveCSS('background-color', await table.cellBackground(4, 3));
    await expect(table.cell(4, 4)).toHaveCSS('outline-style', 'none');

    await table.cell(2, 4).click({ modifiers: ['ControlOrMeta'] });
    await expect(table.cell(2, 4)).not.toHaveAttribute('aria-selected');
    await expect(table.cell(2, 3)).toHaveAttribute('aria-selected', 'true');
    await expect(table.cell(2, 4)).toBeFocused();

    await table.pressEscape();
    await expect(table.output).toContainText('"ranges":[]');

    await table.output.click();
    await table.cell(5, 3).click({ modifiers: ['Shift'] });

    await expect(table.output).toContainText(
      '"ranges":[{"from":{"row":5,"col":3},"to":{"row":5,"col":3}}]',
    );

    await expect(table.cell(5, 3)).toBeFocused();
    expect(await table.textSelection()).toBe('');

    await table.header(3).focus();
    await table.selectAll();

    await expect(table.output).toContainText(
      '"ranges":[{"from":{"row":0,"col":0},"to":{"row":9999,"col":10}}]',
    );

    await table.pressEscape();

    await table.dragRange({ row: 1, col: 2 }, { row: 2, col: 3 });
    await table.copySelection();

    const block = await table.cellTexts([
      { row: 1, col: 2 },
      { row: 1, col: 3 },
      { row: 2, col: 2 },
      { row: 2, col: 3 },
    ]);

    await expect
      .poll(() => table.copiedTexts())
      .toEqual([`${block[0]}\t${block[1]}\n${block[2]}\t${block[3]}`]);

    await table.dragRange({ row: 4, col: 3 }, { row: 1, col: 3 }, 'ControlOrMeta');

    await expect(table.output).toContainText(
      '"ranges":[{"from":{"row":1,"col":2},"to":{"row":2,"col":2}},{"from":{"row":4,"col":3},"to":{"row":1,"col":3}}]',
    );

    await table.pressEscape();

    await table.cell(2, 2).click({ button: 'right' });
    await expect(table.cellMenu).toBeVisible();
    await expect(table.cellMenuItem('Копировать с заголовками')).toBeVisible();

    await table.cellMenuItem('Открыть заказ 3').click();
    await expect(table.output).toContainText('"lastOpened":3');
    await expect(table.cellMenu).toBeHidden();
    await expect(table.cell(2, 2)).toBeFocused();

    await table.openCellMenuFromKeyboard();
    await expect(table.cellMenuItem('Вырезать')).toBeFocused();

    await table.pressEscape();
    await expect(table.cellMenu).toBeHidden();
    await expect(table.cell(2, 2)).toBeFocused();
  });

  test('clears cells with Delete, cuts them and brings them back with undo and redo', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'keyboard edits on desktop');
    await table.stubClipboard();
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();

    const block = [
      { row: 1, col: 4 },
      { row: 1, col: 5 },
      { row: 2, col: 4 },
      { row: 2, col: 5 },
    ];

    const before = await table.cellTexts(block);

    await table.dragRange({ row: 1, col: 4 }, { row: 2, col: 5 });
    await table.clearSelection();
    await expect(table.output).toContainText('"lastEdit":"clear:4"');
    expect(await table.cellTexts(block)).toEqual(['', '', '', '']);

    await table.undo();
    await expect(table.output).toContainText('"lastEdit":"undo:4"');
    expect(await table.cellTexts(block)).toEqual(before);

    await table.redo();
    await expect(table.output).toContainText('"lastEdit":"redo:4"');
    expect(await table.cellTexts(block)).toEqual(['', '', '', '']);

    await table.cell(3, 4).click();

    const cut = await table.cellTexts([{ row: 3, col: 4 }]);

    await table.cutSelection();
    await expect.poll(() => table.copiedTexts()).toEqual(cut);
    await expect(table.output).toContainText('"lastEdit":"cut:1"');

    await table.cell(3, 0).click({ button: 'right' });
    await expect(table.cellMenuItem('Очистить')).toBeDisabled();

    await table.pressEscape();
  });

  test('pastes a block copied elsewhere into the cells and undoes it', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'keyboard paste on desktop');
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();

    const block = [
      { row: 1, col: 4 },
      { row: 1, col: 5 },
      { row: 2, col: 4 },
      { row: 2, col: 5 },
    ];

    const before = await table.cellTexts(block);

    await table.putInClipboard('Самара\tЛатвия\r\nТула\tЛитва');
    await table.cell(1, 4).click();
    await table.pasteClipboard();
    await expect(table.output).toContainText('"lastEdit":"paste:4"');
    await expect.poll(() => table.cellTexts(block)).toEqual(['Самара', 'Латвия', 'Тула', 'Литва']);

    await expect(table.output).toContainText(
      '"ranges":[{"from":{"row":1,"col":4},"to":{"row":2,"col":5}}]',
    );

    await table.undo();
    await expect.poll(() => table.cellTexts(block)).toEqual(before);
  });

  test('edits cells in place, checks the column rules and undoes an edit', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'keyboard editing on desktop');
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();

    await table.cell(1, 4).click();
    await table.pressEnter();
    await expect(table.editorField()).toBeFocused();

    await table.editorField().fill('Самара');
    await table.pressEnter();
    await expect(table.output).toContainText('"lastEdit":"edit:1"');
    await expect(table.cell(1, 4)).toHaveText('Самара');
    expect(await table.focusedCell()).toEqual({ row: 2, col: 4 });

    await table.typeText('Tula');
    await expect(table.editorField()).toHaveValue('Tula');

    await table.pressTab();
    await expect(table.cell(2, 4)).toHaveText('Tula');
    expect(await table.focusedCell()).toEqual({ row: 2, col: 5 });

    await table.moveActive('right');
    await table.editActiveCell();
    await table.editorField().fill('-5');
    await table.pressEnter();
    await expect(table.editorError()).toHaveText('Введите число не меньше 0');
    await expect(table.editorField()).toHaveAttribute('aria-invalid', 'true');

    await table.editorField().fill('250');
    await table.pressEnter();
    await expect(table.editorError()).toHaveCount(0);
    await expect(table.cell(2, 6)).toHaveText('250');

    await table.moveActive('right');
    await table.editActiveCell();
    await table.editorField().fill('15.03.2026');
    await table.pressEnter();
    await expect(table.cell(3, 7)).toHaveText('15 мар. 2026 г.');

    for (const direction of ['right', 'right', 'right'] as const) {
      await table.moveActive(direction);
    }

    expect(await table.focusedCell()).toEqual({ row: 4, col: 10 });

    const [vip = ''] = await table.cellTexts([{ row: 4, col: 10 }]);

    await table.pressEnter();
    await expect(table.cell(4, 10)).not.toHaveText(vip);

    await table.undo();
    await expect(table.cell(4, 10)).toHaveText(vip);

    await table.scrollTo({ left: 0 });
    await table.cell(6, 2).dblclick();
    await table.editorField().fill('');
    await table.pressEscape();
    await expect(table.editorField()).toHaveCount(0);
    expect(await table.focusedCell()).toEqual({ row: 6, col: 2 });
  });

  test('edits cells in list editors from a typed helper and the control registry', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'keyboard editing on desktop');
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();

    await table.cell(1, 5).click();
    await table.pressEnter();
    await expect(table.editorOption('Грузия')).toBeVisible();

    await table.editorOption('Грузия').click();
    await expect(table.editor()).toHaveCount(0);
    await expect(table.cell(1, 5)).toHaveText('Грузия');
    await expect(table.output).toContainText('"lastEdit":"edit:1"');
    expect(await table.focusedCell()).toEqual({ row: 1, col: 5 });

    await table.moveActive('down');
    await table.editActiveCell();
    await expect(table.editorOption('Россия')).toBeVisible();

    await table.focusFirstOption();
    await table.pressEnter();
    await expect(table.cell(2, 5)).toHaveText('Россия');
    expect(await table.focusedCell()).toEqual({ row: 2, col: 5 });

    await table.moveActive('down');

    for (const direction of ['right', 'right', 'right'] as const) {
      await table.moveActive(direction);
    }

    await table.editActiveCell();
    await table.editorOption('Нина Белова').click();
    await expect(table.cell(3, 8)).toHaveText('Нина Белова');

    await table.undo();
    await expect(table.cell(3, 8)).not.toHaveText('Нина Белова');
  });

  test('loads a server source by blocks, sorts and searches it on the server', async ({
    playground,
    table,
  }) => {
    await playground.open();
    await table.remoteToggle.click();
    await table.remote.scrollIntoViewIfNeeded();

    await expect(table.remoteCell(0, 0)).toHaveText('1');

    await table.remoteHeader(3).click();
    await table.remoteHeader(3).click();
    await expect(table.remoteCell(0, 3)).toHaveText('100\u00a0099');

    await table.remoteScroll('bottom');
    await expect(table.remoteCell(99_999, 3)).toHaveText('100');
    expect(await table.remoteRequests()).toBeLessThan(12);

    await table.remoteQuick.fill('Казань');
    await table.remoteScroll('top');
    await expect(table.remoteCell(0, 2)).toHaveText('Казань');
    await expect(table.remote.locator('.nui-table__body [aria-busy="true"]')).toHaveCount(0);
  });

  test('groups a server source by a column and loads a group when it opens', async ({
    playground,
    table,
  }) => {
    await playground.open();
    await table.remoteToggle.click();
    await table.remote.scrollIntoViewIfNeeded();
    await expect(table.remoteCell(0, 0)).toHaveText('1');

    await table.remoteGroupBy('По городу');
    await expect(table.remoteGrid).toHaveAttribute('role', 'treegrid');
    await expect(table.remoteGrid).toHaveAttribute('aria-rowcount', '9');
    await expect(table.remoteGroupLabel(0)).toHaveText(/^Алматы/);
    await expect(table.remoteRow(0)).toHaveAttribute('aria-expanded', 'false');
    await expect(table.remoteCell(0, 3)).not.toHaveText('');

    const before = await table.remoteRequests();

    await table.remoteGroupLabel(0).click();
    await expect(table.remoteRow(0)).toHaveAttribute('aria-expanded', 'true');
    await expect(table.remoteRow(1)).toHaveAttribute('aria-level', '2');
    await expect(table.remoteCell(1, 2)).toHaveText('Алматы');
    expect(await table.remoteRequests()).toBe(before + 1);

    await table.remoteGroupLabel(0).click();
    await expect(table.remoteGrid).toHaveAttribute('aria-rowcount', '9');
    await expect(table.remoteGroupLabel(1)).toHaveText(/^Белград/);
  });

  test('puts every level of a server grouping into its own column and opens it from the label', async ({
    playground,
    table,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await table.remoteToggle.click();
    await table.remote.scrollIntoViewIfNeeded();
    await table.remoteGroupBy('По городу и клиенту');

    await expect(table.remoteGroupLabel(0)).toHaveText(/^Алматы/);
    expect(await table.remoteGroupLabelColumns(0)).toEqual([2]);
    await expect(table.remoteCell(0, 0)).toHaveText('');
    await expect(table.remoteCell(0, 1)).toHaveText('');
    await expect(table.remoteCell(0, 3)).not.toHaveText('');

    await table.remoteGroupLabel(0).click();

    await expect(table.remoteRow(0)).toHaveAttribute('aria-expanded', 'true');
    await expect(table.remoteRow(1)).toHaveAttribute('aria-level', '2');
    expect(await table.remoteGroupLabelColumns(1)).toEqual([1]);
    await expect(table.remoteCell(1, 2)).toHaveText('');
    expect(await playground.wcagViolations(table.scope)).toEqual([]);

    await playground.setDirection('rtl');

    expect((await boxOf(table.remoteCell(0, 0))).x).toBeGreaterThan(
      (await boxOf(table.remoteCell(0, 1))).x,
    );

    expect(await table.remoteGroupLabelColumns(0)).toEqual([2]);
    expect(await table.remoteGroupLabelColumns(1)).toEqual([1]);
  });

  test('loads the children of a server tree row when it opens', async ({ playground, table }) => {
    await playground.open();
    await table.remoteToggle.click();
    await table.remoteTree.scrollIntoViewIfNeeded();
    await expect(table.remoteTreeRow(0)).toContainText('Продажи');
    await expect(table.remoteTreeGrid).toHaveAttribute('role', 'treegrid');
    await expect(table.remoteTreeRow(0)).toHaveAttribute('aria-expanded', 'false');

    await table.toggleRemoteTreeRow(0);
    await expect(table.remoteTreeRow(0)).toHaveAttribute('aria-expanded', 'true');
    await expect(table.remoteTreeRow(1)).toHaveAttribute('aria-level', '2');
    await expect(table.remoteTreeRow(1)).toContainText('Россия');

    await table.toggleRemoteTreeRow(1);
    await expect(table.remoteTreeRow(2)).toHaveAttribute('aria-level', '3');
    await expect(table.remoteTreeRow(2)).toContainText('Москва');

    await table.toggleRemoteTreeRow(0);
    await expect(table.remoteTreeRow(1)).toHaveAttribute('aria-level', '1');
  });

  test('opens a cell editor with a double tap on a phone and commits it on a tap elsewhere', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(!isMobile, 'double tap on touch screens');
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();

    await table.tapCell(1, 2, 2);
    await expect(table.editorField()).toBeFocused();

    await table.editorField().fill('Иван Петров');
    await table.tapCell(4, 2);
    await expect(table.editorField()).toHaveCount(0);
    await expect(table.cell(1, 2)).toHaveText('Иван Петров');
    await expect(table.output).toContainText('"lastEdit":"edit:1"');
  });

  test('exports the filtered rows as CSV with the shown texts', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'downloads on desktop');
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.quick.fill('Казань');
    await expect(table.output).toContainText('"quick":"Казань"');

    const lines = (await table.exportCsv()).split('\r\n');

    expect(lines[0]).toBe(
      '\uFEFF№;Статус;Клиент;Почта;Город;Страна;Сумма;Создан;Менеджер;Комментарий;VIP',
    );

    expect(lines.length).toBeGreaterThan(100);
    expect(lines.slice(1).every((line) => line.includes('Казань'))).toBe(true);
  });

  test('opens the cell menu with a long press on a phone and copies the cell', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(!isMobile, 'long press on touch screens');
    await table.stubClipboard();
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();

    await table.longPress(1, 2);
    await table.cellMenuItem('Копировать').click();

    await expect
      .poll(() => table.copiedTexts())
      .toEqual(await table.cellTexts([{ row: 1, col: 2 }]));
  });

  test('walks the cells with the keyboard and keeps the active one in view', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'keyboard walk on desktop');
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.cell(0, 1).click();
    expect(await table.focusedCell()).toEqual({ row: 0, col: 1 });

    for (let step = 0; step < 3; step += 1) {
      await table.moveActive('down');
    }

    expect(await table.focusedCell()).toEqual({ row: 3, col: 1 });

    await table.jumpToRowEnd();
    expect(await table.focusedCell()).toEqual({ row: 3, col: 10 });

    await table.jumpToLastCell();
    expect(await table.focusedCell()).toEqual({ row: 10_000, col: 10 });

    await table.moveActive('up');
    expect(await table.focusedCell()).toEqual({ row: 9999, col: 10 });

    const last = await table.cellBox(9999, 10);
    const footer = await table.cellBox(10_000, 10);
    expect(last.y).toBeGreaterThanOrEqual((await table.headerBottom()) - 1);
    expect(last.y + last.height).toBeLessThanOrEqual(footer.y + 1);

    await table.jumpToFirstCell();
    expect(await table.focusedCell()).toEqual({ row: 0, col: 0 });
    expect(await table.scrollTop()).toBe(0);

    await table.moveActive('up');
    expect(await table.focusedCell()).toEqual({ row: -1, col: 0 });

    await table.moveActive('down');
    await table.moveActive('right');

    for (let step = 0; step < 8; step += 1) {
      await table.moveActive('right');
    }

    expect(await table.focusedCell()).toEqual({ row: 0, col: 9 });

    const revealed = await table.cellBox(0, 9);
    expect(revealed.x + revealed.width).toBeLessThanOrEqual((await table.cellBox(0, 10)).x + 1);
  });

  test('sorts from the header by click, Shift+click and the keyboard', async ({
    playground,
    table,
    isMobile,
  }) => {
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.sortBy(0);
    await expect(table.header(0)).toHaveAttribute('aria-sort', 'ascending');
    await expect(table.cell(0, 0)).toHaveText('1');

    await table.sortBy(0);
    await expect(table.header(0)).toHaveAttribute('aria-sort', 'descending');
    await expect(table.cell(0, 0)).toHaveText('10000');

    const descending = await table.numbersIn(0, 8);
    expect(descending).toEqual(descending.toSorted((a, b) => b - a));

    await table.sortBy(1, ['Shift']);
    await expect(table.sortOrder(1)).toHaveText('2');
    await expect(table.sortOrder(0)).toHaveText('1');
    await expect(table.header(1)).not.toHaveAttribute('aria-sort');

    if (isMobile) {
      return;
    }

    await table.cell(0, 2).click();
    await table.moveActive('up');
    await table.pressEnter();
    await expect(table.header(2)).toHaveAttribute('aria-sort', 'ascending');
    await expect(table.header(0)).not.toHaveAttribute('aria-sort');
    await expect(table.sortOrder(1)).toHaveCount(0);
    expect(await table.focusedCell()).toEqual({ row: -1, col: 2 });
  });

  test('mirrors the pinned panes and the arrow keys in RTL', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'direction switch on desktop');
    await playground.open();
    await playground.setDirection('rtl');
    await table.root.scrollIntoViewIfNeeded();
    const start = await table.cellBox(0, 0);
    const end = await table.cellBox(0, 10);
    expect(start.x + start.width).toBeCloseTo(await table.clientRight(), 0);
    expect(end.x).toBeCloseTo(await table.clientLeft(), 0);

    await table.cell(0, 1).click();
    await table.moveActive('left');
    expect(await table.focusedCell()).toEqual({ row: 0, col: 2 });

    await table.openFilter(4);
    await expect(table.filter).toBeVisible();

    const header = await boxOf(table.header(4));
    const popover = await settledBoxOf(table.filter);
    expect(popover.x + popover.width).toBeCloseTo(header.x + header.width, 0);
    expect(popover.y).toBeGreaterThan(header.y + header.height);

    await table.pressEscape();
    await table.openMenu(4);
    await expect(table.menu).toBeVisible();

    await expect.poll(() => menuEndGap(table, 4)).toBeLessThanOrEqual(1);

    await table.pressEscape();
    await expect(table.menu).toBeHidden();

    await playground.setDirection('ltr');
  });

  test('shows the empty state and brings the rows back', async ({ playground, table }) => {
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.emptyToggle.click();
    await expect(table.empty).toContainText('Нет строк для показа');
    await expect(table.grid).toHaveAttribute('aria-rowcount', '3');

    await table.emptyToggle.click();
    await expect(table.empty).toHaveCount(0);
    await expect(table.cell(0, 0)).toHaveText('1');
  });

  test('filters a column by chosen values from the header popover and resets it', async ({
    playground,
    table,
  }) => {
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.openFilter(1);
    await expect(table.filter).toBeVisible();
    await expect(table.filter).toHaveAccessibleName('Фильтр: Статус');
    await expect(table.filterButton(1)).toHaveAttribute('aria-expanded', 'true');
    await expect(table.filterValue('Возврат')).toBeVisible();

    await table.filterValue('Оплачен').check();
    await table.applyFilter();

    await expect(table.filter).toBeHidden();
    await expect(table.grid).toHaveAttribute('aria-rowcount', '2503');
    await expect(table.filterButton(1)).toHaveClass(/nui-table__filter--active/);
    expect(await table.textsIn(1, 5)).toEqual(Array.from({ length: 5 }, () => 'Оплачен'));

    await expect(table.output).toHaveText(
      JSON.stringify({
        sort: [],
        filters: [{ kind: 'set', key: 'status', values: ['Оплачен'] }],
        quick: '',
        groupBy: [],
        pins: {},
        hidden: [],
        widths: {},
        columnOrder: [],
        selected: [],
        lastClick: null,
        lastReorder: null,
        ranges: [],
        lastOpened: null,
        lastEdit: null,
        page: 1,
        pageSize: 25,
      }),
    );

    await table.openFilter(1);
    await expect(table.filterValue('Оплачен')).toBeChecked();

    await table.resetFilter();
    await expect(table.grid).toHaveAttribute('aria-rowcount', '10003');
    await expect(table.filterButton(1)).toHaveCount(0);
  });

  test('finds a value of a long column by search and hides only the unchecked one', async ({
    playground,
    table,
  }) => {
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.openFilter(3);

    await expect(table.filter).toHaveAccessibleName('Фильтр: Почта');
    await expect(table.filterSearch).toBeFocused();
    await expect(table.filterValues).toHaveCount(100);

    await expect(table.filterNote).toHaveText(
      'Показаны только первые значения. Остальные найдёт поиск.',
    );

    await table.filterAll.check();
    await table.filterSearch.fill('zzz');

    await expect(table.filterNote).toHaveText('Совпадений нет');
    await expect(table.filterAll).toHaveCount(0);

    await table.filterSearch.fill('CLIENT9999');

    await expect(table.filterValues).toHaveCount(1);
    await expect(table.filterValue('client9999@example.com')).toBeChecked();
    expect(await playground.wcagViolations(table.scope)).toEqual([]);

    await table.filterValue('client9999@example.com').uncheck();
    await table.applyFilter();

    await expect(table.filter).toBeHidden();
    await expect(table.grid).toHaveAttribute('aria-rowcount', '10002');

    await expect(table.output).toContainText(
      JSON.stringify([
        { kind: 'set', key: 'email', values: ['client9999@example.com'], exclude: true },
      ]),
    );

    await table.openFilter(3);

    await expect(table.filterValues).toHaveCount(100);
    await expect(table.filterAll).toHaveJSProperty('indeterminate', true);

    await table.filterSearch.fill('client9999');

    await expect(table.filterValue('client9999@example.com')).not.toBeChecked();

    await table.resetFilter();

    await expect(table.grid).toHaveAttribute('aria-rowcount', '10003');
  });

  test('narrows the rows with the quick filter and a number range and clears both', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'range typing on desktop');
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.quick.fill('Казань');
    await expect(table.grid).toHaveAttribute('aria-rowcount', '1431');

    await table.openFilter(6);
    await table.filterField('От').fill('1000');
    await table.filterField('До').fill('20000');
    await table.applyFilter();

    await expect
      .poll(async () => Number(await table.grid.getAttribute('aria-rowcount')))
      .toBeLessThan(1431);

    const amounts = await table.numbersIn(6, 5);
    expect(amounts.every((amount) => amount >= 1000 && amount <= 20_000)).toBe(true);
    expect(await table.textsIn(4, 5)).toEqual(Array.from({ length: 5 }, () => 'Казань'));

    await expect(table.output).toHaveText(
      JSON.stringify({
        sort: [],
        filters: [{ kind: 'number', key: 'amount', min: 1000, max: 20_000 }],
        quick: 'Казань',
        groupBy: [],
        pins: {},
        hidden: [],
        widths: {},
        columnOrder: [],
        selected: [],
        lastClick: null,
        lastReorder: null,
        ranges: [],
        lastOpened: null,
        lastEdit: null,
        page: 1,
        pageSize: 25,
      }),
    );

    await table.clearFilters.click();
    await expect(table.grid).toHaveAttribute('aria-rowcount', '10003');
    await expect(table.quick).toHaveValue('');
  });

  test('opens the column menu and a filter from the header with the keyboard', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'keyboard entry on desktop');
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.cell(0, 2).click();
    await table.moveActive('up');
    await table.openFocusedHeaderMenu();
    await expect(table.menu).toBeVisible();
    await expect(table.menu).toHaveAccessibleName('Меню колонки «Клиент»');
    await expect(table.menuItem('Сортировать по возрастанию')).toBeFocused();

    await table.pressEscape();
    await expect(table.menu).toBeHidden();
    expect(await table.focusedCell()).toEqual({ row: -1, col: 2 });

    await table.openFocusedHeaderMenu();
    await table.moveActive('down');
    await table.moveActive('down');
    await expect(table.menuItem('Фильтр…')).toBeFocused();

    await table.pressEnter();
    await expect(table.menu).toBeHidden();
    await expect(table.filter).toBeVisible();
    await expect(table.filter).toHaveAccessibleName('Фильтр: Клиент');
    await expect(table.filter.locator(':focus')).toHaveCount(1);

    await table.filterField('Значение').fill('Анна');
    await table.pressEnter();
    await expect(table.grid).toHaveAttribute('aria-rowcount', '1253');
    await expect(table.filter).toBeHidden();
    expect(await table.focusedCell()).toEqual({ row: -1, col: 2 });
    await expect(table.root.getByRole('status')).toHaveText('Показано 1 250 строк');

    await table.openFilter(4);
    await expect(table.filter).toBeVisible();

    await table.pressEscape();
    await expect(table.filter).toBeHidden();
    await expect.poll(() => table.focusedCell()).toEqual({ row: -1, col: 4 });

    await table.moveActive('left');
    expect(await table.focusedCell()).toEqual({ row: -1, col: 3 });
  });

  test('pins, hides and brings back columns from the header menu', async ({
    playground,
    table,
    isMobile,
  }) => {
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.scrollTo({ left: 200 });
    await table.openMenu(4);

    await expect(table.menu).toBeVisible();
    await expect(table.menuButton(4)).toHaveAttribute('aria-expanded', 'true');

    await table.menuItem('В начале').click();

    await expect(table.menu).toBeHidden();
    await expect(table.header(1)).toContainText('Город');
    await expect(table.header(2)).toContainText('Статус');
    await expect(table.header(3)).toContainText('Клиент');
    await expect(table.output).toContainText('"pins":{"city":"start"}');
    await expect(table.root.getByRole('status')).toHaveText('Колонка «Город» закреплена в начале');
    expect(await table.headerPane(1)).toBe(isMobile ? 'centre' : 'start');

    if (!isMobile) {
      const pinned = await table.cellBox(0, 1);
      await table.scrollTo({ left: 400 });
      await expect.poll(async () => (await table.cellBox(0, 1)).x).toBeCloseTo(pinned.x, 0);

      await table.scrollTo({ left: 0 });
    }

    await table.openMenu(4);
    await table.menuItem('Скрыть колонку').click();
    await expect(table.output).toContainText('"hidden":["email"]');
    await expect(table.header(4)).toContainText('Страна');

    await table.openMenu(2);
    await table.menuItem('Колонки').click();
    await expect(table.menuItem('Почта')).toHaveAttribute('aria-checked', 'false');
    await expect(table.menuItem('№')).toHaveAttribute('aria-disabled', 'true');

    await table.menuItem('Почта').click();

    await expect(table.header(4)).toContainText('Почта');
    await expect(table.menuItem('Почта')).toHaveAttribute('aria-checked', 'true');

    await table.resetColumns.click();
    await expect(table.menu).toBeHidden();
    await expect(table.output).toContainText('"pins":{},"hidden":[]');
    await expect(table.header(2)).toContainText('Клиент');
  });

  test('groups rows from the toolbar, expands a group and keeps totals in the footer', async ({
    playground,
    table,
    isMobile,
  }) => {
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await expect(table.footerCell(0)).toContainText('Итого');
    await expect(table.footerCell(0)).toContainText(/10\D000 строк/);

    await table.scrollTo({ left: 900 });
    await expect(table.footerCell(6)).not.toHaveText('');

    const total = await table.footerCell(6).innerText();
    await table.groupBy('По статусу');

    await expect(table.grid).toHaveAttribute('role', 'treegrid');
    await expect(table.grid).toHaveAttribute('aria-rowcount', '7');
    await expect(table.footerCell(6)).toHaveText(total);
    await expect(table.cell(0, 6)).not.toHaveText('');

    await table.scrollTo({ left: 0 });
    await expect(table.groupLabel(0)).toHaveText(/^Возврат/);
    await expect(table.row(0)).toHaveAttribute('aria-expanded', 'false');
    expect(await table.groupLabelColumns(0)).toEqual([1]);
    expect(await table.coveredGroupLabels()).toEqual([]);
    await expect(table.cell(0, 0)).toHaveText('');

    await table.groupLabel(0).click();

    await expect(table.row(0)).toHaveAttribute('aria-expanded', 'true');
    await expect(table.row(1)).toHaveAttribute('aria-level', '2');
    await expect(table.cell(1, 1)).toHaveText('Возврат');
    await expect(table.output).toContainText('"groupBy":["status"]');

    if (isMobile) {
      return;
    }

    await table.cell(0, 0).click();
    await expect(table.row(0)).toHaveAttribute('aria-expanded', 'true');

    await table.pressEnter();
    await expect(table.row(0)).toHaveAttribute('aria-expanded', 'false');

    await table.jumpToLastCell();
    expect(await table.focusedCell()).toEqual({ row: 4, col: 10 });
    await expect(table.footerCell(10)).toBeFocused();
  });

  test('opens the menu of a narrow column with the mouse and keeps its tools in the header', async ({
    playground,
    table,
  }) => {
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();

    expect(await table.toolsOutside(10)).toEqual([]);

    await table.openMenu(10);
    await expect(table.menu).toBeVisible();

    await table.pressEscape();
    await expect(table.menu).toBeHidden();

    await table.scrollTo({ left: 0 });
    await table.narrowToLeast(1);
    expect(await table.toolsOutside(1)).toEqual([]);

    await table.openMenu(1);
    await expect(table.menu).toBeVisible();
  });

  test('keeps the column of a grouping from being hidden from its menu', async ({
    playground,
    table,
  }) => {
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.groupBy('По статусу');
    await table.openMenu(1);

    await expect(table.menuItem('Скрыть колонку')).toBeDisabled();

    await table.menuItem('Колонки').click();

    await expect(table.menuItem('Статус')).toBeDisabled();
    await expect(table.menuItem('Почта')).toBeEnabled();

    await table.pressEscape();
    await table.pressEscape();
    await expect(table.menu).toBeHidden();

    await table.groupBy('Без группировки');
    await table.openMenu(1);

    await expect(table.menuItem('Скрыть колонку')).toBeEnabled();
  });

  test('shows the count of a group only while it fits the label cell and always names it', async ({
    playground,
    table,
    isMobile,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.groupBy('По статусу');

    await expect(table.cell(0, 1)).toHaveAccessibleName(/^Возврат\s?\(2\D500\)$/);
    expect(await table.shownGroupLabel(0)).toBe('Возврат');

    await table.revealGroupCount(0);

    expect(await table.shownGroupLabel(0)).toBe('Возврат');

    if (isMobile) {
      return;
    }

    await table.dragResizer(1, 60);

    await expect.poll(() => table.shownGroupLabel(0)).toMatch(/^Возврат \(2\D500\)$/);

    await table.dragResizer(1, -120);

    await expect.poll(() => table.shownGroupLabel(0)).toBe('Возврат…');
    await expect(table.cell(0, 1)).toHaveAccessibleName(/^Возврат\s?\(2\D500\)$/);

    const [label, cell] = await Promise.all([boxOf(table.groupLabel(0)), boxOf(table.cell(0, 1))]);

    expect(label.x).toBeGreaterThanOrEqual(cell.x);
    expect(label.x + label.width).toBeLessThanOrEqual(cell.x + cell.width);
  });

  test('draws one line between the last row and the footer and under the last row of a table without one', async ({
    playground,
    table,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();

    const single = await table.headerLine(0);

    await expect.poll(() => table.footerSeam(0)).toBeCloseTo(single, 0);

    await table.scrollToBottom();

    await expect.poll(() => table.footerSeam(0)).toBeCloseTo(single, 0);

    await table.scrollTo({ top: 0 });
    await table.groupBy('По статусу');
    await expect(table.grid).toHaveAttribute('aria-rowcount', '7');

    await expect.poll(() => table.footerSeam(0)).toBeCloseTo(single, 0);

    await table.groupLabel(3).click();
    await expect(table.row(3)).toHaveAttribute('aria-expanded', 'true');

    await table.scrollToBottom();

    await expect.poll(() => table.footerSeam(0)).toBeCloseTo(single, 0);

    await table.tree.scrollIntoViewIfNeeded();

    const row = await table.treeRowLine(0);

    await expect.poll(() => table.treeBottomSeam()).toBeCloseTo(row, 0);
  });

  test('draws one line under the last row of a fixed-height table without a footer at the end of its scroll', async ({
    playground,
    table,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await table.remoteToggle.click();
    await table.remoteTree.scrollIntoViewIfNeeded();
    await expect(table.remoteTreeRow(0)).toContainText('Продажи');

    await table.toggleRemoteTreeRow(0);
    await expect(table.remoteTreeRow(1)).toContainText('Россия');

    await table.toggleRemoteTreeRow(1);
    await expect(table.remoteTreeRow(2)).toContainText('Москва');

    const single = await table.remoteTreeRowLine(0);

    await table.scrollRemoteTreeToBottom();
    await expect(table.remoteTreeRow(6)).toBeInViewport();

    await expect.poll(() => table.remoteTreeBottomSeam()).toBeCloseTo(single, 0);
  });

  test('fills an empty table down to its footer', async ({ playground, table }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.emptyToggle.click();
    await expect(table.empty).toContainText('Нет строк для показа');

    await expect.poll(() => table.footerGap()).toBeCloseTo(0, 0);
  });

  test('keeps numbers at the column end in right-to-left like the totals under them', async ({
    playground,
    table,
  }) => {
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.scrollTo({ left: 900 });

    await expect.poll(() => table.textGaps(table.cell(0, 6))).toMatchObject({ right: 0 });
    expect(await table.textGaps(table.footerCell(6))).toMatchObject({ right: 0 });

    await playground.setDirection('rtl');
    await table.scrollTo({ left: -900 });

    await expect.poll(() => table.textGaps(table.cell(0, 6))).toMatchObject({ left: 0 });
    expect(await table.textGaps(table.cell(0, 0))).toMatchObject({ left: 0 });
    expect(await table.textGaps(table.footerCell(6))).toMatchObject({ left: 0 });
  });

  test('expands tree rows and loads a lazy branch when it opens', async ({ playground, table }) => {
    await playground.open();
    await table.tree.scrollIntoViewIfNeeded();
    const viewport = table.tree.locator('.nui-table__grid');
    await expect(table.tree).toHaveClass(/nui-table--auto/);
    await expect(viewport).toHaveAttribute('role', 'treegrid');
    await expect(viewport).toHaveAttribute('aria-rowcount', '4');
    expect((await boxOf(table.treeRow(0))).height).toBeGreaterThan(48);

    await table.toggleTreeRow(0);

    await expect(table.treeRow(0)).toHaveAttribute('aria-expanded', 'true');
    await expect(table.treeCell(0, 1)).not.toBeFocused();
    await expect(table.treeRow(1)).toHaveAttribute('aria-level', '2');
    await expect(table.treeRow(1)).toContainText('Россия');
    await expect(table.treeRow(4)).toContainText('Операции');

    await table.toggleTreeRow(4);

    await expect(table.treeRow(4)).toHaveAttribute('aria-busy', 'true');
    await expect(table.treeRow(5)).toContainText('Поддержка');
    await expect(table.treeRow(4)).not.toHaveAttribute('aria-busy');
    await expect(viewport).toHaveAttribute('aria-rowcount', '8');
  });

  test('pins rows under the header outside sorting and scrolling', async ({
    playground,
    table,
  }) => {
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.pinnedToggle.click();

    await expect(table.grid).toHaveAttribute('aria-rowcount', '10005');
    await expect(table.row(0)).toHaveClass(/nui-table__row--pinned/);
    await expect(table.row(2)).not.toHaveClass(/nui-table__row--pinned/);
    await expect(table.cell(0, 0)).toHaveText('1');
    await expect(table.cell(1, 0)).toHaveText('2');
    await expect(table.cell(2, 0)).toHaveText('1');

    await table.sortBy(0);
    await table.sortBy(0);

    await expect(table.cell(2, 0)).toHaveText('10000');
    await expect(table.cell(0, 0)).toHaveText('1');

    const pinnedBox = await table.cellBox(0, 0);
    await table.scrollTo({ top: 800 });
    await expect(table.row(2)).toHaveCount(0);
    await expect(table.cell(22, 0)).toHaveText('9980');
    expect((await table.cellBox(0, 0)).y).toBeCloseTo(pinnedBox.y, 0);

    await table.sortBy(0);
    await table.pinnedToggle.click();
    await expect(table.grid).toHaveAttribute('aria-rowcount', '10003');
  });

  test('leaves the rows where they are when a header, pinned or totals cell takes focus', async ({
    playground,
    table,
  }) => {
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.pinnedToggle.click();
    await expect(table.row(0)).toHaveClass(/nui-table__row--pinned/);

    await table.scrollTo({ top: 800 });
    await expect(table.cell(22, 0)).toBeVisible();

    for (const target of [table.cell(0, 1), table.header(1), table.footerCell(1)]) {
      await table.focusNatively(target);
      await expect(target).toBeFocused();
      expect(await table.scrollTop()).toBe(800);
    }
  });

  test('pages the rows from the footer and keeps filters and the page size in step', async ({
    playground,
    table,
  }) => {
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await expect(table.pagination).toBeHidden();

    await table.pagesToggle.click();

    await expect(table.pagination).toBeVisible();
    await expect(table.grid).toHaveAttribute('aria-rowcount', '28');
    await expect(table.cell(0, 0)).toHaveText('1');

    await table.nextPageButton.click();

    await expect(table.cell(0, 0)).toHaveText('26');
    await expect(table.output).toContainText('"page":2');

    await table.quick.fill('client10000');

    await expect(table.grid).toHaveAttribute('aria-rowcount', '4');
    await expect(table.output).toContainText('"page":1');

    await table.clearFilters.click();
    await expect(table.grid).toHaveAttribute('aria-rowcount', '28');

    await table.pageSizeTrigger.click();
    await table.pageSizeOption('50').click();

    await expect(table.grid).toHaveAttribute('aria-rowcount', '53');
    await expect(table.output).toContainText('"pageSize":50');

    await table.pagesToggle.click();
    await expect(table.pagination).toBeHidden();
    await expect(table.grid).toHaveAttribute('aria-rowcount', '10003');
  });

  test('selects tree rows with checkboxes, Space and the header, reports clicks and shows skeletons', async ({
    playground,
    table,
    isMobile,
  }) => {
    await playground.open();
    await table.tree.scrollIntoViewIfNeeded();
    const viewport = table.tree.locator('.nui-table__grid');
    await expect(viewport).toHaveAttribute('aria-multiselectable', 'true');
    await expect(table.treeCaption).toHaveText('Структура компании');
    await expect(viewport).toHaveAccessibleName('Структура компании');
    await expect(table.treeRow(1)).toHaveClass(/nui-table__row--odd/);

    await table.treeCheckbox(0).check();

    await expect(table.treeRow(0)).toHaveAttribute('aria-selected', 'true');
    await expect(table.treeRow(1)).toHaveAttribute('aria-selected', 'false');
    await expect(table.output).toContainText('"selected":["sales"]');
    await expect(table.treeSelectAll).toHaveJSProperty('indeterminate', true);

    await table.treeSelectAll.click();

    await expect(table.output).toContainText('"selected":["sales","rnd","ops"]');
    await expect(table.treeSelectAll).toBeChecked();

    await table.toggleTreeRow(0);
    await expect(table.treeRow(1)).toContainText('Россия');
    await expect(table.treeSelectAll).toHaveJSProperty('indeterminate', true);

    await table.treeCell(1, 2).click();
    await expect(table.output).toContainText('"lastClick":"sales-ru"');
    await expect(table.output).toContainText('"selected":["sales","rnd","ops"]');

    if (!isMobile) {
      await table.toggleFocusedSelection();
      await expect(table.output).toContainText('"selected":["sales","rnd","ops","sales-ru"]');
      await expect(table.treeRow(1)).toHaveAttribute('aria-selected', 'true');
    }

    await table.loadingToggle.click();

    await expect(viewport).toHaveAttribute('aria-busy', 'true');
    await expect(table.treeSkeletons).toHaveCount(5);
    await expect(table.treeSelectAll).toBeDisabled();

    await table.loadingToggle.click();
    await expect(table.treeSkeletons).toHaveCount(0);
    await expect(table.treeRow(0)).toHaveAttribute('aria-selected', 'true');
  });

  test('data table has no automatically detectable WCAG AA violations', async ({
    playground,
    table,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();

    for (const theme of ['light', 'dark'] as const) {
      await playground.setTheme(theme);
      expect(await playground.wcagViolations(table.scope)).toEqual([]);
    }
  });

  test('column menu has no automatically detectable WCAG AA violations', async ({
    playground,
    table,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();

    for (const theme of ['light', 'dark'] as const) {
      await playground.setTheme(theme);
      await table.openMenu(10);
      await table.menuItem('Колонки').click();
      await expect(table.menuItem('Почта')).toBeVisible();
      expect(await playground.wcagViolations(table.scope)).toEqual([]);

      await table.pressEscape();
      await table.pressEscape();
      await expect(table.menu).toBeHidden();
    }
  });

  test('cell menu has no automatically detectable WCAG AA violations', async ({
    playground,
    table,
    isMobile,
  }) => {
    test.skip(isMobile, 'the cell menu opens by the pointer on desktop');
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.dragRange({ row: 1, col: 1 }, { row: 2, col: 2 });
    await table.cell(1, 1).click({ button: 'right' });
    await expect(table.cellMenu).toBeVisible();
    expect(await playground.wcagViolations(table.scope)).toEqual([]);
  });

  test('filter popover has no automatically detectable WCAG AA violations', async ({
    playground,
    table,
  }) => {
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await table.root.scrollIntoViewIfNeeded();
    await table.openFilter(1);
    await expect(table.filterValue('Оплачен')).toBeVisible();

    for (const theme of ['light', 'dark'] as const) {
      await playground.setTheme(theme);
      expect(await playground.wcagViolations(table.scope)).toEqual([]);
    }
  });
});

for (const ratio of PIXEL_RATIOS) {
  test.describe(`table header at a pixel ratio of ${ratio}`, () => {
    test.use({ deviceScaleFactor: ratio });

    test('keeps scrolled rows from showing between the cells of its header and footer', async ({
      playground,
      table,
      isMobile,
    }) => {
      test.skip(isMobile, 'pixel ratios of a desktop display');
      await playground.emulate({ reducedMotion: 'reduce' });
      await playground.open();
      await table.root.scrollIntoViewIfNeeded();
      await expect(table.cell(0, 1)).toBeVisible();

      for (const scroll of SEAM_SCROLLS) {
        const at = `at a scroll of ${JSON.stringify(scroll)}`;

        expect(await table.headerLeak(scroll), `the header ${at}`).toBe(0);
        expect(await table.footerLeak(scroll), `the footer ${at}`).toBe(0);
      }
    });

    test('keeps scrolled rows from showing between the cells of its header and footer when it reads right to left', async ({
      playground,
      table,
      isMobile,
    }) => {
      test.skip(isMobile, 'pixel ratios of a desktop display');
      await playground.emulate({ reducedMotion: 'reduce' });
      await playground.open();
      await playground.setDirection('rtl');
      await table.root.scrollIntoViewIfNeeded();
      await expect(table.cell(0, 1)).toBeVisible();

      for (const scroll of SEAM_SCROLLS_RTL) {
        const at = `at a scroll of ${JSON.stringify(scroll)}`;

        expect(await table.headerLeak(scroll), `the header ${at}`).toBe(0);
        expect(await table.footerLeak(scroll), `the footer ${at}`).toBe(0);
      }
    });
  });
}
