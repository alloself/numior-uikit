import { describe, expect, it } from 'vite-plus/test';
import { KitBuild, kitCss } from './drivers/kit-build';

const ROOT = ':root, :host';
const VIOLET = 'oklch(0.5 0.2 300)';
const COMPACT = '.nui-theme--density-compact';
const EVERY_BOX = '*, ::before, ::after';
const BROKEN_VARIABLE = /var\(--\s/;
const LIGHT_SCOPES = ':root, .nui-theme--system, .nui-theme--light';
const DARK_SCOPE = '.nui-theme--dark';
const REGISTERED_STEP = /@property --nui-primary-3 \{\s*syntax: '<color>';\s*inherits: true;/;

describe('@numior/tailwind', () => {
  it('builds the kit in the components layer, so a utility on a component wins', async () => {
    const kit = new KitBuild(
      await kitCss({ classes: ['bg-surface-muted', 'rounded-none', 'w-full'] }),
    );

    expect(kit.layerOrder).toEqual(['properties', 'theme', 'base', 'components', 'utilities']);
    expect(kit.layersOf('.nui-button')).toEqual(['components']);
    expect(kit.layersOf('.nui-dialog')).toEqual(['components']);
    expect(kit.layersOf('.nui-table')).toEqual(['components']);
    expect(kit.layersOf('.bg-surface-muted')).toEqual(['utilities']);

    expect(kit.overrides('.bg-surface-muted', '.nui-button')).toBe(true);
    expect(kit.overrides('.rounded-none', '.nui-button')).toBe(true);
    expect(kit.overrides('.w-full', '.nui-input')).toBe(true);
    expect(kit.overrides('.nui-button', '.w-full')).toBe(false);
  });

  it('puts base keys on the root and computes derived keys where they are used', async () => {
    const kit = new KitBuild(await kitCss());

    expect(kit.valueOf(ROOT, '--color-primary')).toMatch(/^light-dark\(/);
    expect(kit.valueOf(ROOT, '--radius-base')).toBe('0.5rem');
    expect(kit.selectorsDeclaring('--color-primary-soft')).toEqual([]);
    expect(kit.selectorsDeclaring('--radius')).toEqual([]);

    expect(kit.valueOf('.nui-button', '--_tone')).toBe('var(--color-primary)');
    expect(kit.valueOf('.nui-button', 'border-radius')).toBe('var(--radius-base)');

    expect(kit.valueOf('.nui-button', '--_tone-soft')).toContain(
      'var(--color-layer, var(--color-surface))',
    );
  });

  it('rounds a row of a layer by the inner corner of that layer and takes a radius set by hand', async () => {
    const kit = new KitBuild(await kitCss());
    const byHand = new KitBuild(await kitCss({ theme: '@theme { --radius-layer-row: 2px; }' }));

    expect(kit.valueOf('.nui-menu-item', 'border-radius')).toBe(
      'max(0px, calc(var(--radius-base) - 1px - var(--spacing-layout-layer-inset)))',
    );

    expect(byHand.valueOf(ROOT, '--radius-layer-row')).toBe('2px');
    expect(byHand.valueOf('.nui-menu-item', 'border-radius')).toBe('var(--radius-layer-row)');
  });

  it('carries a theme override of the consumer to the root and a derivation to every use', async () => {
    const kit = new KitBuild(
      await kitCss({
        theme: `@theme { --color-primary: ${VIOLET}; } @theme inline { --radius: 1rem; }`,
      }),
    );

    expect(kit.valueOf(ROOT, '--color-primary')).toBe(VIOLET);
    expect(kit.valueOf('.nui-button', 'border-radius')).toBe('1rem');
    expect(kit.layersOf(ROOT)).toEqual(['theme']);
  });

  it('puts a computed colour that the consumer sets by hand on the root, where every read prefers it', async () => {
    const kit = new KitBuild(
      await kitCss({
        classes: ['bg-primary-3'],
        theme: `@theme { --color-primary-foreground: ${VIOLET}; --color-primary-3: ${VIOLET}; }`,
      }),
    );

    expect(kit.valueOf(ROOT, '--color-primary-foreground')).toBe(VIOLET);
    expect(kit.valueOf(ROOT, '--color-primary-3')).toBe(VIOLET);
    expect(kit.valueOf('.bg-primary-3', 'background-color')).toBe('var(--color-primary-3)');

    expect(kit.valueOf('.nui-button', '--_tone-foreground')).toBe(
      'var(--color-primary-foreground)',
    );
  });

  it('computes the label of a tone on the theme scopes and lets a class set its own', async () => {
    const kit = new KitBuild(await kitCss());

    expect(kit.valueOf(LIGHT_SCOPES, '--nui-primary-label')).toMatch(/^color\(\s*from color\(from/);
    expect(kit.valueOf(DARK_SCOPE, '--nui-primary-label')).toMatch(/^color\(\s*from color\(from/);
    expect(kit.selectorsDeclaring('--color-primary-foreground')).toEqual([]);

    expect(kit.valueOf('.nui-button', '--_tone-foreground')).toBe(
      'var(--color-primary-foreground, var(--nui-primary-label))',
    );
  });

  it('declares scopes with base keys only and never through attributes', async () => {
    const css = await kitCss({ classes: ['dark:bg-surface'] });
    const kit = new KitBuild(css);

    expect(kit.valueOf(COMPACT, '--spacing-control-md')).toBe('2rem');
    expect(kit.valueOf(COMPACT, '--spacing-control')).toBeUndefined();
    expect(kit.valueOf('.nui-layer', '--color-layer')).toBe('var(--color-surface-overlay)');
    expect(kit.selectorsDeclaring('--color-primary-soft')).toEqual([]);
    expect(css).not.toMatch(/\[data-/);
    expect(css).not.toMatch(/--([a-z0-9-]+):\s*var\(--\1\)/);
  });

  it('computes the colour scale on the theme scopes and names its steps through utilities', async () => {
    const css = await kitCss({ classes: ['bg-primary-3', 'text-gray-11', 'border-success-9'] });
    const kit = new KitBuild(css);

    expect(kit.valueOf('.bg-primary-3', 'background-color')).toBe(
      'var(--color-primary-3, var(--nui-primary-3))',
    );

    expect(kit.valueOf('.text-gray-11', 'color')).toBe('var(--color-gray-11, var(--nui-gray-11))');

    expect(kit.valueOf('.border-success-9', 'border-color')).toBe(
      'var(--color-success-9, var(--color-success))',
    );

    expect(kit.layersOf(LIGHT_SCOPES)).toEqual(['theme']);
    expect(kit.valueOf(LIGHT_SCOPES, '--nui-primary-3')).toMatch(/^color-mix\(in oklab, white/);
    expect(kit.valueOf(DARK_SCOPE, '--nui-primary-3')).toContain('black');
    expect(kit.selectorsDeclaring('--color-primary-3')).toEqual([]);
    expect(css).toMatch(REGISTERED_STEP);
    expect(css).not.toContain('@property --nui-primary-data');
  });

  it('paints every scrollbar with the strong border colour over a transparent track', async () => {
    const kit = new KitBuild(await kitCss({ classes: ['scrollbar-thumb-primary'] }));

    expect(kit.valueOf(EVERY_BOX, 'scrollbar-color')).toBe(
      'var(--color-border-strong) transparent',
    );

    expect(kit.layersOf(EVERY_BOX)).toEqual(['base']);
    expect(kit.overrides('.scrollbar-thumb-primary', EVERY_BOX)).toBe(true);
  });

  it('follows the nearest scheme scope in the dark variant', async () => {
    const kit = new KitBuild(await kitCss({ classes: ['dark:bg-surface'] }));

    expect(kit.layersOf('.dark\\:bg-surface:where(.nui-theme--dark)')).toEqual(['utilities']);

    expect(
      kit.valueOf(
        '.dark\\:bg-surface:not(:where(:root, .nui-theme--light, .nui-theme--dark, .nui-theme--system))',
        'background-color',
      ),
    ).toBe('var(--color-surface)');
  });

  it('keeps the name of every variable in the arbitrary values of the kit', async () => {
    const css = await kitCss();

    expect(css.split('\n').filter((line) => BROKEN_VARIABLE.test(line))).toEqual([]);
  });

  it('names the outline style in every rule that draws an outline', async () => {
    const kit = new KitBuild(await kitCss());

    expect(kit.selectorsEndingWith('outline-style', 'var(--tw-outline-style)')).toEqual([]);
  });
});
