import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vite-plus/test';
import {
  createNuiConfig,
  iconPending,
  lazyIcon,
  loadedIcon,
  loadIcon,
  provideIcons,
  useIcons,
  type IconLoader,
} from '../src';
import CircleGlyph from './fixtures/CircleGlyph.vue';
import IconPair from './fixtures/IconPair.vue';
import SquareGlyph from './fixtures/SquareGlyph.vue';
import TriangleGlyph from './fixtures/TriangleGlyph.vue';
import { captureSetup } from './harness/capture';

describe('icon registry', () => {
  it('layers nested registries and resolves aliases', () => {
    const icons = captureSetup(
      () => {
        const registry = useIcons();

        return { check: registry.check, x: registry.x, missing: registry.trash };
      },
      {
        layers: [
          () => provideIcons({ check: SquareGlyph, x: CircleGlyph }),
          () => provideIcons({ check: TriangleGlyph }),
        ],
      },
    ).value;

    expect(icons.check).toBe(TriangleGlyph);
    expect(icons.x).toBe(CircleGlyph);
    expect(icons.missing).toBeUndefined();
  });

  it('accepts app-level configuration through the plugin', () => {
    const icons = captureSetup(() => useIcons(), {
      plugins: [createNuiConfig({ icons: { check: SquareGlyph } })],
    }).value;

    expect(icons.check).toBe(SquareGlyph);
  });

  it('loads a lazy icon once and renders it after resolution', async () => {
    const loads = { count: 0 };

    const Lazy = lazyIcon(() => {
      loads.count += 1;
      return Promise.resolve(SquareGlyph);
    });

    const rendered = mount(IconPair, { props: { icon: Lazy } });
    await vi.waitFor(() => expect(rendered.findAll('svg')).toHaveLength(2));
    expect(loads.count).toBe(1);
  });

  it('shares one load between everyone who asks for the icon', async () => {
    const loader = vi.fn<IconLoader>(() => Promise.resolve(SquareGlyph));
    const Lazy = lazyIcon(loader);

    expect(iconPending(Lazy)).toBe(true);
    expect(loadedIcon(Lazy)).toBeUndefined();

    const glyphs = await Promise.all([loadIcon(Lazy), loadIcon(Lazy)]);
    const rendered = mount(IconPair, { props: { icon: Lazy } });

    await vi.waitFor(() => expect(rendered.findAll('svg')).toHaveLength(2));

    expect(glyphs).toEqual([SquareGlyph, SquareGlyph]);
    expect(loadedIcon(Lazy)).toBe(SquareGlyph);
    expect(iconPending(Lazy)).toBe(false);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('loads again after a failure', async () => {
    const loader = vi
      .fn<IconLoader>(() => Promise.resolve(SquareGlyph))
      .mockRejectedValueOnce(new Error('offline'));

    const Lazy = lazyIcon(loader);

    await expect(loadIcon(Lazy)).rejects.toThrow('offline');
    await expect(loadIcon(Lazy)).resolves.toBe(SquareGlyph);
  });

  it('takes an ordinary component as already loaded', async () => {
    expect(loadedIcon(SquareGlyph)).toBe(SquareGlyph);
    expect(loadedIcon(undefined)).toBeUndefined();
    await expect(loadIcon(SquareGlyph)).resolves.toBe(SquareGlyph);
  });
});
