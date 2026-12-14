import { describe, expect, it } from 'vite-plus/test';
import { BannerDriver } from './drivers/banner';
import BannerUndoAction from './fixtures/BannerUndoAction.vue';

describe('NuiBanner', () => {
  it('renders a soft info banner in the flow with the tone icon, title, description and a polite role', () => {
    const banner = BannerDriver.mount({
      props: { title: 'Heads up', description: 'Something changed' },
    });

    expect(banner.hasModifier('variant-soft')).toBe(true);
    expect(banner.hasModifier('tone-info')).toBe(true);
    expect(banner.hasIcon).toBe(true);
    expect(banner.hasModifier('placement-inline')).toBe(true);
    expect(banner.role).toBe('status');
    expect(banner.titleText).toBe('Heads up');
    expect(banner.bodyText).toBe('Something changed');
    expect(banner.closeButton.exists()).toBe(false);
  });

  it('marks errors as alerts, supports variants, custom icons and hiding the icon', () => {
    const solid = BannerDriver.mount({ props: { tone: 'error', variant: 'solid' } });
    expect(solid.role).toBe('alert');
    expect(solid.hasModifier('variant-solid')).toBe(true);

    const custom = BannerDriver.mount({ props: { tone: 'neutral', icon: 'search' } });
    expect(custom.hasIcon).toBe(true);

    const bare = BannerDriver.mount({ props: { tone: 'success', hideIcon: true } });
    expect(bare.hasIcon).toBe(false);
  });

  it('stretches to the page edge as a banner of the app or a section', () => {
    const edge = BannerDriver.mount({
      props: { placement: 'edge', tone: 'warning', title: 'The plan ends in 3 days' },
    });

    expect(edge.hasModifier('placement-edge')).toBe(true);
    expect(edge.hasModifier('placement-inline')).toBe(false);
    expect(edge.role).toBe('status');
  });

  it('closes through the close button, emits and follows the open model', async () => {
    const banner = BannerDriver.mount({
      props: { title: 'Saved', closable: true, closeLabel: 'Закрыть' },
      slots: { actions: BannerUndoAction },
    });

    expect(banner.actions.text()).toBe('Undo');
    expect(banner.closeButton.attributes('aria-label')).toBe('Закрыть');

    await banner.clickClose();
    expect(banner.emittedClose).toBe(1);
    expect(banner.emittedOpen).toEqual([false]);

    await banner.receiveOpen(false);
    expect(banner.hasModifier('closed')).toBe(true);

    await banner.receiveOpen(true);
    expect(banner.hasModifier('closed')).toBe(false);
  });

  it('names the close button in the configured language unless closeLabel is given', () => {
    const english = BannerDriver.mount({ props: { closable: true } });

    const russian = BannerDriver.mount({
      props: { closable: true },
      config: { locale: 'ru-RU' },
    });

    const labelled = BannerDriver.mount({
      props: { closable: true, closeLabel: 'Скрыть' },
      config: { locale: 'ru-RU' },
    });

    expect(english.closeLabel).toBe('Close');
    expect(russian.closeLabel).toBe('Закрыть');
    expect(labelled.closeLabel).toBe('Скрыть');
  });
});
