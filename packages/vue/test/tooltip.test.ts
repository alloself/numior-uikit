import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import TooltipDirectiveSsrScene from './fixtures/ssr/TooltipDirectiveScene.vue';
import { TooltipDirectiveDriver, TooltipTargetsDriver, TooltipDriver } from './drivers/tooltip';
import { hydrated } from './support/ssr';

describe('NuiTooltip', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('describes the trigger with a manual popover and opens after the hover delay', async () => {
    const tooltip = TooltipDriver.mount({ props: { id: 'hint', openDelay: 300, closeDelay: 100 } });
    expect(tooltip.trigger.attributes('aria-describedby')).toBe('hint');
    expect(tooltip.content.attributes('role')).toBe('tooltip');
    expect(tooltip.content.attributes('popover')).toBe('manual');

    await tooltip.hover();
    await tooltip.advance(299);
    expect(tooltip.modelOpen).toBe(false);

    await tooltip.advance(1);
    expect(tooltip.modelOpen).toBe(true);
    expect(tooltip.popoverCalls.show).toBe(1);

    await tooltip.leave();
    await tooltip.hoverContent();
    await tooltip.advance(200);
    expect(tooltip.modelOpen).toBe(true);

    await tooltip.leave();
    await tooltip.advance(100);
    expect(tooltip.modelOpen).toBe(false);

    tooltip.unmount();
  });

  it('opens on keyboard focus immediately, closes on Escape and blur, and ignores touch and presses', async () => {
    const tooltip = TooltipDriver.mount();
    await tooltip.focus();
    expect(tooltip.modelOpen).toBe(true);

    await tooltip.pressEscape();
    expect(tooltip.modelOpen).toBe(false);

    await tooltip.focus();
    await tooltip.blur();
    expect(tooltip.modelOpen).toBe(false);

    await tooltip.tap();
    await tooltip.advance(1000);
    expect(tooltip.modelOpen).toBe(false);

    await tooltip.press();
    await tooltip.advance(1000);
    expect(tooltip.modelOpen).toBe(false);

    tooltip.unmount();
  });

  it('closes a hovered tooltip on Escape pressed anywhere on the page', async () => {
    const tooltip = TooltipDriver.mount({ props: { openDelay: 0 } });
    await tooltip.focusOutside();
    await tooltip.hover();
    expect(tooltip.modelOpen).toBe(true);

    await tooltip.pressEscapeOutside();
    expect(tooltip.modelOpen).toBe(false);

    tooltip.unmount();
  });

  it('stays silent while disabled and drops the description from its trigger', async () => {
    const tooltip = TooltipDriver.mount({ props: { disabled: true } });
    expect(tooltip.trigger.attributes('aria-describedby')).toBeUndefined();

    await tooltip.hover();
    await tooltip.advance(400);
    expect(tooltip.modelOpen).toBe(false);

    await tooltip.focus();
    expect(tooltip.modelOpen).toBe(false);
    expect(tooltip.popoverCalls.show).toBe(0);

    tooltip.unmount();
  });

  it('follows an external anchor element without describing it and stops listening once unmounted', async () => {
    const tooltip = TooltipDriver.mount({ anchored: true, props: { openDelay: 300 } });
    expect(tooltip.trigger.attributes('aria-describedby')).toBeUndefined();

    await tooltip.hover();
    await tooltip.advance(300);
    expect(tooltip.modelOpen).toBe(true);

    await tooltip.pressEscape();
    expect(tooltip.modelOpen).toBe(false);

    await tooltip.focus();
    expect(tooltip.modelOpen).toBe(true);

    await tooltip.blur();
    expect(tooltip.modelOpen).toBe(false);

    tooltip.unmount();
    const silent = TooltipDriver.mount({ anchored: true, props: { disabled: true } });
    await silent.focus();
    expect(silent.modelOpen).toBe(false);

    silent.unmount();
  });

  it('serves every target of a container with one tooltip and moves between them at once', async () => {
    const hint = TooltipTargetsDriver.mount();

    await hint.ready();

    await hint.hover('Bold');
    await hint.hover('Bold', null, true);
    await hint.advance(299);
    expect(hint.open).toBe(false);

    await hint.advance(1);
    expect(hint.open).toBe(true);
    expect(hint.text).toBe('Bold');
    expect(hint.keys).toEqual(['Ctrl', 'Shift', 'B']);
    expect(hint.describedBy('Bold')).toBe('hint');

    await hint.hover('Italic', 'Bold');

    expect(hint.open).toBe(true);
    expect(hint.text).toBe('Italic');
    expect(hint.keys).toEqual([]);
    expect(hint.describedBy('Bold')).toBeNull();
    expect(hint.describedBy('Italic')).toBe('hint');

    await hint.hoverGap('Italic');
    await hint.advance(100);

    expect(hint.open).toBe(false);

    hint.unmount();
  });

  it('follows the focus between the targets of a container and closes when it leaves them', async () => {
    const hint = TooltipTargetsDriver.mount();

    await hint.ready();

    await hint.focus('Bold');
    expect(hint.open).toBe(true);
    expect(hint.text).toBe('Bold');

    await hint.focus('Italic', 'Bold');

    expect(hint.open).toBe(true);
    expect(hint.text).toBe('Italic');

    await hint.blur('Italic');

    expect(hint.open).toBe(false);

    hint.unmount();
  });

  it('passes over the targets its filter turns down and closes when the pointer or focus lands on one', async () => {
    const hint = TooltipTargetsDriver.mount();

    await hint.ready();
    await hint.hover('Bold');
    await hint.advance(300);
    await hint.hover('Strike', 'Bold');

    expect(hint.open).toBe(false);
    expect(hint.describedBy('Strike')).toBeNull();

    await hint.hover('Italic', 'Strike');
    await hint.advance(300);

    expect(hint.open).toBe(true);
    expect(hint.text).toBe('Italic');

    await hint.focus('Strike', 'Italic');

    expect(hint.open).toBe(false);

    hint.unmount();
  });
});

