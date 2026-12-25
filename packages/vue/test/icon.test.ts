import { Moon, Sun } from '@lucide/vue';
import { lazyIcon, type IconSource } from '@numior/primitives';
import { describe, expect, expectTypeOf, it } from 'vite-plus/test';
import { markRaw, type Component } from 'vue';
import { iconAliases, NuiIcon, type NuiButtonProps } from '../src';
import { IconDriver, kitAliases } from './drivers/icon';
import { hydrated } from './support/ssr';

const Custom = markRaw(Sun);
const Other = markRaw(Moon);

const idle = (): void => undefined;

const heldIcon = () => {
  let load: (glyph: Component) => void = idle;

  const loading = new Promise<Component>((resolve) => {
    load = resolve;
  });

  return { icon: markRaw(lazyIcon(() => loading)), load };
};

describe('NuiIcon', () => {
  it('renders the Lucide default for a known alias as decorative markup', async () => {
    const icon = IconDriver.mount({ icon: 'check' });
    await icon.ready();
    expect(icon.decorative).toBe(true);
    expect(icon.glyphClasses).toContain('lucide-check');

    const trash = IconDriver.mount({ icon: 'trash' });
    await trash.ready();
    expect(trash.glyphClasses).toContain('lucide-trash');
  });

  it('takes only a known alias or a component by its type', () => {
    expectTypeOf<'check'>().toExtend<IconSource>();
    expectTypeOf<typeof Sun>().toExtend<IconSource>();
    expectTypeOf<'history'>().not.toExtend<IconSource>();
    expectTypeOf<NuiButtonProps['icon']>().toEqualTypeOf<IconSource | undefined>();
  });

  it('prefers the provided registry and takes a component as is', async () => {
    const fromRegistry = IconDriver.mount({ icon: 'check' }, { icons: { check: Custom } });
    await fromRegistry.ready();
    expect(fromRegistry.glyphClasses).toContain('lucide-sun');

    const fromDefaults = IconDriver.mount({ icon: 'x' }, { icons: { check: Custom } });
    await fromDefaults.ready();
    expect(fromDefaults.glyphClasses).toContain('lucide-x');

    const component = IconDriver.mount({ icon: Custom });
    await component.ready();
    expect(component.glyphClasses).toContain('lucide-sun');
  });

  it('draws the Lucide file of every kit alias', async () => {
    for (const alias of kitAliases()) {
      const icon = IconDriver.mount({ icon: alias });

      await icon.ready();

      expect(icon.glyphClasses).toContain(`lucide-${iconAliases[alias]}`);
    }
  });

  it('fades a glyph in once while it loads and leaves it alone afterwards', async () => {
    const icon = IconDriver.mount({ icon: markRaw(lazyIcon(() => Promise.resolve(Custom))) });

    await icon.ready();

    expect(icon.hasModifier('appearing')).toBe(true);

    await icon.finishAppearing();

    expect(icon.hasModifier('appearing')).toBe(false);
  });

  it('leaves the glyph of the server alone while its own copy loads', async () => {
    const page = await hydrated(NuiIcon, {
      server: { icon: Custom },
      client: { icon: heldIcon().icon },
    });

    expect(page.root.querySelector('.lucide-sun')).not.toBeNull();
    expect(page.root.querySelector('.nui-icon--appearing')).toBeNull();

    page.unmount();
  });

  it('shows a glyph that is already loaded without the fade', async () => {
    const loaded = markRaw(lazyIcon(() => Promise.resolve(Custom)));
    const first = IconDriver.mount({ icon: loaded });

    await first.ready();

    const second = IconDriver.mount({ icon: loaded });

    await second.ready();

    expect(second.hasModifier('appearing')).toBe(false);
  });

  it('keeps the shown glyph until the next one has loaded when it animates the change', async () => {
    const next = heldIcon();
    const icon = IconDriver.mount({ icon: Custom, swap: true });

    await icon.receive({ icon: next.icon });

    expect(icon.drawn).toEqual(['lucide-sun']);

    next.load(Other);
    await icon.settle();

    expect(icon.drawn).toEqual(['lucide-moon']);
  });

  it('moves a shown glyph out while the next one comes in', async () => {
    const icon = IconDriver.mount({ icon: Custom, swap: true }, { moving: true });

    await icon.receive({ icon: Other });

    expect(icon.drawn).toEqual(['lucide-sun', 'lucide-moon']);
  });

  it('draws the next glyph at once while the previous one has not loaded', async () => {
    const icon = IconDriver.mount({ icon: heldIcon().icon, swap: true }, { moving: true });

    await icon.receive({ icon: Custom });
    await icon.receive({ icon: heldIcon().icon });

    expect(icon.drawn).toEqual(['lucide-sun']);
    expect(icon.glyphClasses).not.toContain('nui-icon__glyph--enter-active');
  });

  it('forgets a glyph that loads after the icon has changed again', async () => {
    const late = heldIcon();
    const icon = IconDriver.mount({ icon: Custom, swap: true });

    await icon.receive({ icon: late.icon });
    await icon.receive({ icon: Custom });
    late.load(Other);
    await icon.settle();

    expect(icon.drawn).toEqual(['lucide-sun']);
  });

  it('leaves the glyph alone when the icon turns back before the next one has loaded', async () => {
    const first = heldIcon();
    const next = heldIcon();
    const icon = IconDriver.mount({ icon: first.icon, swap: true });

    first.load(Custom);
    await icon.settle();

    const before = icon.glyphElement;

    await icon.receive({ icon: next.icon });
    await icon.receive({ icon: first.icon });
    next.load(Other);
    await icon.settle();

    expect(icon.glyphElement).toBe(before);
  });

  it('keeps the shown glyph when the next one does not load', async () => {
    const broken = markRaw(lazyIcon(() => Promise.reject(new Error('offline'))));
    const icon = IconDriver.mount({ icon: Custom, swap: true });

    await icon.receive({ icon: broken });
    await icon.settle();

    expect(icon.drawn).toEqual(['lucide-sun']);
  });

  it('fills closed shapes when asked', async () => {
    const icon = IconDriver.mount({ icon: 'check' });

    await icon.ready();

    expect(icon.hasModifier('filled')).toBe(false);

    await icon.receive({ filled: true });

    expect(icon.hasModifier('filled')).toBe(true);
  });

  it('turns and scales its glyph without swapping it', async () => {
    const icon = IconDriver.mount({ icon: 'chevron-right' });

    await icon.ready();

    expect(icon.rotation).toBeUndefined();

    await icon.receive({ transform: { rotate: 90 } });

    expect(icon.rotation).toBe('--_rotate: 90deg;');

    await icon.receive({ transform: { rotate: -90, scale: 1.2 } });

    expect(icon.rotation).toBe('--_rotate: -90deg; --_scale: 1.2;');
    expect(icon.glyphClasses).toContain('lucide-chevron-right');
  });
});
