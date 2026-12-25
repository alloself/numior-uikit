# Theming

How to switch between the light and dark theme and change the accent color, density and
component colors.

<Example name="guide/Scheme" />

The colors, radii, spacing and sizes of components come from Tailwind theme keys:
`--color-primary`, `--radius-md`, `--spacing` and others. A color has a value for the light and
for the dark theme. The `nui-theme--light`, `nui-theme--dark` or `nui-theme--system` class picks
which one applies.

## Setup

The theme comes with the `@numior/kit/tailwind/theme.css` preset; the [Getting
started](/en/guide/getting-started#installation) guide shows how to add it. Import the accent
classes in the same CSS file after the preset, into the `theme` layer:

```css
@import 'tailwindcss';
@import '@numior/kit/tailwind/theme.css';
@import '@numior/kit/accents.css' layer(theme);
```

You need `accents.css` if you change the accent color with a `nui-theme--accent-<name>` class.
A part of the page with its own accent needs it too, for the `nui-theme--accent` class. In the
`theme` layer an accent class overrides the theme keys by import order.

## Theme switcher

To let the user pick the theme, use `useColorScheme`:

```vue
<template>
  <NuiButton variant="ghost" tone="neutral" :aria-label="texts[scheme]" @click="cycle()">
    <NuiIcon :icon="icons[resolved]" />
  </NuiButton>
</template>

<script setup lang="ts">
import { NuiButton, NuiIcon, useColorScheme } from '@numior/kit';

const { scheme, resolved, cycle } = useColorScheme();
const icons = { light: 'sun', dark: 'moon' } as const;
const texts = { light: 'Light theme', dark: 'Dark theme', system: 'System theme' };
</script>
```

`scheme` is the theme the user picked: `light`, `dark` or `system`. `resolved` is the theme on
screen, `light` or `dark`. `cycle()` goes through the themes in turn, `toggle()` switches between
light and dark, and `set(theme)` sets the one you pass.

To keep the choice between visits, pass `colorScheme: { storageKey: 'theme' }` to
`createNuiConfig`. Then `useColorScheme()` in any component controls one theme for the whole app.

To keep the page from flashing the light theme on load, add the `colorSchemeScript('theme')`
script to `<head>`. It puts the class of the saved theme on `<html>` before the first paint.

## Theme one part of a page

The theme class works on any element: `nui-theme--dark` inside a light page makes only that part
dark. In the example at the top of the page, `useColorScheme({ scope })` puts the class on its own
block. The rest of the page stays as it is.

The `dark:` variant of Tailwind classes follows the nearest theme class. A page without a class
and an element with `nui-theme--system` follow the system setting.

## Accent color

A `nui-theme--accent-<name>` class changes the main color of buttons, switches, links and the
focus ring. The names are `indigo`, `blue`, `violet`, `emerald`, `teal`, `rose`, `orange`, `amber`
and `slate`.

The class sets only the `--color-primary` color. The label on a fill, the soft background, focus
and hover inside the element follow it on their own.

Your own accent for a part of the page is the `--color-primary` key on your class with the
`nui-theme--accent` class beside it. The class recomputes the label on a fill and the scale steps
from the colors of the element. The soft background, colored text and colored borders follow the
steps.

The [Custom theme](/en/guide/custom-theme#theme-one-part-of-a-page) guide has an example.

<Example name="guide/Accent" />

## Custom colors

Your own colors, radii and font are keys in a `@theme` block. The
[Custom theme](/en/guide/custom-theme) guide builds one step by step, using the theme of this
site.

## Density

The `nui-theme--density-compact` class makes buttons and inputs shorter and reduces padding and
font size. Without it an `md` button is 2.5rem tall, and 2rem with it.

The `size` prop works with and without the class; with it every size is simply smaller. Put the
class on a table or a sidebar to make only them denser.

<Example name="guide/Density" />

## Scrollbars

The preset paints scrollbars across the page: the thumb takes `--color-border-strong`, the track is
transparent. The color follows the nearest theme class, so a dark part of a light page gets the
thumb of its own scheme.

The `scrollbar-thumb-<color>` class changes the thumb, and together with `scrollbar-track-<color>`
the track too. `scrollbar-track-<color>` alone makes the thumb transparent. `scrollbar-color: auto`
on an element brings the system look back.

In Chrome and Edge a set `scrollbar-color` switches off `::-webkit-scrollbar` rules. If a project
draws scrollbars with them, give that element `scrollbar-color: auto`.

## Tokens

Derived keys are computed from base keys. Set a base key and the derived ones change with it.

You can also set a computed color by hand, in your `@theme` or on a class: `--color-primary-hover`,
`--color-primary-soft`, `--color-primary-3`. In `theme.css` these colors sit in the
`@theme reference` block.

In your own CSS read them through `--theme(--color-primary-hover)` or a class such as
`bg-primary-hover`. A computed color has no variable, so `var()` cannot find it.

Derived sizes from the `@theme inline` block can be overridden only in your own `@theme`; they have
no effect on a class.

| Group           | Keys                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Surfaces        | `--color-surface`, `-muted`, `-elevated`, `-overlay`, `--color-surface-ring`, `--color-backdrop`, `--color-surface-code`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Text            | `--color-foreground` and `--color-muted-foreground` — steps 12 and 11 of the gray scale, `--color-subtle-foreground`, `--color-code-inline`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Borders         | `--color-border` — cards, lists and tables, the background shows through it; `--color-border-field` — fields; `--color-border-strong` — checkboxes, switches and outline buttons. These are steps 6, 7 and 8 of the gray scale, computed from `--color-gray`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Roles           | `primary`, `secondary`, `success`, `warning`, `error`, `info`, `neutral`: `--color-<role>`, derived `-foreground` (the label on a fill), `-soft` and `-soft-foreground` (colored text, step 11); `neutral` also has derived `-muted`, `-muted-foreground` and the share `--neutral-muted-mix`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Soft background | `-soft` mixes step 5 of the tone with the background in `--color-layer`, or with `--color-surface` without it: on the page this is the color of step 3; `-soft-hover` and `-soft-pressed` are the same fill on hover and press, steps 4 and 5; `secondary` and `neutral` mix in their own color; popovers and menus set `--color-layer` on their own through `nui-layer`, `nui-layer--elevated` and `nui-surface--muted`, on your own panel set it to the panel background; `--soft-min-lightness` is the lowest lightness of a soft background                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Focus           | `--color-ring` (derived, equal to `--color-primary`), `--focus-ring-width`, `--focus-ring-offset`, `--field-ring-width`, `--opacity-disabled`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| States          | `--color-<tone>-hover`, `--color-<tone>-pressed` — a tone fill on hover and press. For `primary`, `success`, `warning`, `error` and `info` hover is step 10 of the scale: darker in the light scheme and lighter in the dark one; press is one more step the same way: 6% darker in the light scheme, 6% lighter in the dark one and never more than 24% of the way to white. Your own color with no room that way (after the step it would be darker than 0.2 or lighter than 0.96 in OKLCH lightness: near-black, near-white) takes both steps toward its label. In the dark scheme the math expects a light fill with a dark label, as the kit colors have. A tone color is set opaque: the scale and the states do not carry its transparency. Outline and ghost buttons lay alpha steps 3 and 4 of their tone on hover and press. `secondary`, `neutral` and other fills mix in their label color: `--state-hover` and `--state-pressed`, 8% and 16%. The derived `--color-hover` and `--color-pressed` are the same shares of the text color over transparent items |
| Shape           | `--radius-base`, derived `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-xl`, `--radius`; `--radius-full`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Spacing         | `--spacing` — a 0.25rem step; `--spacing(4)` in CSS and `p-4` in classes give four steps                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Typography      | `--font-sans`, `--font-mono`, `--text-xs…4xl`, `--font-weight-*`, `--leading-normal`, `--leading-tight`, `--leading-relaxed`, `--leading-control`, `--leading-label` (whole-pixel line boxes: single-line controls and wrapping labels), `--tracking-tight`, `--font-heading`, `--font-weight-heading`, `--font-weight-title`, `--tracking-heading`, `--container-prose`, `--spacing-icon`, `--spacing-icon-sm` (a 16 px icon next to 14 px text, always an even number of pixels)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Group captions  | `--font-weight-caption`, `--tracking-caption`, `--caption-transform` — the look of group captions in lists and the sidebar; `--caption-open`, `--caption-close` — marks around a caption, such as `'[ '` and `' ]'`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Article text    | `--prose-marker` — the list marker in `nui-prose`: `disc`, `square` or your own; `--color-prose-marker`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Code            | `--color-syntax-keyword`, `-string`, `-number`, `-function`, `-type`, `-tag`, `-attribute`, `-property`, `-comment`, `-variable`, `-punctuation`, `-highlight`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Charts          | `--color-chart-1…8` (categorical palette checked for color blindness in both themes), `--color-chart-other`, `--color-chart-grid`, `--color-chart-axis`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Shadows         | `--shadow-sm`, `--shadow-md`, `--shadow-lg`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Motion          | `--transition-duration-instant`, `-fast`, `-normal`, `-slow`, `--ease-nui`; hover and press use `fast`, a press starts at once (`instant`); under `prefers-reduced-motion` the durations are 0; infinite animations (spinners, skeletons, the loading bar) read `--nui-animation-play-state`, and `paused` on your own wrapper stops them, for example off screen                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Layers          | `--z-index-dropdown`, `--z-index-overlay`, `--z-index-toast`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Controls        | `--spacing-control-*`, `--spacing-control-pad-*`, `--spacing-field-pad-*`, `--text-control-*` for the sizes `xs`…`lg`; the derived `--spacing-control`, `--spacing-control-pad`, `--text-control` equal the `md` size                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

`NuiDialog`, `NuiDrawer`, `NuiPopover` and `NuiTooltip` stay in the DOM next to the button that
opened them. So they get the same theme, density and writing direction as that button.
