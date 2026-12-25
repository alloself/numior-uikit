import { distance } from '../../packages/tokens/scale/oklab.ts';
import type { Oklab } from '../../packages/tokens/scale/scale.types.ts';
import { expect, test } from './fixtures';
import { labelGap, parseColour } from './helpers/scale';
import { schemeCaseName } from './pages/theme-lab';
import type { Scheme, SchemeCase, SchemeScope } from './pages/theme-lab';

const SCOPES: readonly SchemeScope[] = ['light', 'dark', 'system'];
const ROOTS: readonly (SchemeScope | null)[] = [null, ...SCOPES];
const DEVICES: readonly Scheme[] = ['light', 'dark'];
const OWN_SOFT = 'rgb(1, 2, 3)';
const OWN_HIGHLIGHT = 'rgb(4, 5, 6)';
const SAME_COLOUR = 0.0005;
const THEME_LABEL = 'oklch(0.9 0.1 100)';
const BLOCK_LABEL = 'oklch(0.8 0.1 20)';

const LABEL_THEME = `@theme { --color-primary-foreground: ${THEME_LABEL}; }`;

const LABEL_BLOCKS = `
  .brand { --color-primary: oklch(0.54 0.247 293); }
  .own-label { --color-primary-foreground: ${BLOCK_LABEL}; }`;

const CHAINS: readonly (readonly SchemeScope[])[] = [
  [],
  ...SCOPES.map((scope) => [scope]),
  ...SCOPES.flatMap((outer) => SCOPES.map((inner) => [outer, inner])),
  ['light', 'dark', 'light', 'dark'],
  ['dark', 'light', 'dark', 'light'],
  ['system', 'dark', 'system', 'light'],
];

const CASES: readonly SchemeCase[] = CHAINS.flatMap((scopes) =>
  [null, ...SCOPES].map((own) => ({ scopes, own })),
);

const nearestScheme = (item: SchemeCase, root: SchemeScope | null, device: Scheme): Scheme => {
  const nearest = [item.own, ...item.scopes.toReversed(), root].find((scope) => scope !== null);

  return nearest === undefined || nearest === 'system' ? device : nearest;
};

const accentScopes = (theme: string): string => `
  <div class="${theme}">
    <p class="text-primary-soft-foreground bg-syntax-highlight" aria-label="${theme} theme">x</p>
    <div class="nui-theme--accent-blue">
      <p class="text-primary-soft-foreground bg-syntax-highlight" aria-label="${theme} accent">x</p>
    </div>
  </div>`;

const filled = (label: string): string =>
  `<p class="bg-primary text-primary-foreground" aria-label="${label}">x</p>`;

const LABEL_SCOPES = `
  ${filled('page')}
  <div class="nui-theme--accent-blue">
    ${filled('preset')}
    <div class="nui-theme--dark">${filled('dark in preset')}</div>
  </div>
  <div class="brand nui-theme--accent">
    ${filled('brand')}
    <div class="nui-theme--dark">${filled('dark in brand')}</div>
  </div>
  <div class="brand own-label nui-theme--accent">${filled('own label')}</div>`;

test('the dark variant picks the same scheme as light-dark() in every nesting of scopes', async ({
  themeLab,
}) => {
  const mismatches: string[] = [];

  for (const root of ROOTS) {
    for (const device of DEVICES) {
      await themeLab.openSchemes(CASES, { root, device });

      const expected = new Map(
        CASES.map((item) => [schemeCaseName(item), nearestScheme(item, root, device)]),
      );

      for (const probe of await themeLab.schemeProbes()) {
        const scheme = expected.get(probe.name);
        const agrees = probe.variant === scheme && probe.native === scheme;

        if (agrees) {
          continue;
        }

        mismatches.push(
          `root ${root ?? 'none'}, device ${device}, ${probe.name}: ${probe.variant}`,
        );
      }
    }
  }

  expect(CASES).toHaveLength(64);
  expect(mismatches).toEqual([]);
});

test('an accent inside a theme with its own soft text and highlight takes those of the accent', async ({
  themeLab,
}) => {
  const ownTheme = `.own-theme { --color-theme-soft-foreground: ${OWN_SOFT}; --color-theme-syntax-highlight: ${OWN_HIGHLIGHT}; }`;

  await themeLab.open(`${accentScopes('own-theme')}${accentScopes('kit-theme')}`, {
    css: ownTheme,
  });

  const accentSoft = await themeLab.styleOf('kit-theme accent', 'color');
  const accentHighlight = await themeLab.styleOf('kit-theme accent', 'background-color');

  expect(await themeLab.styleOf('own-theme theme', 'color')).toBe(OWN_SOFT);
  expect(await themeLab.styleOf('own-theme theme', 'background-color')).toBe(OWN_HIGHLIGHT);
  expect(await themeLab.styleOf('own-theme accent', 'color')).toBe(accentSoft);
  expect(await themeLab.styleOf('own-theme accent', 'background-color')).toBe(accentHighlight);
  expect(accentSoft).not.toBe(await themeLab.styleOf('kit-theme theme', 'color'));
});

test('a label the theme sets by hand holds on the page, an accent computes its own and a block may set another one', async ({
  themeLab,
}) => {
  const labelOf = async (name: string): Promise<Oklab> =>
    parseColour(await themeLab.styleOf(name, 'color'));

  const gapOf = async (name: string, scheme: Scheme): Promise<number> =>
    labelGap(
      await labelOf(name),
      parseColour(await themeLab.styleOf(name, 'background-color')),
      scheme,
    );

  await themeLab.open(LABEL_SCOPES, { css: LABEL_BLOCKS, theme: LABEL_THEME });

  expect(distance(await labelOf('page'), parseColour(THEME_LABEL))).toBeLessThan(SAME_COLOUR);
  expect(await gapOf('preset', 'light')).toBeLessThan(SAME_COLOUR);
  expect(await gapOf('dark in preset', 'dark')).toBeLessThan(SAME_COLOUR);
  expect(await gapOf('brand', 'light')).toBeLessThan(SAME_COLOUR);
  expect(await gapOf('dark in brand', 'dark')).toBeLessThan(SAME_COLOUR);
  expect(distance(await labelOf('own label'), parseColour(BLOCK_LABEL))).toBeLessThan(SAME_COLOUR);
});
