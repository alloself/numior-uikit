import { difference } from 'lodash-es';
import { distance } from '../../packages/tokens/scale/oklab.ts';
import {
  BASE_STEP,
  FillState,
  GREY,
  INK_STEP,
  Scheme,
} from '../../packages/tokens/scale/scale.types.ts';
import type { Oklab } from '../../packages/tokens/scale/scale.types.ts';
import { NuiButtonVariant } from '../../packages/vue/src/button/button.types.ts';
import { NuiTone } from '../../packages/vue/src/shared/scale.types.ts';
import { expect, test } from './fixtures';
import {
  alphaGapToModel,
  alphaOfScale,
  alphaPairGap,
  baseOfScale,
  gapToModel,
  labelGap,
  nearerTo,
  parseColour,
  stateGap,
  stepOfScale,
  textContrast,
} from './helpers/scale';
import type { IdleButton, StateScope } from './pages/scale';

const SAME_COLOUR = 0.0005;
const OTHER_COLOUR = 0.02;
const SEEN_STEP = 0.015;
const HOVER_STEP = 10;
const LINE_STEP = 8;
const NEAR_STEP = 0.02;
const SAME_ALPHA_LEVELS = 1.5;
const OTHER_ALPHA = 0.05;
const TEXT_RATIO = 4.5;
const TEXT_CONTRAST = 60;
const SCHEMES: readonly Scheme[] = Object.values(Scheme);
const TONES: readonly NuiTone[] = Object.values(NuiTone);
const LABEL_TONES: readonly NuiTone[] = [NuiTone.Secondary, NuiTone.Neutral];
const SCALE_TONES: readonly NuiTone[] = difference(TONES, LABEL_TONES);
const BARE_VARIANTS: readonly NuiButtonVariant[] = [NuiButtonVariant.Plain, NuiButtonVariant.Link];

const FILLED_VARIANTS: readonly NuiButtonVariant[] = difference(Object.values(NuiButtonVariant), [
  NuiButtonVariant.Solid,
  ...BARE_VARIANTS,
]);

const OWN_SCOPES: readonly StateScope[] = ['light', 'dark', 'accent'];
const EDGE_SCOPES: readonly StateScope[] = ['edge', 'reverse'];
const LABEL_SCOPES: readonly StateScope[] = ['page', 'light', 'dark', 'accent', 'own'];

const TINTED_VARIANTS: readonly NuiButtonVariant[] = [
  NuiButtonVariant.Outline,
  NuiButtonVariant.Ghost,
];

const IDLE_BUTTONS: readonly IdleButton[] = ['disabled', 'link', 'loading'];

const HAND = {
  label: parseColour('oklch(0.96 0.08 100)'),
  step: parseColour('oklch(0.8 0.1 20)'),
  hover: parseColour('oklch(0.4 0.1 300)'),
  successLabel: {
    light: parseColour('oklch(0.9 0.05 200)'),
    dark: parseColour('oklch(0.35 0.1 300)'),
  },
};

const SCOPE_SCHEMES: Readonly<Partial<Record<StateScope, Scheme>>> = {
  light: Scheme.Light,
  dark: Scheme.Dark,
};

test('the browser computes every step of the model in the light and the dark theme', async ({
  playground,
  scale,
}) => {
  await playground.open();
  await playground.setTheme('light');
  expect(gapToModel(await scale.read('page'), 'light')).toBeLessThan(SAME_COLOUR);

  await playground.setTheme('dark');
  expect(gapToModel(await scale.read('page'), 'dark')).toBeLessThan(SAME_COLOUR);
});

test('the system theme takes the scale of the scheme the system asks for', async ({
  playground,
  scale,
}) => {
  await playground.open();
  await playground.setTheme('system');
  await playground.emulate({ colorScheme: 'dark' });
  expect(gapToModel(await scale.read('page'), 'dark')).toBeLessThan(SAME_COLOUR);

  await playground.emulate({ colorScheme: 'light' });
  expect(gapToModel(await scale.read('page'), 'light')).toBeLessThan(SAME_COLOUR);
});

