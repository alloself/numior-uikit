---
description: Every Numior UI theme token with a sample and its value in the light and dark schemes.
---

# Tokens

A Numior UI theme is a set of Tailwind theme keys from `@numior/kit/theme.css`. Here they all are, each with a sample, its name and its value.

To change the theme, set a key again in the `@theme` block of your Tailwind CSS file. The [Custom theme](/en/guide/custom-theme) guide walks through it.

## Surfaces and text

Page and panel backgrounds, three levels of text, and borders. `light-dark()` holds the value for both schemes.

<TokenReference section="surfaces" />

## Tones

Each tone has four tokens: a fill, the text on it, a soft fill and the text on the soft fill. The soft fill is derived from the main one, so you rarely set it yourself. The neutral tone also has a middle step, `--color-neutral-muted`, for counts in rows: the share `--neutral-muted-mix` of the neutral over the surface.

<TokenReference section="tones" />

## Color scale

Each tone and gray has a scale modeled on Radix: the steps run from the background to the text. The browser computes steps 1–8 and 10–12 from the base color, and step 9 is the base color itself.

Set your own `--color-primary` in `@theme` and its scale follows. A block with its own `--color-primary` on a class needs the `nui-theme--accent` class for that. The [Custom theme](/en/guide/custom-theme#theme-one-part-of-a-page) guide has an example.

<TokenReference section="scale" />

## States

The focus ring, the opacity of disabled elements, and the hover and press colors.

For the `primary`, `success`, `warning`, `error` and `info` fills hover is step 10 of the scale. Press is one more step the same way: darker in the light scheme, lighter in the dark one. A near-black or near-white color of your own takes both steps toward its label.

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
