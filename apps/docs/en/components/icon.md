# Icon

An icon by its name or from your own component.

<Example name="icon/Basic" />

Each icon loads separately, the first time it is needed. Its size is 1.15 of the font size, rounded
to 2 pixels, and its color is that of the text around it.

## Installation

```ts
import { NuiIcon } from '@numior/kit';
```

## Usage

Pick an icon name from the list; the [table below](#icon-names) shows every icon.

<Configurator name="NuiIcon" />

## Examples

### Custom icon

Pass the component to `icon`.

<Example name="icon/Custom" />

An icon from `@lucide/vue` works the same way: import it and pass it, `<NuiIcon :icon="Save" />`.

### Icon change

Set `swap` to grow the new icon in the place of the old one.

<Example name="icon/Swap" />

The old icon blurs out meanwhile. On a button, `swapIcon` does the same.

### Custom icons in components

Pass your icons to `icons` of the `createNuiConfig` plugin:

```ts
import { createApp } from 'vue';
import { createNuiConfig, lazyIcon } from '@numior/kit';
import CheckIcon from './icons/CheckIcon.vue';

createApp(App)
  .use(
    createNuiConfig({
      icons: {
        check: CheckIcon,
        loader: lazyIcon(() => import('./icons/SpinnerIcon.vue')),
      },
    }),
  )
  .mount('#app');
```

Only the icons you list change; the rest stay as they are. `lazyIcon` turns on lazy loading: the
file arrives when the icon first appears on screen.

### Icon names

Search by a name or by the Lucide icon behind it.

<IconReference />

## Accessibility

Screen readers skip the icon, so name a button that holds only an icon with `aria-label`.

## API

<ApiReference name="NuiIcon" />