test('a nested scope computes the scale of its own scheme', async ({ playground, scale }) => {
  await playground.open();
  await playground.setTheme('light');
  expect(gapToModel(await scale.read('dark'), 'dark')).toBeLessThan(SAME_COLOUR);
  expect(gapToModel(await scale.read('light'), 'light')).toBeLessThan(SAME_COLOUR);

  await playground.setTheme('dark');
  expect(gapToModel(await scale.read('light'), 'light')).toBeLessThan(SAME_COLOUR);
  expect(gapToModel(await scale.read('dark'), 'dark')).toBeLessThan(SAME_COLOUR);
});

test('an accent recomputes the primary scale from its own colour', async ({
  playground,
  scale,
}) => {
  await playground.open();
  await playground.setTheme('light');
  await playground.setAccent('indigo');

  const page = await scale.read('page');
  const accent = await scale.read('accent');

  expect(distance(baseOfScale(page, 'primary'), baseOfScale(accent, 'primary'))).toBeGreaterThan(
    OTHER_COLOUR,
  );

  expect(gapToModel(accent, 'light')).toBeLessThan(SAME_COLOUR);

  await playground.setAccent('rose');
  expect(gapToModel(await scale.read('page'), 'light')).toBeLessThan(SAME_COLOUR);

  await playground.setTheme('dark');
  expect(gapToModel(await scale.read('accent'), 'dark')).toBeLessThan(SAME_COLOUR);
  expect(gapToModel(await scale.read('page'), 'dark')).toBeLessThan(SAME_COLOUR);
});

test('a class with its own colours computes the scales of all its tones and of grey from them once it carries the accent class', async ({
  playground,
  scale,
}) => {
  await playground.open();
  await playground.setTheme('light');

  const page = await scale.read('page');
  const own = await scale.read('own');

  for (const name of [NuiTone.Primary, NuiTone.Success, GREY]) {
    expect(distance(baseOfScale(page, name), baseOfScale(own, name))).toBeGreaterThan(OTHER_COLOUR);
  }

  expect(gapToModel(own, 'light')).toBeLessThan(SAME_COLOUR);

  await playground.setTheme('dark');
  expect(gapToModel(await scale.read('own'), 'dark')).toBeLessThan(SAME_COLOUR);
});

for (const scheme of SCHEMES) {
  test(`step eleven of every tone and of grey reads on steps one to five, also under an accent and a colour of the page in the ${scheme} theme`, async ({
    playground,
    scale,
  }) => {
    await playground.open();
    await playground.setTheme(scheme);

    const page = textContrast(await scale.read('page'), [...SCALE_TONES, GREY]);
    const accent = textContrast(await scale.read('accent'), [NuiTone.Primary]);
    const own = textContrast(await scale.read('own'), [...SCALE_TONES, GREY]);

    for (const { ratio, contrast } of [page, accent, own]) {
      expect(ratio).toBeGreaterThanOrEqual(TEXT_RATIO);
      expect(contrast).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    }
  });
}