describe('vNuiTooltip', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('gives plain text a tooltip that opens after the hover delay and closes on Escape', async () => {
    const tip = TooltipDirectiveDriver.mount({ text: 'Deletes the draft' });

    await tip.ready();

    expect(tip.text).toBe('Deletes the draft');
    expect(tip.content.attributes('role')).toBe('tooltip');
    expect(tip.describedBy).toEqual(['note', tip.content.attributes('id')]);

    await tip.hover();
    await tip.advance(299);
    expect(tip.open).toBe(false);

    await tip.advance(1);
    expect(tip.open).toBe(true);

    await tip.pressEscapeOutside();
    expect(tip.open).toBe(false);

    tip.unmount();
  });

  it('sits right after its element without taking a place in the layout', async () => {
    const tip = TooltipDirectiveDriver.mount({ text: 'Deletes the draft' });

    await tip.ready();

    expect(tip.rowOrder).toEqual(['act', 'nui-tooltip-host', 'next']);

    tip.unmount();
  });

  it('follows a new text and goes quiet without one, keeping the other descriptions', async () => {
    const tip = TooltipDirectiveDriver.mount({ text: 'Deletes the draft' });

    await tip.ready();
    const id = tip.content.attributes('id');

    await tip.set({ text: 'Moves the draft to the bin' });
    expect(tip.text).toBe('Moves the draft to the bin');

    await tip.set({ text: '' });
    expect(tip.describedBy).toEqual(['note']);

    await tip.focus();
    expect(tip.open).toBe(false);

    await tip.set({ text: 'Deletes the draft' });
    expect(tip.describedBy).toEqual(['note', id]);

    tip.unmount();
  });

  it('takes its tooltip away together with the element', async () => {
    const tip = TooltipDirectiveDriver.mount({ text: 'Deletes the draft' });

    await tip.ready();

    await tip.set({ shown: false });

    expect(tip.exists).toBe(false);
    expect(tip.rowOrder).toEqual(['next']);

    tip.unmount();
  });

  it('keeps every item of a keyed list with its own text through moves and removals', async () => {
    const tip = TooltipDirectiveDriver.mount({ items: ['Copy', 'Move', 'Delete'] });

    await tip.ready();

    expect(tip.listTips).toEqual(['Copy', 'Move', 'Delete']);

    await tip.set({ items: ['Delete', 'Copy', 'Move'] });
    expect(tip.listTips).toEqual(['Delete', 'Copy', 'Move']);

    await tip.set({ items: ['Copy'] });
    expect(tip.listTips).toEqual(['Copy']);
    expect(tip.listHosts).toBe(1);

    tip.unmount();
  });

  it('hydrates a bare server element into a described one without mismatches', async () => {
    const page = await hydrated(TooltipDirectiveSsrScene);
    const button = page.root.querySelector('.nui-button');
    const tooltip = page.root.querySelector('.nui-tooltip');

    expect(page.html).not.toContain('nui-tooltip');
    expect(page.warnings).toEqual([]);
    expect(button?.nextElementSibling?.className).toBe('nui-tooltip-host');
    expect(button?.getAttribute('aria-describedby')).toBe(tooltip?.id);
    expect(tooltip?.textContent).toBe('Deletes the draft');

    page.unmount();
  });

  it('gives each element its own tooltip id', async () => {
    const first = TooltipDirectiveDriver.mount({ text: 'Deletes the draft' });
    const second = TooltipDirectiveDriver.mount({ text: 'Deletes the draft' });

    await first.ready();

    expect(first.content.attributes('id')).not.toBe(second.content.attributes('id'));

    first.unmount();
    second.unmount();
  });
});
