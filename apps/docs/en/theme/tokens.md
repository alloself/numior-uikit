---
description: Every Numior UI theme token with a sample and its value in the light and dark schemes.
---

# Tokens

A Numior UI theme is a set of Tailwind theme keys from `@numior/kit/theme.css`. Here they all are, each with a sample, its name and its value.

To change the theme, set a key again in the `@theme` block of your Tailwind CSS file. The [Custom theme](/en/guide/custom-theme) guide walks through it.

## Surfaces and text

Page and panel backgrounds, three levels of text, and borders. `light-dark()` holds the value for both schemes.

The main and muted text and the borders are steps of the gray scale from `--color-gray`. The border of cards and tables is translucent, so it suits a background of any color. Set your own `--color-gray` in `@theme` and the text and borders take its tint.

<TokenReference section="surfaces" />

## Tones

Each tone has four tokens: a fill, the label on it, a soft fill and the text on the soft fill. The soft fill mixes step 5 of the tone with the background under it: on the page it looks like step 3. The neutral tone also has a middle step, `--color-neutral-muted`, for counts in rows: the share `--neutral-muted-mix` of the neutral over the surface.

The browser computes the label on a fill from the tone color. It is white or dark with a tint of the fill, whichever reads better by APCA.

To use another one, set `--color-primary-foreground` in `@theme` or on your own class.

<TokenReference section="tones" />

## Color scale

Each tone and gray has a scale modeled on Radix: the steps run from the background to the text. The browser computes steps 1–8 and 10–12 from the base color, and step 9 is the base color itself.

Pick a step by its purpose:

| Steps | Purpose                              | Example            |
| ----- | ------------------------------------ | ------------------ |
| 1–2   | background of a page and a block     | `bg-primary-2`     |
| 3–5   | soft fill: at rest, hovered, pressed | `bg-primary-3`     |
| 6–8   | borders: from subtle to strong       | `border-primary-6` |
| 9–10  | solid fill: at rest, hovered         | `bg-primary-9`     |
| 11–12 | text: regular and higher contrast    | `text-primary-11`  |

In the light scheme colored text is darker than the fill. In the dark one, step 11 of a pale fill is darker than step 10. Otherwise the text would be almost white.

Set your own `--color-primary` in `@theme` and its scale follows. The other tones and `--color-gray` work the same way. A step set by hand wins over the computed one.

A block with its own colors on a class needs the `nui-theme--accent` class for that. The [Custom theme](/en/guide/custom-theme#theme-one-part-of-a-page) guide has an example.

Take colored text from step 11. On steps 1–5 of its own tone its contrast is at least 4.5 by WCAG and Lc 60 by APCA. When the formula gives weaker text, the browser changes its lightness, and your own `--color-primary` follows the same rule.

Gray text, `gray-11`, keeps the same thresholds on gray steps 1–5. So does your own `--color-gray` when it is a lightly tinted gray: OKLCH chroma up to 0.05.

<TokenReference section="scale" />

### Alpha steps

Each step has a translucent pair: `--color-primary-a1…a12`, and the same for the other tones and gray. Over white in the light scheme and over the kit surface `#18181b` in the dark one it looks like the solid step. On any other background that background shows through, so alpha steps suit borders and fills on colored layers.

The browser computes an alpha step from the solid step of its scope: `bg-primary-a3`, `border-gray-a6` or `--theme(--color-gray-a6)` in your own CSS. A block with its own color needs the `nui-theme--accent` class for it, as for the solid steps.

In the dark scheme the pair lightens the background, and lightening cannot make a channel darker than the background. An exact pair would be almost opaque. So some steps of saturated kit colors differ from the solid ones, by no more than 20 levels of 255.

<TokenReference section="alphas" />

## States

The focus ring, the opacity of disabled elements, and the hover and press colors.

For the `primary`, `success`, `warning`, `error` and `info` fills hover is step 10 of the scale. Press is one more step the same way: darker in the light scheme, lighter in the dark one. A near-black or near-white color of your own takes both steps toward its label.

The soft fill of these tones takes steps 3, 4 and 5. Outline and ghost buttons take alpha steps 3 and 4.

The `secondary` and `neutral` fills and rows mix in their label color: `--state-hover` and `--state-pressed`.

<TokenReference section="states" />

## Radius

The whole scale is derived from `--radius-base`. Change it and the other steps follow.

<TokenReference section="shape" />

## Spacing and sizes

The spacing scale, plus control heights and paddings for each size.

<TokenReference section="sizes" />

## Type

Font families, sizes, weights, line heights and caption styling.

<TokenReference section="type" />

## Code and charts

Syntax colors for `NuiCode` and the data series of charts.

<TokenReference section="code" />

## Shadows, motion and layers

Shadows, transition durations and the stacking order. Every component transition uses these durations.

<TokenReference section="effects" />
