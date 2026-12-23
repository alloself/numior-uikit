import { describe, expect, it } from 'vite-plus/test';
import { BreadcrumbsDriver } from './drivers/breadcrumbs';

describe('NuiBreadcrumbs', () => {
  it('renders a labelled trail of links ending in the current page', () => {
    const crumbs = BreadcrumbsDriver.mount();
    expect(crumbs.label).toBe('Breadcrumb');
    expect(crumbs.crumbs).toEqual(['Home', 'Projects', 'Numior', 'Settings', 'Billing']);

    expect(crumbs.hrefs).toEqual([
      '/',
      '/projects',
      '/projects/numior',
      '/projects/numior/settings',
    ]);

    expect(crumbs.currentLabel).toBe('Billing');
    expect(crumbs.separatorCount).toBe(4);
    expect(crumbs.moreButton.exists()).toBe(false);

    crumbs.unmount();
  });

  it('collapses the middle of a long trail into a menu that keeps the hidden links', async () => {
    const crumbs = BreadcrumbsDriver.mount({ maxItems: 3 });
    expect(crumbs.crumbs).toEqual(['Home', 'Billing']);
    expect(crumbs.separatorCount).toBe(2);
    expect(crumbs.moreLabel).toBe('Show path');
    expect(crumbs.moreButton.attributes('aria-haspopup')).toBe('menu');

    await crumbs.openMore();
    expect(crumbs.menuLabels).toEqual(['Projects', 'Numior', 'Settings']);

    expect(crumbs.menuHrefs).toEqual([
      '/projects',
      '/projects/numior',
      '/projects/numior/settings',
    ]);

    crumbs.unmount();
    const wide = BreadcrumbsDriver.mount({ maxItems: 4 });
    expect(wide.crumbs).toEqual(['Home', 'Settings', 'Billing']);

    wide.unmount();
  });

  it('lets the item slot render every crumb with its position', () => {
    const crumbs = BreadcrumbsDriver.mount({ customItems: true, maxItems: 4 });
    expect(crumbs.customCrumbs).toEqual(['0:Home', '3:Settings', '4:Billing*']);
    expect(crumbs.separatorCount).toBe(3);

    crumbs.unmount();
  });

  it('renders visible and collapsed links through a router component', async () => {
    const crumbs = BreadcrumbsDriver.mount({ viaRouter: true, maxItems: 3 });
    expect(crumbs.hrefs).toEqual(['/router/']);

    await crumbs.openMore();

    expect(crumbs.menuHrefs).toEqual([
      '/router/projects',
      '/router/projects/numior',
      '/router/projects/numior/settings',
    ]);

    crumbs.unmount();
  });

  it('keeps the markup free of microdata until it is asked for', () => {
    const crumbs = BreadcrumbsDriver.mount();

    expect(crumbs.listType).toBeUndefined();
    expect(crumbs.markedCount).toBe(0);

    crumbs.unmount();
  });

  it('marks the trail up as a schema.org BreadcrumbList', () => {
    const crumbs = BreadcrumbsDriver.mount({ microdata: true });

    expect(crumbs.listType).toBe('https://schema.org/BreadcrumbList');

    expect(crumbs.trail).toEqual([
      { position: '1', name: 'Home', item: '/' },
      { position: '2', name: 'Projects', item: '/projects' },
      { position: '3', name: 'Numior', item: '/projects/numior' },
      { position: '4', name: 'Settings', item: '/projects/numior/settings' },
      { position: '5', name: 'Billing', item: undefined },
    ]);

    crumbs.unmount();
  });

  it('keeps collapsed crumbs in the marked list without showing them', () => {
    const crumbs = BreadcrumbsDriver.mount({ microdata: true, maxItems: 3, viaRouter: true });

    expect(crumbs.crumbs).toEqual(['Home', 'Billing']);
    expect(crumbs.hiddenTrailNames).toEqual(['Projects', 'Numior', 'Settings']);

    expect(crumbs.trail).toEqual([
      { position: '1', name: 'Home', item: '/router/' },
      { position: '2', name: 'Projects', item: '/router/projects' },
      { position: '3', name: 'Numior', item: '/router/projects/numior' },
      { position: '4', name: 'Settings', item: '/router/projects/numior/settings' },
      { position: '5', name: 'Billing', item: undefined },
    ]);

    crumbs.unmount();
  });

  it('leaves the name and the link of a custom crumb to the item slot', () => {
    const crumbs = BreadcrumbsDriver.mount({ microdata: true, customItems: true });

    expect(crumbs.trail).toEqual([
      { position: '1', name: undefined, item: undefined },
      { position: '2', name: undefined, item: undefined },
      { position: '3', name: undefined, item: undefined },
      { position: '4', name: undefined, item: undefined },
      { position: '5', name: undefined, item: undefined },
    ]);

    crumbs.unmount();
  });

  it('follows the kit settings and lets the prop turn the microdata off', () => {
    const configured = BreadcrumbsDriver.mount({ config: { microdata: true } });

    expect(configured.listType).toBe('https://schema.org/BreadcrumbList');

    configured.unmount();

    const silenced = BreadcrumbsDriver.mount({ microdata: false, config: { microdata: true } });

    expect(silenced.markedCount).toBe(0);

    silenced.unmount();
  });

  it('names the trail and the collapsed part in the configured language unless labelled', () => {
    const russian = BreadcrumbsDriver.mount({ maxItems: 3, config: { locale: 'ru-RU' } });
    expect(russian.label).toBe('Навигационная цепочка');
    expect(russian.moreLabel).toBe('Показать путь');

    russian.unmount();

    const labelled = BreadcrumbsDriver.mount({ label: 'Путь', config: { locale: 'ru-RU' } });
    expect(labelled.label).toBe('Путь');

    labelled.unmount();
  });
});