for (const scheme of SCHEMES) {
  test(`every scope computes the label of its own fills in the ${scheme} theme`, async ({
    playground,
    scale,
  }) => {
    await playground.open();
    await playground.setTheme(scheme);

    for (const scope of LABEL_SCOPES) {
      const shown = SCOPE_SCHEMES[scope] ?? scheme;

      for (const tone of TONES) {
        const { fill, label } = await scale.labelOf(scope, tone);

        expect(labelGap(label, fill, shown)).toBeLessThan(SAME_COLOUR);
      }
    }
  });

  test(`a label, a step and a hover colour set by hand on a class win over the computed ones in the ${scheme} theme`, async ({
    playground,
    scale,
    isMobile,
  }) => {
    test.skip(isMobile, 'a touch screen has no hover');
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await playground.setTheme(scheme);

    const steps = await scale.read('hand');
    const alphas = await scale.readAlphas('hand');
    const primary = await scale.statesOf('hand', NuiTone.Primary);
    const success = await scale.labelOf('hand', NuiTone.Success);

    expect(distance(primary.label, HAND.label)).toBeLessThan(SAME_COLOUR);
    expect(distance(primary.hovered, HAND.hover)).toBeLessThan(SAME_COLOUR);

    expect(stateGap(primary.pressed, primary.rest, scheme, FillState.Pressed)).toBeLessThan(
      SAME_COLOUR,
    );

    expect(distance(success.label, HAND.successLabel[scheme])).toBeLessThan(SAME_COLOUR);
    expect(distance(stepOfScale(steps, NuiTone.Primary, 3), HAND.step)).toBeLessThan(SAME_COLOUR);
    expect(alphaGapToModel(steps, alphas, scheme)).toBeLessThan(SAME_ALPHA_LEVELS);
  });
}

test('the browser computes the alpha pair of every step in the light and the dark theme', async ({
  playground,
  scale,
}) => {
  await playground.open();
  await playground.setTheme('light');

  expect(
    alphaGapToModel(await scale.read('page'), await scale.readAlphas('page'), 'light'),
  ).toBeLessThan(SAME_ALPHA_LEVELS);

  await playground.setTheme('dark');

  expect(
    alphaGapToModel(await scale.read('page'), await scale.readAlphas('page'), 'dark'),
  ).toBeLessThan(SAME_ALPHA_LEVELS);
});

test('a nested scope computes the alpha steps of its own scheme', async ({ playground, scale }) => {
  await playground.open();
  await playground.setTheme('light');

  expect(
    alphaGapToModel(await scale.read('dark'), await scale.readAlphas('dark'), 'dark'),
  ).toBeLessThan(SAME_ALPHA_LEVELS);

  await playground.setTheme('dark');

  expect(
    alphaGapToModel(await scale.read('light'), await scale.readAlphas('light'), 'light'),
  ).toBeLessThan(SAME_ALPHA_LEVELS);
});

test('the system theme takes the alpha steps of the scheme the system asks for', async ({
  playground,
  scale,
}) => {
  await playground.open();
  await playground.setTheme('system');
  await playground.emulate({ colorScheme: 'dark' });

  expect(
    alphaGapToModel(await scale.read('page'), await scale.readAlphas('page'), 'dark'),
  ).toBeLessThan(SAME_ALPHA_LEVELS);

  await playground.emulate({ colorScheme: 'light' });

  expect(
    alphaGapToModel(await scale.read('page'), await scale.readAlphas('page'), 'light'),
  ).toBeLessThan(SAME_ALPHA_LEVELS);
});

for (const scheme of SCHEMES) {
  test(`an accent and a class with its own colour take the alpha steps of their own scale in the ${scheme} theme`, async ({
    playground,
    scale,
  }) => {
    await playground.open();
    await playground.setTheme(scheme);

    const page = alphaOfScale(await scale.readAlphas('page'), 'primary', BASE_STEP);
    const accent = await scale.readAlphas('accent');
    const own = await scale.readAlphas('own');

    expect(alphaGapToModel(await scale.read('accent'), accent, scheme)).toBeLessThan(
      SAME_ALPHA_LEVELS,
    );

    expect(alphaGapToModel(await scale.read('own'), own, scheme)).toBeLessThan(SAME_ALPHA_LEVELS);

    expect(Math.abs(alphaOfScale(accent, 'primary', BASE_STEP).green - page.green)).toBeGreaterThan(
      OTHER_ALPHA,
    );

    expect(Math.abs(alphaOfScale(own, 'primary', BASE_STEP).green - page.green)).toBeGreaterThan(
      OTHER_ALPHA,
    );
  });
}

