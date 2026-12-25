import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vite-plus/test';
import { parseThemeTokens } from '../.vitepress/reference/tokens';
import { TokenSample, TokenSection } from '../.vitepress/theme/theme.types';
import { tokenRowsOf, tokenSectionOf } from '../.vitepress/theme/token-sections';

const THEME = parseThemeTokens(
  readFileSync(
    fileURLToPath(new URL('../../../packages/tokens/src/theme.css', import.meta.url)),
    'utf8',
  ),
);

const STEP_NAME = /-\d+$/;
const ALPHA_NAME = /-a\d+$/;
const ALPHA_STEPS = 72;
const STATE_NAME = /-(?:hover|pressed)$/;

const rowOf = (section: TokenSection, name: string) =>
  tokenRowsOf(THEME, section).find((row) => row.name === name);

const derivationOf = (section: TokenSection, name: string) => rowOf(section, name)?.derivation;

const namesOf = (section: TokenSection): string[] =>
  tokenRowsOf(THEME, section).map((row) => row.name);

const samplesOf = (section: TokenSection): Record<string, TokenSample> =>
  Object.fromEntries(tokenRowsOf(THEME, section).map((row) => [row.name, row.sample]));

describe('token sections', () => {
  it('gives every token of the theme a section of the tokens page', () => {
    expect(THEME.length).toBeGreaterThan(100);
    expect(THEME.filter((token) => tokenSectionOf(token) === undefined)).toEqual([]);
  });

  it('lists a tone as its fill, the text on it, the soft fill and the text on the soft fill', () => {
    expect(namesOf(TokenSection.Tones).slice(0, 5)).toEqual([
      '--color-primary',
      '--color-primary-foreground',
      '--color-primary-soft',
      '--color-primary-soft-foreground',
      '--color-secondary',
    ]);

    expect(namesOf(TokenSection.Tones).at(-1)).toBe('--soft-min-lightness');
  });

  it('gives the colour scale a section of its own and leaves the tones as they were', () => {
    const scale = namesOf(TokenSection.Scale);

    expect(scale).toContain('--color-gray');
    expect(scale).toContain('--color-primary-1');
    expect(scale).toContain('--color-gray-12');
    expect(namesOf(TokenSection.Tones).filter((name) => STEP_NAME.test(name))).toEqual([]);
  });

  it('reads a step of the scale as a colour computed from the base colour of its tone', () => {
    expect(rowOf(TokenSection.Scale, '--color-primary-3')).toMatchObject({
      sample: TokenSample.Color,
      value: 'var(--nui-primary-3)',
      derivation: {
        kind: 'step',
        source: '--color-primary',
      },
      scaleBases: { '--color-primary': rowOf(TokenSection.Tones, '--color-primary')?.value },
    });

    expect(derivationOf(TokenSection.Scale, '--color-primary-9')).toEqual({
      kind: 'alias',
      source: '--color-primary',
    });

    expect(derivationOf(TokenSection.Scale, '--color-gray-11')).toMatchObject({
      kind: 'step',
      source: '--color-gray',
    });

    expect(derivationOf(TokenSection.Scale, '--color-gray')).toBeUndefined();
  });

  it('reads the label of a scale tone as a colour computed from its fill', () => {
    expect(rowOf(TokenSection.Tones, '--color-success-foreground')).toMatchObject({
      sample: TokenSample.Color,
      value: 'var(--nui-success-label)',
      derivation: {
        kind: 'label',
        source: '--color-success',
      },
      scaleBases: { '--color-success': rowOf(TokenSection.Tones, '--color-success')?.value },
    });

    expect(derivationOf(TokenSection.Tones, '--color-neutral-foreground')).toEqual({
      kind: 'label',
      source: '--color-neutral',
    });
  });

  it('reads the text and the borders as the grey step the theme gives them', () => {
    const { value, dark, derivation, scaleBases } = rowOf(
      TokenSection.Surfaces,
      '--color-foreground',
    ) ?? { scaleBases: {} };

    expect(derivation).toEqual({ kind: 'alias', source: '--color-gray-12' });
    expect(value).toBe('var(--nui-gray-12)');
    expect(dark).toBeUndefined();
    expect(Object.keys(scaleBases)).toEqual(['--color-gray']);

    expect(derivationOf(TokenSection.Surfaces, '--color-border')).toEqual({
      kind: 'alias',
      source: '--color-gray-a6',
    });

    expect(derivationOf(TokenSection.Surfaces, '--color-border-field')).toEqual({
      kind: 'alias',
      source: '--color-gray-7',
    });
  });

  it('gives the alpha steps a section of their own and reads each as the translucent pair of its solid step', () => {
    expect(namesOf(TokenSection.Alphas)).toHaveLength(ALPHA_STEPS);
    expect(namesOf(TokenSection.Scale).filter((name) => ALPHA_NAME.test(name))).toEqual([]);
    expect(namesOf(TokenSection.Tones).filter((name) => ALPHA_NAME.test(name))).toEqual([]);

    expect(rowOf(TokenSection.Alphas, '--color-primary-a3')).toMatchObject({
      sample: TokenSample.Color,
      derivation: {
        kind: 'alpha',
        source: '--color-primary-3',
      },
      scaleBases: { '--color-primary': rowOf(TokenSection.Tones, '--color-primary')?.value },
    });

    expect(derivationOf(TokenSection.Alphas, '--color-gray-a9')).toMatchObject({
      kind: 'alpha',
      source: '--color-gray-9',
    });
  });

  it('keeps code colours out of the surfaces and the field ring with the states', () => {
    expect(namesOf(TokenSection.Surfaces)).not.toContain('--color-surface-code');
    expect(namesOf(TokenSection.Code)).toContain('--color-surface-code');
    expect(namesOf(TokenSection.States)).toContain('--field-ring-width');
    expect(namesOf(TokenSection.Sizes)).toContain('--spacing-field-pad-md');
  });

  it('follows a reference to know that a token is a colour', () => {
    const states = samplesOf(TokenSection.States);

    expect(states['--color-ring']).toBe(TokenSample.Color);
    expect(states['--color-hover']).toBe(TokenSample.Color);
    expect(states['--focus-ring-width']).toBe(TokenSample.None);
    expect(samplesOf(TokenSection.Type)['--color-prose-marker']).toBe(TokenSample.Color);
  });

  it('takes the fallback of a theme hook to know that a token is a colour', () => {
    const soft = rowOf(TokenSection.Tones, '--color-primary-soft-foreground');
    const highlight = rowOf(TokenSection.Code, '--color-syntax-highlight');

    expect(soft?.light).toContain('var(--color-theme-soft-foreground,');
    expect(soft?.sample).toBe(TokenSample.Color);
    expect(soft?.value).toBe('var(--nui-primary-11)');
    expect(highlight?.light).toContain('var(--color-theme-syntax-highlight,');
    expect(highlight?.sample).toBe(TokenSample.Color);
  });

  it('picks the sample of shape, size, shadow and type tokens by their names', () => {
    const type = samplesOf(TokenSection.Type);
    const sizes = samplesOf(TokenSection.Sizes);

    expect(samplesOf(TokenSection.Shape)['--radius-lg']).toBe(TokenSample.Radius);
    expect(samplesOf(TokenSection.Effects)['--shadow-md']).toBe(TokenSample.Shadow);
    expect(sizes['--spacing-control-md']).toBe(TokenSample.Size);
    expect(sizes['--text-control-md']).toBe(TokenSample.FontSize);
    expect(type['--font-mono']).toBe(TokenSample.Font);
    expect(type['--font-weight-bold']).toBe(TokenSample.FontWeight);
    expect(type['--leading-normal']).toBe(TokenSample.None);
  });

  it('reads how a derived colour is made: a share of a token over a surface or a plain reference', () => {
    expect(derivationOf(TokenSection.Tones, '--color-primary-soft')).toEqual({
      kind: 'mix',
      source: '--color-primary-5',
      share: '43',
      over: '--color-surface',
    });

    expect(derivationOf(TokenSection.States, '--color-primary-soft-hover')).toEqual({
      kind: 'mix',
      source: '--color-primary-5',
      share: '72',
      over: '--color-surface',
    });

    expect(derivationOf(TokenSection.States, '--color-primary-soft-pressed')).toEqual({
      kind: 'alias',
      source: '--color-primary-5',
    });

    expect(derivationOf(TokenSection.Tones, '--color-neutral-muted')).toEqual({
      kind: 'mix',
      source: '--color-neutral',
      share: '65',
      over: '--color-surface',
    });

    expect(derivationOf(TokenSection.States, '--color-hover')).toEqual({
      kind: 'mix',
      source: '--color-foreground',
      share: '8',
      over: undefined,
    });

    expect(derivationOf(TokenSection.Code, '--color-syntax-highlight')).toEqual({
      kind: 'mix',
      source: '--color-primary',
      share: '6',
      over: '--color-surface-code',
    });

    expect(derivationOf(TokenSection.Tones, '--color-primary-soft-foreground')).toEqual({
      kind: 'alias',
      source: '--color-primary-11',
    });

    expect(derivationOf(TokenSection.Tones, '--color-primary')).toBeUndefined();
    expect(derivationOf(TokenSection.Shape, '--radius-sm')).toBeUndefined();
  });

  it('puts in words every colour of the theme that is made from another token', () => {
    const rows = Object.values(TokenSection).flatMap((section) => tokenRowsOf(THEME, section));

    const unread = rows.reduce<string[]>((names, row) => {
      const made = row.name.startsWith('--color-') && row.light.includes('var(');

      if (made && row.derivation === undefined) {
        names.push(row.name);
      }

      return names;
    }, []);

    expect(unread).toEqual([]);
  });

  it('reads the hover colour of a scale tone as step ten of its scale and the pressed one as the step past it', () => {
    expect(rowOf(TokenSection.States, '--color-primary-hover')).toMatchObject({
      sample: TokenSample.Color,
      derivation: { kind: 'hover', source: '--color-primary' },
    });

    expect(rowOf(TokenSection.States, '--color-error-pressed')).toMatchObject({
      sample: TokenSample.Color,
      derivation: { kind: 'pressed', source: '--color-error' },
    });
  });

  it('reads the hover colour of a tone outside the scale as a share of its label over the fill', () => {
    expect(derivationOf(TokenSection.States, '--color-neutral-hover')).toEqual({
      kind: 'mix',
      source: '--color-neutral-foreground',
      share: '8',
      over: '--color-neutral',
    });

    expect(namesOf(TokenSection.Tones).filter((name) => STATE_NAME.test(name))).toEqual([]);
  });

  it('carries the line height of a text size in the row of that size', () => {
    expect(rowOf(TokenSection.Type, '--text-xs')?.lineHeight).toMatchObject({
      name: '--text-xs--line-height',
      value: '1.5',
    });

    expect(rowOf(TokenSection.Type, '--text-4xl')?.lineHeight?.value).toBe('1.25');
    expect(namesOf(TokenSection.Type).filter((name) => name.endsWith('--line-height'))).toEqual([]);

    expect(rowOf(TokenSection.Type, '--leading-normal')?.lineHeight).toBeUndefined();
  });

  it('shows a derived token with the base values of the kit, wherever the page is themed', () => {
    expect(rowOf(TokenSection.States, '--color-ring')?.value).toBe(
      rowOf(TokenSection.Tones, '--color-primary')?.value,
    );

    expect(rowOf(TokenSection.Tones, '--color-neutral-soft')?.value).not.toContain('var(--');

    expect(rowOf(TokenSection.Tones, '--color-primary-soft')).toMatchObject({
      value: expect.stringContaining('var(--nui-primary-5) 43%'),
      scaleBases: { '--color-primary': rowOf(TokenSection.Tones, '--color-primary')?.value },
    });

    expect(rowOf(TokenSection.Shape, '--radius-sm')?.value).toBe('calc(0.5rem / 2)');
  });
});
