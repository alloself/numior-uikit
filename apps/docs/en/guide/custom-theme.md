# Custom theme

A Numior UI theme is the keys of an `@theme` block in the CSS file with Tailwind: colors, radius,
font and a few details. The steps below build the theme of this site, and each step shows what it
changes. You can also put a theme together in the [builder](/en/theme/).

:::: steps

### The theme block

The `@theme` block goes into the CSS file that loads Tailwind, after the Numior UI theme:

```css
@import 'tailwindcss';
@import '@numior/kit/tailwind/theme.css';
@import '@numior/kit/styles.css';

@theme {
}
```

While the block is empty, components look like the base theme. The keys from the next steps reach
both the components and Tailwind classes such as `bg-primary`.

### Accent

The `--color-primary` key sets the color of a role. The value goes into `light-dark()`: the first
for the light scheme, the second for the dark one.

```css preview
@theme {
  --color-primary: light-dark(#ae3f10, #e0561a);
  --color-primary-foreground: light-dark(#f3f2ef, #030304);
  --color-primary-soft-foreground: light-dark(#7a2c04, #ff713c);
}
```

The label on the fill, hover, press, focus and the soft fill follow from `--color-primary` on their
own, so the color is set opaque. When a computed color does not fit, set its key. That is how the
site theme takes its own near-white and near-black for the label and darkens the text on the soft
fill.

The browser picks the label by APCA contrast: white or a dark one tinted with the fill, whichever
reads better. On a color of medium brightness both read worse, so check small text on it by eye.

### Surfaces and text

The page, card and field backgrounds, the text colors and the borders are pairs for both schemes
too:

```css preview
@theme {
  --color-surface: light-dark(#f3f2ef, #030304);
  --color-surface-muted: light-dark(#e9e8e5, #151414);
  --color-surface-elevated: light-dark(#faf9f6, #1d1b1b);
  --color-foreground: light-dark(#151414, #f3f2ef);
  --color-muted-foreground: light-dark(#5a5655, #9b9797);
  --color-border: light-dark(#d5d4d1, #2c2929);
  --color-border-field: light-dark(#d5d4d1, #2c2929);
}
```

Without values of your own the text and the borders take steps of the gray scale. One key,
`--color-gray`, sets their tint.

The remaining keys for surfaces, text and secondary roles are in the
[theme file of this site](#the-theme-file-of-this-site).

### Radius and font

All radii follow one key, and another key names the font:

```css preview
@theme {
  --radius-base: 0.25rem;
  --font-sans: 'Manrope Variable', ui-sans-serif, system-ui, sans-serif;
  --font-mono: 'JetBrains Mono Variable', ui-monospace, monospace;
}
```

The other radii follow `--radius-base`: `sm` is half of it, `lg` one and a half times, `xl` twice
as large. Rows of menus, dropdown lists and the command palette repeat the inner corner of their
layer: its radius minus the border and the inset. The key `--radius-layer-row` sets your own value.

The theme only names the family, and the font files come from a package such as
`@fontsource-variable/manrope`.

### Details

Group captions in lists, the list marker in text and the focus ring of fields are theme keys too:

```css preview
@theme {
  --caption-transform: uppercase;
  --tracking-caption: 0.16em;
  --caption-open: '[ ';
  --caption-close: ' ]';
  --prose-marker: square;
  --field-ring-width: 0px;
}
```

With `--field-ring-width: 0px` a focused field changes its border color and draws no ring
outside. Every key is listed in the [token reference](/en/theme/tokens).

::::

## Comparison with the base theme

<ThemeCompare name="GuideTheme" />

On the left is the example without your keys, on the right the same example in the theme of this
site.

## Tailwind classes

The theme is the Tailwind setup, so there is nothing to repeat. The classes
`bg-surface-elevated`, `text-muted-foreground`, `border` and `rounded-lg` in the example above
read the same keys and change together with the theme.

```vue
<section class="rounded-lg border bg-surface-elevated p-5 shadow-sm">
  <p class="text-sm text-muted-foreground">Peter Wolfe · Boston</p>
  <NuiButton>Confirm order</NuiButton>
</section>
```

The [Tailwind](/en/guide/tailwind) guide shows how to add the preset.

## Theme one part of a page

To theme a single block, set its colors on your own class and add the `nui-theme--accent` class
to the block:

```css
.promo {
  --color-primary: light-dark(#0f766e, #5eead4);
}
```

```html
<section class="promo nui-theme--accent">
  <NuiButton>Claim the discount</NuiButton>
</section>
```

The `nui-theme--accent` class recomputes the label on a fill and the scale steps from the colors of
the block. It covers `primary`, `success`, `warning`, `error`, `info` and the gray `--color-gray`.
Without the class the label and the steps stay those of the page theme, and with them the soft
background, colored text and colored borders.

The rule of the class lives in `accents.css`, and the [Theming](/en/guide/theming#setup) guide shows
how to add that file.

Focus and the hover of a fill follow the colors of the block without this class too. A block can set
any computed color itself, for example `--color-primary-foreground` or
`--color-primary-soft-foreground`.

Colors set by hand in the page theme also apply inside the block. The one exception is the
`primary` label: the class computes it again. Set the other ones once more on the block when the
page theme does not suit it.

The text and borders of a block stay those of the page theme, even when it has its own
`--color-gray`. For another tint set `--color-foreground` and `--color-muted-foreground` for the text
and `--color-border`, `--color-border-field` and `--color-border-strong` for the borders.

To make the block dark on a light page, add the `nui-theme--dark` class.

## The theme file of this site

This is the theme you are reading the docs in:

<<< @/guide/snippets/numior-theme.css

On the site these values sit on the `docs-theme--numior` class of `<html>`. There the soft text
and the code line highlight come from `--color-theme-soft-foreground` and
`--color-theme-syntax-highlight`: a built-in accent inside the page resets them. An accent picked in
the header removes the class itself.