for (const scheme of SCHEMES) {
  test(`a solid button moves away from its label to step ten of its scale under the pointer and to the pressed colour of the model in the ${scheme} theme`, async ({
    playground,
    scale,
    isMobile,
  }) => {
    test.skip(isMobile, 'a touch screen has no hover');
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await playground.setTheme(scheme);

    const steps = await scale.read('page');

    for (const tone of SCALE_TONES) {
      const { rest, label, hovered, pressed } = await scale.statesOf('page', tone);

      expect(distance(hovered, stepOfScale(steps, tone, HOVER_STEP))).toBeLessThan(SAME_COLOUR);
      expect(stateGap(pressed, rest, scheme, FillState.Pressed)).toBeLessThan(SAME_COLOUR);
      expect(nearerTo(label, hovered, rest)).toBeLessThan(-SEEN_STEP);
      expect(distance(pressed, hovered)).toBeGreaterThan(SEEN_STEP);
    }
  });

  test(`a scope computes the states of its own colours for its own scheme in the ${scheme} theme`, async ({
    playground,
    scale,
    isMobile,
  }) => {
    test.skip(isMobile, 'a touch screen has no hover');
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await playground.setTheme(scheme);

    for (const scope of OWN_SCOPES) {
      const shown = SCOPE_SCHEMES[scope] ?? scheme;

      for (const tone of SCALE_TONES) {
        const { rest, hovered, pressed } = await scale.statesOf(scope, tone);

        expect(stateGap(hovered, rest, shown, FillState.Hover)).toBeLessThan(SAME_COLOUR);
        expect(stateGap(pressed, rest, shown, FillState.Pressed)).toBeLessThan(SAME_COLOUR);
      }
    }
  });

  test(`a class with its own primary colour gives its buttons states of that colour and step ten of its own scale under the pointer in the ${scheme} theme`, async ({
    playground,
    scale,
    isMobile,
  }) => {
    test.skip(isMobile, 'a touch screen has no hover');
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await playground.setTheme(scheme);

    const pageStep = stepOfScale(await scale.read('page'), NuiTone.Primary, HOVER_STEP);
    const ownStep = stepOfScale(await scale.read('own'), NuiTone.Primary, HOVER_STEP);
    const { rest, hovered, pressed } = await scale.statesOf('own', NuiTone.Primary);

    expect(distance(hovered, ownStep)).toBeLessThan(SAME_COLOUR);
    expect(stateGap(hovered, rest, scheme, FillState.Hover)).toBeLessThan(SAME_COLOUR);
    expect(stateGap(pressed, rest, scheme, FillState.Pressed)).toBeLessThan(SAME_COLOUR);
    expect(distance(hovered, pageStep)).toBeGreaterThan(OTHER_COLOUR);
    expect(distance(pressed, hovered)).toBeGreaterThan(SEEN_STEP);
  });

  test(`a near-black and a near-white fill without room for the step move towards their label under the pointer and further when pressed in the ${scheme} theme`, async ({
    playground,
    scale,
    isMobile,
  }) => {
    test.skip(isMobile, 'a touch screen has no hover');
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await playground.setTheme(scheme);

    for (const scope of EDGE_SCOPES) {
      const { rest, label, hovered, pressed } = await scale.statesOf(scope, NuiTone.Primary);

      expect(stateGap(hovered, rest, scheme, FillState.Hover)).toBeLessThan(SAME_COLOUR);
      expect(stateGap(pressed, rest, scheme, FillState.Pressed)).toBeLessThan(SAME_COLOUR);
      expect(nearerTo(label, hovered, rest)).toBeGreaterThan(SEEN_STEP);
      expect(nearerTo(label, pressed, hovered)).toBeGreaterThan(SEEN_STEP);
    }
  });

  test(`a secondary and a neutral solid button move towards their label under the pointer and further when pressed in the ${scheme} theme`, async ({
    playground,
    scale,
    isMobile,
  }) => {
    test.skip(isMobile, 'a touch screen has no hover');
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await playground.setTheme(scheme);

    for (const tone of LABEL_TONES) {
      const { rest, label, hovered, pressed } = await scale.statesOf('page', tone);

      expect(nearerTo(label, hovered, rest)).toBeGreaterThan(SEEN_STEP);
      expect(nearerTo(label, pressed, hovered)).toBeGreaterThan(SEEN_STEP);
    }
  });

  for (const tone of TONES) {
    test(`a ${tone} button keeps the states of its variant when it is not solid in the ${scheme} theme`, async ({
      playground,
      scale,
      isMobile,
    }) => {
      test.skip(isMobile, 'a touch screen has no hover');
      await playground.emulate({ reducedMotion: 'reduce' });
      await playground.open();
      await playground.setTheme(scheme);

      const solid = await scale.paintsOfVariant(tone, NuiButtonVariant.Solid);

      for (const variant of FILLED_VARIANTS) {
        const { rest, hovered, pressed } = await scale.paintsOfVariant(tone, variant);

        expect(hovered).not.toBe(rest);
        expect(pressed).not.toBe(hovered);
        expect([solid.hovered, solid.pressed]).not.toContain(hovered);
        expect([solid.hovered, solid.pressed]).not.toContain(pressed);
      }

      for (const variant of BARE_VARIANTS) {
        const { rest, hovered, pressed } = await scale.paintsOfVariant(tone, variant);

        expect(hovered).toBe(rest);
        expect(pressed).toBe(rest);
      }
    });
  }

  test(`a soft button goes through steps three, four and five of its tone and an outline and a ghost one lay the alpha pairs in the ${scheme} theme`, async ({
    playground,
    scale,
    isMobile,
  }) => {
    test.skip(isMobile, 'a touch screen has no hover');
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await playground.setTheme(scheme);

    const steps = await scale.read('page');

    for (const tone of SCALE_TONES) {
      const soft = await scale.paintsOfVariant(tone, NuiButtonVariant.Soft);
      const lines = await scale.linesOfVariant(tone, NuiButtonVariant.Outline);
      const stepOf = (step: 3 | 4 | 5 | 8 | 11): Oklab => stepOfScale(steps, tone, step);

      expect(distance(parseColour(soft.rest), stepOf(3))).toBeLessThan(NEAR_STEP);
      expect(distance(parseColour(soft.hovered), stepOf(4))).toBeLessThan(NEAR_STEP);
      expect(distance(parseColour(soft.pressed), stepOf(5))).toBeLessThan(SAME_COLOUR);
      expect(distance(lines.ink, stepOf(INK_STEP))).toBeLessThan(SAME_COLOUR);
      expect(distance(lines.border, stepOf(LINE_STEP))).toBeLessThan(SAME_COLOUR);

      for (const variant of TINTED_VARIANTS) {
        const { hovered, pressed } = await scale.paintsOfVariant(tone, variant);

        expect(alphaPairGap(hovered, stepOf(3), scheme)).toBeLessThan(SAME_ALPHA_LEVELS);
        expect(alphaPairGap(pressed, stepOf(4), scheme)).toBeLessThan(SAME_ALPHA_LEVELS);
      }
    }
  });

  test(`a disabled button, a disabled link and a loading button keep their fill under the pointer and when pressed in the ${scheme} theme`, async ({
    playground,
    scale,
    isMobile,
  }) => {
    test.skip(isMobile, 'a touch screen has no hover');
    await playground.emulate({ reducedMotion: 'reduce' });
    await playground.open();
    await playground.setTheme(scheme);

    for (const button of IDLE_BUTTONS) {
      const { rest, hovered, pressed } = await scale.paintsOfIdle(button);

      expect(hovered).toBe(rest);
      expect(pressed).toBe(rest);
    }
  });
}
