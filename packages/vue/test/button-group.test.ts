import { describe, expect, it } from 'vite-plus/test';
import { ButtonGroupDriver } from './drivers/button-group';

describe('NuiButtonGroup', () => {
  it('joins its buttons into a labelled toolbar and keeps their own look and clicks', async () => {
    const group = ButtonGroupDriver.mount({ props: { label: 'Clipboard' } });

    expect(group.attribute('role')).toBe('toolbar');
    expect(group.attribute('aria-label')).toBe('Clipboard');
    expect(group.attribute('aria-orientation')).toBe('horizontal');
    expect(group.hasModifier('orientation-horizontal')).toBe(true);
    expect(group.labels).toEqual(['Copy', 'Cut', 'Paste']);

    expect(group.classesOf('Copy')).toEqual(
      expect.arrayContaining([
        'nui-button',
        'nui-button--variant-outline',
        'nui-button-group__item',
      ]),
    );

    await group.click('Paste');
    expect(group.actions).toEqual(['Paste']);

    group.unmount();
  });

  it('is one tab stop whose arrows rove over the enabled buttons and come back to the first', async () => {
    const group = ButtonGroupDriver.mount({ disabled: ['Cut'] });

    expect(group.tabIndexes).toEqual([0, -1, -1]);

    await group.focus('Copy');
    await group.press('ArrowRight');
    expect(group.focusedLabel).toBe('Paste');
    expect(group.tabIndexes).toEqual([-1, -1, 0]);

    await group.press('ArrowRight');
    expect(group.focusedLabel).toBe('Copy');

    await group.press('End');
    expect(group.focusedLabel).toBe('Paste');

    await group.focusOutside();
    expect(group.tabIndexes).toEqual([0, -1, -1]);

    group.unmount();
  });

  it('roves with the vertical arrows in a vertical group', async () => {
    const group = ButtonGroupDriver.mount({ props: { orientation: 'vertical' } });

    expect(group.attribute('aria-orientation')).toBe('vertical');

    await group.focus('Copy');
    await group.press('ArrowDown');
    expect(group.focusedLabel).toBe('Cut');

    await group.press('ArrowUp');
    expect(group.focusedLabel).toBe('Copy');

    group.unmount();
  });
});
